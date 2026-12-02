import { beforeEach, describe, expect, it } from 'vitest'
import { captureConsole, useSiteCwd } from '@nera-static/test-utils'
import * as plugin from '../index.js'
import { doc, names, renderTemplate, titles } from './helpers.js'

const PAGES = [
    doc('JS basics', '/articles/js-basics.html', {
        description: 'Learn JavaScript',
        tags: 'JavaScript, web development',
        date: '2023-01-15',
    }),
    doc('Grid guide', '/articles/grid.html', { description: 'Learn CSS Grid', tags: ['css', 'web development'], date: '2023-02-10' }),
    doc('Specificity', '/articles/specificity.html', { description: 'Cascade rules', tags: 'CSS', date: '2023-03-01' }),
    doc('About', '/about.html'),
]

// The same topic tagged in three languages, plus tags only one of them has.
const LANGUAGES = [
    doc('Links', '/tutorials/links.html', { lang: 'en', tags: 'links, html', date: '2023-01-15' }),
    doc('Verweise', '/de/tutorials/links.html', { lang: 'de', tags: 'links, barrierefreiheit', date: '2023-02-15' }),
    doc('Enlaces', '/es/tutorials/enlaces.html', { lang: 'es', tags: ['links'], date: '2023-03-15' }),
]

/**
 * Both hooks, as core runs them, for a site whose config/tags.yaml is
 * `yaml` (`null`: no such file).
 */
function build(yaml, pagesData = PAGES, app = { lang: 'en', name: 'MyApp' }) {
    useSiteCwd(yaml === null ? {} : { 'config/tags.yaml': yaml })

    const withTags = plugin.getAppData({ app, pagesData })
    const pages = plugin.getMetaData({ app: withTags, pagesData })

    return { app: withTags, pages, generated: pages.filter(({ meta }) => meta.tagSlug) }
}

const hrefs = (pages) => pages.map(({ meta }) => meta.href)

let warnings

beforeEach(() => {
    warnings = captureConsole('warn')
})

describe('plugin entry', () => {
    it('exports the two hooks and slugifyTag, and nothing else', () => {
        expect(Object.keys(plugin).sort()).toEqual(['getAppData', 'getMetaData', 'slugifyTag'])
    })

    it('exports synchronous hooks, as core expects', () => {
        expect(plugin.getAppData.constructor.name).toBe('Function')
        expect(plugin.getMetaData.constructor.name).toBe('Function')
    })

    it('exports slugifyTag, the rule that turns a tag into its URL', () => {
        expect(plugin.slugifyTag('Web Development')).toBe('web-development')
        expect(plugin.slugifyTag('Übergrößen')).toBe('ubergrossen')
        expect(plugin.slugifyTag('---')).toBe('')
    })

    it('works when called without pages', () => {
        useSiteCwd({})
        const empty = { tagsConfig: {}, tagCloud: [], tagCloudByLang: {} }

        expect(plugin.getAppData()).toEqual(empty)
        expect(plugin.getAppData({})).toEqual(empty)
        expect(plugin.getAppData({ pagesData: null })).toEqual(empty)
        expect(plugin.getAppData({ pagesData: 'pages' })).toEqual(empty)
        expect(plugin.getMetaData()).toEqual([])
        expect(plugin.getMetaData({})).toEqual([])
        expect(plugin.getMetaData({ pagesData: null })).toEqual([])
    })

    // The fleet's hook signature destructures its argument; core always
    // passes the object.
    it('throws a TypeError when called with null', () => {
        expect(() => plugin.getAppData(null)).toThrow(TypeError)
        expect(() => plugin.getMetaData(null)).toThrow(TypeError)
    })
})

