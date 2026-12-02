// The tag pages: which language a page's tags belong to, where the tag
// pages of a language live, and one generated page per tag that lists the
// pages carrying it, newest first.
//
// Runs on Node 20 too: no API newer than that in here.
import path from 'node:path'
import { byDate, pageDate, toDate } from '@nera-static/plugin-utils/dates'
import { pageLang, siteLang } from '@nera-static/plugin-utils/lang'
import { byHref, byString } from '@nera-static/plugin-utils/sort'
import { isPlainObject } from '@nera-static/plugin-utils/values'
import { readTags, tagCloud, tagLinks } from './tags.js'

/**
 * The folder of one language's tag pages. Without `group_by_lang`, and for
 * the site's language unless `prefix_default_lang` is set, that is
 * `tag_overview_path`. Any other language's code goes in front of the
 * whole path, so a site that serves German under `/de/…` gets
 * `/de/<tag_overview_path>/…`, next to its own German pages.
 *
 * @param {string} lang
 * @param {string} defaultLang the site's language
 * @param {ReturnType<typeof import('./config.js').normalizeConfig>} config
 * @returns {string}
 */
export function overviewPath(lang, defaultLang, config) {
    if (!config.group_by_lang) return config.tag_overview_path
    if (lang === defaultLang && !config.prefix_default_lang) return config.tag_overview_path

    const segment = lang.replace(/^\/+/, '').replace(/\/+$/, '')

    return segment ? `/${segment}${config.tag_overview_path}` : config.tag_overview_path
}

/**
 * Everything the hooks build from, read once per call: the pages grouped
 * by the language their tags belong to, each group with its folder and its
 * tag cloud. Without `group_by_lang` there is one group, under the site's
 * language, and it holds every page.
 *
 * @param {Array<{ meta: object }>} pagesData every page of the build
 * @param {object} app
 * @param {ReturnType<typeof import('./config.js').normalizeConfig>} config
 * @param {{ warn?: (message: string) => void }} [options] where warnings go
 * @returns {{
 *     defaultLang: string,
 *     langOf: (meta: object) => string,
 *     tagsOf: (meta: object) => Array<{ name: string, slug: string }>,
 *     groups: Map<string, {
 *         path: string,
 *         pages: Array<{ page: object, tags: Array<{ name: string, slug: string }> }>,
 *         cloud: Array<{ name: string, slug: string, href: string }>,
 *     }>,
 * }} `groups` is ordered by language; `tagsOf` reads silently
 */
export function tagGroups(pagesData, app, config, { warn } = {}) {
    const defaultLang = siteLang(app)
    const langOf = (meta) => (config.group_by_lang ? pageLang(meta, app) : defaultLang)
    // The page's own key only: `meta_property_name: constructor` names no
    // tags, though every object has a `constructor`.
    const tagsOf = (meta, options) => readTags(
        Object.hasOwn(meta, config.meta_property_name) ? meta[config.meta_property_name] : undefined,
        config.tag_separator,
        options,
    )

    const byLang = new Map()
    for (const page of pagesData) {
        if (!isPlainObject(page?.meta)) continue

        const lang = langOf(page.meta)
        // A warning names the page by core's `meta.href`, its output path.
        const { href } = page.meta
        const where = typeof href === 'string' && href !== '' ? href : 'a page without href'

        if (!byLang.has(lang)) byLang.set(lang, [])
        byLang.get(lang).push({ page, tags: tagsOf(page.meta, { warn, where }) })
    }

    const groups = new Map([...byLang].sort(([a], [b]) => byString(a, b)).map(([lang, pages]) => {
        const folder = overviewPath(lang, defaultLang, config)

        return [lang, { path: folder, pages, cloud: tagCloud(pages.map(({ tags }) => tags), folder) }]
    }))

    return { defaultLang, langOf, tagsOf, groups }
}

/**
 * The comparator of a tag page's list: newest first by the page's
 * published date (`date`, `datePublished`, `published`; see `pageDate`),
 * else by `createdAt`, which core fills from the frontmatter or the file.
 * A time without an offset is UTC. Pages without a usable date come last,
 * pages of the same moment are ordered by `href`.
 *
 * @param {{ warn?: (message: string) => void }} [options] where `pageDate`'s warnings go
 * @returns {(a: { meta: object }, b: { meta: object }) => number} for `Array.prototype.sort`
 */
export function byNewest({ warn } = {}) {
    // Read once per page, so a page under several tags warns once.
    const dates = new Map()
    const dateOf = ({ meta }) => {
        if (!dates.has(meta)) dates.set(meta, pageDate(meta, 'published', { warn }) ?? toDate(meta.createdAt))
        return dates.get(meta)
    }
    const newestFirst = byDate(dateOf, { descending: true })

    return (a, b) => newestFirst(a, b) || byHref(a, b)
}

/**
 * One page per tag of every group, as core renders it: the tag as title,
 * `tag_overview_meta` and the layout from the config, the path keys core
 * derives for a written page, and `taggedPages`, the pages of the group
 * that carry the tag, newest first. With `group_by_lang` each page has the
 * `lang` it was generated for, whatever `tag_overview_meta` says.
 *
 * @param {ReturnType<typeof tagGroups>['groups']} groups
 * @param {ReturnType<typeof import('./config.js').normalizeConfig>} config
 * @param {{ warn?: (message: string) => void }} [options] where warnings go
 * @returns {Array<{ content: string, meta: object }>}
 */
export function overviewPages(groups, config, { warn } = {}) {
    const order = byNewest({ warn })

    return [...groups].flatMap(([lang, { pages, cloud }]) => cloud.map(({ name, slug, href }) => ({
        content: '',
        meta: {
            ...config.tag_overview_meta,
            layout: config.tag_overview_meta.layout || config.tag_overview_layout,
            title: name,
            createdAt: new Date(),
            // The keys core joins into the output path, all from one href
            // so they cannot drift apart.
            href,
            fullPath: href,
            htmlPathName: href,
            dirname: path.posix.dirname(href),
            filename: path.posix.basename(href),
            pagePathName: path.posix.dirname(href).replace(/^\/+/, ''),
            tag: name,
            tagSlug: slug,
            ...(config.group_by_lang ? { lang } : {}),
            taggedPages: pages
                .filter(({ tags }) => tags.some((tag) => tag.slug === slug))
                .map(({ page }) => page)
                .sort(order),
        },
    })))
}

/**
 * Every page with its `tagLinks`, and with `group_by_lang` the `tagCloud`
 * of its language (without it the site has one cloud, `app.tagCloud`).
 * The pages given are not changed.
 *
 * @param {Array<{ content: string, meta: object }>} pages written and generated pages
 * @param {ReturnType<typeof tagGroups>} tags
 * @param {ReturnType<typeof import('./config.js').normalizeConfig>} config
 * @returns {Array<{ content: string, meta: object }>}
 */
export function withTagData(pages, { defaultLang, langOf, tagsOf, groups }, config) {
    return pages.map((page) => {
        const meta = isPlainObject(page?.meta) ? page.meta : {}
        const lang = langOf(meta)

        return {
            ...page,
            meta: {
                ...meta,
                ...(config.group_by_lang ? { tagCloud: groups.get(lang)?.cloud ?? [] } : {}),
                tagLinks: tagLinks(tagsOf(meta), overviewPath(lang, defaultLang, config)),
            },
        }
    })
}
