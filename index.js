// @nera-static/plugin-tags — tag clouds, tag links and one overview page
// per tag, from the tags in the pages' frontmatter.
//
// `getAppData` reads config/tags.yaml from the site and writes the site's
// tag cloud to `app.tagCloud` (per language to `app.tagCloudByLang`) and
// the file itself to `app.tagsConfig`, where the shipped tag page finds
// its images. `getMetaData` gives every page its `meta.tagLinks` and adds
// one page per tag that lists the pages carrying it. Both hooks are
// synchronous; the work lives in src/.
import { createLogger } from '@nera-static/plugin-utils/log'
import { loadConfig } from './src/config.js'
import { overviewPages, tagGroups, withTagData } from './src/overview.js'

export { slugifyTag } from './src/tags.js'

const log = createLogger('plugin-tags')

// `getAppData` reports what is wrong with the config and the tags;
// `getMetaData` reads both again and would only repeat it.
const silent = () => {}

/**
 * Adds `tagCloud`, `tagCloudByLang` and `tagsConfig` to `app`, keeping
 * everything else of it. Warns about the config and about tags it cannot
 * use.
 *
 * @param {{ app?: object, pagesData?: Array<{ content: string, meta: object }> }} [data]
 * @returns {object} the new `app`
 */
export function getAppData({ app = {}, pagesData = [] } = {}) {
    const { config, tagsConfig } = loadConfig({ app, warn: log.warn })
    const pages = Array.isArray(pagesData) ? pagesData : []
    const { defaultLang, groups } = tagGroups(pages, app, config, { warn: log.warn })
    const clouds = [...groups].map(([lang, { cloud }]) => [lang, cloud])

    return {
        ...app,
        tagsConfig,
        // The site's one cloud; with `group_by_lang` the cloud of the
        // site's language, so a template that knows no languages still
        // renders a coherent one.
        tagCloud: groups.get(defaultLang)?.cloud ?? [],
        tagCloudByLang: Object.fromEntries(clouds),
    }
}

/**
 * Returns the pages with their `tagLinks` (and, with `group_by_lang`,
 * their language's `tagCloud`), followed by one generated page per tag.
 * Warns about a date it cannot read.
 *
 * @param {{ app?: object, pagesData?: Array<{ content: string, meta: object }> }} [data]
 * @returns {Array<{ content: string, meta: object }>} a new array
 */
export function getMetaData({ app = {}, pagesData = [] } = {}) {
    const pages = Array.isArray(pagesData) ? pagesData : []
    const { config } = loadConfig({ app, warn: silent })
    const tags = tagGroups(pages, app, config, { warn: silent })

    return withTagData([...pages, ...overviewPages(tags.groups, config, { warn: log.warn })], tags, config)
}