describe('getAppData', () => {
    it('adds the tag cloud, the cloud per language and the config file, keeping the app', () => {
        const app = { lang: 'en', name: 'MyApp' }
        const result = build(null, PAGES, app).app

        expect(result).toEqual({
            lang: 'en',
            name: 'MyApp',
            tagsConfig: {},
            tagCloud: [
                { name: 'CSS', slug: 'css', href: '/tags/css.html' },
                { name: 'JavaScript', slug: 'javascript', href: '/tags/javascript.html' },
                { name: 'web development', slug: 'web-development', href: '/tags/web-development.html' },
            ],
            tagCloudByLang: { en: result.tagCloud },
        })
        expect(app).toEqual({ lang: 'en', name: 'MyApp' })
        expect(warnings()).toEqual([])
    })

    it('forwards config/tags.yaml as it is written as app.tagsConfig', () => {
        const { app } = build('tag_overview_default_image: /images/default.jpg\ntag_overview_path: themen\nmy_own_key: 1\n')

        expect(app.tagsConfig).toEqual({
            tag_overview_default_image: '/images/default.jpg',
            tag_overview_path: 'themen',
            my_own_key: 1,
        })
        expect(warnings()).toEqual(['⚠️ plugin-tags: config/tags.yaml: ignoring unknown key "my_own_key"'])
    })

    it('keeps one cloud for the whole site without group_by_lang, under the site\'s language', () => {
        const { app } = build(null, LANGUAGES, { lang: 'de' })

        expect(names(app.tagCloud)).toEqual(['barrierefreiheit', 'html', 'links'])
        expect(Object.keys(app.tagCloudByLang)).toEqual(['de'])
        expect(app.tagCloudByLang.de).toEqual(app.tagCloud)
    })

    it('builds one cloud per language with group_by_lang and keeps app.tagCloud on the site\'s language', () => {
        const { app } = build('group_by_lang: true\n', LANGUAGES)

        expect(Object.keys(app.tagCloudByLang)).toEqual(['de', 'en', 'es'])
        expect(app.tagCloudByLang.de).toEqual([
            { name: 'barrierefreiheit', slug: 'barrierefreiheit', href: '/de/tags/barrierefreiheit.html' },
            { name: 'links', slug: 'links', href: '/de/tags/links.html' },
        ])
        expect(app.tagCloud).toEqual(app.tagCloudByLang.en)
        expect(names(app.tagCloud)).toEqual(['html', 'links'])
    })

    it('gives an empty app.tagCloud when no page is in the site\'s language', () => {
        const { app } = build('group_by_lang: true\n', [LANGUAGES[1]])

        expect(app.tagCloud).toEqual([])
        expect(Object.keys(app.tagCloudByLang)).toEqual(['de'])
    })

    it('reads the config on every call, not once per process', () => {
        expect(build('tag_overview_path: /a\n').app.tagCloud[0].href).toBe('/a/css.html')
        expect(build('tag_overview_path: /b\n').app.tagCloud[0].href).toBe('/b/css.html')
    })

    it('reads the file from app.folders.config', () => {
        useSiteCwd({
            'settings/tags.yaml': 'tag_overview_path: /topics\n',
            'config/tags.yaml': 'tag_overview_path: /labels\n',
        })
        const app = plugin.getAppData({ app: { folders: { config: 'settings' } }, pagesData: PAGES })
        const pages = plugin.getMetaData({ app, pagesData: PAGES })

        expect(app.tagCloud[0].href).toBe('/topics/css.html')
        expect(app.tagsConfig).toEqual({ tag_overview_path: '/topics' })
        expect(pages[0].meta.tagLinks[0].href).toBe('/topics/javascript.html')
    })

    // 3.4.1 read config/ whatever the config folder was.
    it('does not read config/tags.yaml when app.folders.config names another folder', () => {
        useSiteCwd({ 'config/tags.yaml': 'tag_overview_path: /labels\n' })

        const app = plugin.getAppData({ app: { folders: { config: 'settings' } }, pagesData: PAGES })

        expect(app.tagCloud[0].href).toBe('/tags/css.html')
        expect(app.tagsConfig).toEqual({})
    })
})

describe('getMetaData', () => {
    it('returns every page with its tag links, followed by one page per tag', () => {
        const { pages, generated } = build(null)

        expect(titles(pages)).toEqual(['JS basics', 'Grid guide', 'Specificity', 'About', 'CSS', 'JavaScript', 'web development'])
        expect(pages[0].meta.tagLinks).toEqual([
            { name: 'JavaScript', slug: 'javascript', href: '/tags/javascript.html' },
            { name: 'web development', slug: 'web-development', href: '/tags/web-development.html' },
        ])
        // The page's own spelling, the shared page.
        expect(pages[1].meta.tagLinks[0]).toEqual({ name: 'css', slug: 'css', href: '/tags/css.html' })
        expect(pages[3].meta.tagLinks).toEqual([])
        expect(generated.map(({ meta }) => meta.tagLinks)).toEqual([[], [], []])
        expect(warnings()).toEqual([])
    })

    it('lists the pages of a tag in any spelling on its page, newest first', () => {
        const { generated } = build(null)

        expect(generated.map(({ meta }) => [meta.href, titles(meta.taggedPages)])).toEqual([
            ['/tags/css.html', ['Specificity', 'Grid guide']],
            ['/tags/javascript.html', ['JS basics']],
            ['/tags/web-development.html', ['Grid guide', 'JS basics']],
        ])
    })

    it('keeps generated pages out of taggedPages and does not change the pages it was given', () => {
        const before = structuredClone(PAGES)
        const { generated } = build(null)

        expect(generated.flatMap(({ meta }) => meta.taggedPages).every(({ meta }) => !meta.tagSlug)).toBe(true)
        expect(generated[0].meta.taggedPages[1]).toBe(PAGES[1])
        expect(PAGES).toEqual(before)
    })

    it('adds the same tag pages on a second call', () => {
        const first = build(null)
        const second = plugin.getMetaData({ app: first.app, pagesData: PAGES })

        expect(second).toHaveLength(first.pages.length)
    })

    // Every href the cloud and the tag links hold must be a page that is
    // written, or the site links to its own 404.
    it.each([
        ['one namespace', null, PAGES],
        ['a cloud per language', 'group_by_lang: true\ntag_overview_path: /tutorials/tags\n', LANGUAGES],
        ['every language prefixed', 'group_by_lang: true\nprefix_default_lang: true\n', LANGUAGES],
    ])('links to no tag page it does not generate, with %s', (label, yaml, pagesData) => {
        const { app, pages, generated } = build(yaml, pagesData)
        const written = generated.map(({ meta }) => `${meta.dirname}/${meta.filename}`)
        const linked = [
            ...Object.values(app.tagCloudByLang).flat(),
            ...pages.flatMap(({ meta }) => [...meta.tagLinks, ...(meta.tagCloud ?? [])]),
        ].map(({ href }) => href)

        expect(new Set(written).size).toBe(written.length)
        expect([...new Set(linked)].sort()).toEqual([...written].sort())
        expect(hrefs(generated)).toEqual(written)
    })

    it('honours meta_property_name and tag_separator', () => {
        const pages = [doc('Post', '/post.html', { topics: 'css; web development', tags: 'ignored' })]
        const { app, generated } = build('meta_property_name: topics\ntag_separator: ";"\n', pages)

        expect(names(app.tagCloud)).toEqual(['css', 'web development'])
        expect(titles(generated)).toEqual(['css', 'web development'])
    })

    it.each([['themen'], ['/themen'], ['/themen/'], ['themen/']])('writes the tag pages below tag_overview_path %o', (folder) => {
        const { app, pages, generated } = build(`tag_overview_path: '${folder}'\n`)

        expect(hrefs(generated)).toEqual(['/themen/css.html', '/themen/javascript.html', '/themen/web-development.html'])
        expect(generated[0].meta).toMatchObject({ dirname: '/themen', filename: 'css.html', pagePathName: 'themen' })
        expect(app.tagCloud[0].href).toBe('/themen/css.html')
        expect(pages[0].meta.tagLinks[0].href).toBe('/themen/javascript.html')
    })

    it('takes the layout from tag_overview_meta, else from tag_overview_layout, else the default', () => {
        const layoutOf = (yaml) => build(yaml).generated[0].meta.layout

        expect(layoutOf(null)).toBe('pages/default.pug')
        expect(layoutOf('tag_overview_layout: pages/tag.pug\n')).toBe('pages/tag.pug')
        expect(layoutOf('tag_overview_layout: pages/tag.pug\ntag_overview_meta:\n    layout: pages/other.pug\n')).toBe('pages/other.pug')
    })

    it('writes one set of tag pages per language with group_by_lang', () => {
        const { pages, generated } = build('group_by_lang: true\n', LANGUAGES)

        expect(generated.map(({ meta }) => [meta.href, meta.lang, titles(meta.taggedPages)])).toEqual([
            ['/de/tags/barrierefreiheit.html', 'de', ['Verweise']],
            ['/de/tags/links.html', 'de', ['Verweise']],
            ['/tags/html.html', 'en', ['Links']],
            ['/tags/links.html', 'en', ['Links']],
            ['/es/tags/links.html', 'es', ['Enlaces']],
        ])
        expect(pages[1].meta.tagLinks.map(({ href }) => href)).toEqual(['/de/tags/links.html', '/de/tags/barrierefreiheit.html'])
        expect(names(pages[1].meta.tagCloud)).toEqual(['barrierefreiheit', 'links'])
        // A tag page gets the cloud of its own language too.
        expect(names(generated[4].meta.tagCloud)).toEqual(['links'])
    })

    it('puts the language in front of the whole tag_overview_path', () => {
        const { generated } = build('group_by_lang: true\ntag_overview_path: /tutorials/tags\n', LANGUAGES)

        expect(hrefs(generated)).toEqual([
            '/de/tutorials/tags/barrierefreiheit.html',
            '/de/tutorials/tags/links.html',
            '/tutorials/tags/html.html',
            '/tutorials/tags/links.html',
            '/es/tutorials/tags/links.html',
        ])
    })

    it('prefixes the site\'s language too with prefix_default_lang', () => {
        const { app, generated } = build('group_by_lang: true\nprefix_default_lang: true\n', LANGUAGES)

        expect(hrefs(generated)).toEqual([
            '/de/tags/barrierefreiheit.html',
            '/de/tags/links.html',
            '/en/tags/html.html',
            '/en/tags/links.html',
            '/es/tags/links.html',
        ])
        expect(app.tagCloud[0].href).toBe('/en/tags/html.html')
    })

    it('keeps one namespace on a multilingual site without group_by_lang', () => {
        const { pages, generated } = build(null, LANGUAGES)

        expect(generated.map(({ meta }) => [meta.href, titles(meta.taggedPages)])).toEqual([
            ['/tags/barrierefreiheit.html', ['Verweise']],
            ['/tags/html.html', ['Links']],
            ['/tags/links.html', ['Enlaces', 'Verweise', 'Links']],
        ])
        expect(pages.every(({ meta }) => !('tagCloud' in meta))).toBe(true)
        expect(generated.every(({ meta }) => !('lang' in meta))).toBe(true)
    })

    it('orders the pages of one day by href, whatever order core hands them over in', () => {
        const pages = [
            doc('B', '/b.html', { tags: 'css', date: '2024-01-01' }),
            doc('A', '/a.html', { tags: 'css', date: '2024-01-01' }),
            doc('C', '/c.html', { tags: 'css', date: '2024-01-01' }),
        ]

        expect(titles(build(null, pages).generated[0].meta.taggedPages)).toEqual(['A', 'B', 'C'])
        expect(titles(build(null, [...pages].reverse()).generated[0].meta.taggedPages)).toEqual(['A', 'B', 'C'])
    })
})

describe('warnings', () => {
    it('reports the config and the tags once per build, through the plugin logger', () => {
        const pages = [
            doc('Post', '/post.html', { tags: ['css', { name: 'js' }, '日本語'] }),
            doc('Other', '/other.html', { tags: 'css' }),
        ]
        const { app, generated } = build('group_by_lang: yes\ntag_overview: /tags\n', pages)

        expect(names(app.tagCloud)).toEqual(['css'])
        expect(titles(generated)).toEqual(['css'])
        expect(warnings()).toEqual([
            '⚠️ plugin-tags: config/tags.yaml: invalid group_by_lang "yes", using false',
            '⚠️ plugin-tags: config/tags.yaml: ignoring unknown key "tag_overview"',
            '⚠️ plugin-tags: /post.html: ignoring a tag that is not text, a number or a date',
            '⚠️ plugin-tags: /post.html: ignoring the tag "日本語", it has no letter or digit for its URL',
        ])
    })

    it('reports a date it cannot read once, and lists the page by its createdAt', () => {
        const pages = [
            doc('German', '/german.html', { tags: 'css, html', date: '1.10.2026', createdAt: '2024-05-01' }),
            doc('Dated', '/dated.html', { tags: 'css, html', date: '2024-06-01' }),
        ]
        const { generated } = build(null, pages)

        expect(generated.map(({ meta }) => titles(meta.taggedPages))).toEqual([['Dated', 'German'], ['Dated', 'German']])
        expect(warnings()).toEqual([
            '⚠️ plugin-tags: /german.html: ignoring date "1.10.2026", expected a date like 2026-10-01 or 2026-10-01T09:30:00Z',
        ])
    })

    it('reports a createdAt it cannot read once, and lists the page last', () => {
        const pages = [
            doc('Worded', '/a-worded.html', { tags: 'css, html', createdAt: 'January 15, 2025' }),
            doc('Dated', '/dated.html', { tags: 'css, html', date: '2020-01-01' }),
        ]

        expect(build(null, pages).generated.map(({ meta }) => titles(meta.taggedPages))).toEqual([['Dated', 'Worded'], ['Dated', 'Worded']])
        expect(warnings()).toEqual([
            '⚠️ plugin-tags: /a-worded.html: ignoring createdAt "January 15, 2025", expected a date like 2026-10-01 or 2026-10-01T09:30:00Z',
        ])
    })
})

// The chain a build runs: frontmatter → hooks → templates.
describe('the hooks\' data in the shipped templates', () => {
    it('renders the cloud, a page\'s links and a tag page', () => {
        const { app, pages, generated } = build('tag_overview_web-development_image: /img/webdev.jpg\n')
        const link = (block, href, text) => `<a class="${block}__item" href="${href}">${text}</a>`
        const item = (title, date, text, description, href) => (
            `<article class="tag-overview__item"><h2 class="tag-overview__item-title">${title}</h2>` +
                `<time class="tag-overview__item-date" datetime="${date}">${text}</time>` +
                `<p class="tag-overview__item-description">${description}</p>` +
                `<a class="tag-overview__item-link" href="${href}">Read more</a></article>`
        )

        expect(renderTemplate('partials/tag-cloud.pug', { app, meta: pages[0].meta })).toBe(
            '<section class="tag-cloud">' +
                link('tag-cloud', '/tags/css.html', 'CSS') +
                link('tag-cloud', '/tags/javascript.html', 'JavaScript') +
                link('tag-cloud', '/tags/web-development.html', 'web development') +
                '</section>',
        )
        expect(renderTemplate('partials/tag-links.pug', { app, meta: pages[1].meta })).toBe(
            '<section class="tag-links">' +
                link('tag-links', '/tags/css.html', 'css') +
                link('tag-links', '/tags/web-development.html', 'web development') +
                '</section>',
        )
        // The page date the template prints is createdAt, which core fills
        // from `date`; these pages carry it as core would.
        const withCreatedAt = (meta) => ({ ...meta, createdAt: new Date(`${meta.date}T00:00:00Z`) })
        const dated = PAGES.map((page) => ({ ...page, meta: withCreatedAt(page.meta) }))
        const tagPage = build('tag_overview_web-development_image: /img/webdev.jpg\n', dated).generated[2]

        expect(renderTemplate('pages/tag-overview.pug', { app, meta: tagPage.meta })).toBe(
            '<section class="tag-overview"><header class="tag-overview__header">' +
                '<h1 class="tag-overview__title">web development</h1>' +
                '<img class="tag-overview__image" src="/img/webdev.jpg" alt=""/></header>' +
                '<section class="tag-overview__content">' +
                item('Grid guide', '2023-02-10', 'February 10, 2023', 'Learn CSS Grid', '/articles/grid.html') +
                item('JS basics', '2023-01-15', 'January 15, 2023', 'Learn JavaScript', '/articles/js-basics.html') +
                '</section></section>',
        )
        expect(generated).toHaveLength(3)
    })

    it('renders a language\'s own cloud and links on its pages, and its own image on its tag pages', () => {
        const yaml = 'group_by_lang: true\ntag_overview_links_image: /img/links.jpg\ntag_overview_de_links_image: /img/verweise.jpg\n'
        const { app, pages, generated } = build(yaml, LANGUAGES)
        const german = pages[1]
        const image = (meta) => /src="([^"]+)"/.exec(renderTemplate('pages/tag-overview.pug', { app, meta }))?.[1]

        expect(renderTemplate('partials/tag-cloud.pug', { app, meta: german.meta })).toBe(
            '<section class="tag-cloud">' +
                '<a class="tag-cloud__item" href="/de/tags/barrierefreiheit.html">barrierefreiheit</a>' +
                '<a class="tag-cloud__item" href="/de/tags/links.html">links</a></section>',
        )
        expect(renderTemplate('partials/tag-links.pug', { app, meta: german.meta })).toBe(
            '<section class="tag-links">' +
                '<a class="tag-links__item" href="/de/tags/links.html">links</a>' +
                '<a class="tag-links__item" href="/de/tags/barrierefreiheit.html">barrierefreiheit</a></section>',
        )
        expect(generated.map(({ meta }) => [meta.href, image(meta)])).toEqual([
            ['/de/tags/barrierefreiheit.html', undefined],
            ['/de/tags/links.html', '/img/verweise.jpg'],
            ['/tags/html.html', undefined],
            ['/tags/links.html', '/img/links.jpg'],
            ['/es/tags/links.html', '/img/links.jpg'],
        ])
    })
})
