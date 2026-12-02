import { describe, expect, it } from 'vitest'
import { defaults } from '../src/config.js'
import { overviewPages, overviewPath, tagGroups, withTagData } from '../src/overview.js'
import { doc, names, titles } from './helpers.js'

const config = (overrides = {}) => ({ ...defaults(), ...overrides })
const GROUPED = config({ group_by_lang: true })

/** `fn` with a `warn` that collects, and what it collected. */
function collect(fn) {
    const warnings = []
    return { result: fn({ warn: (message) => warnings.push(message) }), warnings }
}

// The same topic tagged in three languages, plus tags only one of them has.
const SITE = [
    doc('Links', '/tutorials/links.html', { lang: 'en', tags: 'links, html', date: '2023-01-15' }),
    doc('Verweise', '/de/tutorials/links.html', { lang: 'de', tags: 'links, barrierefreiheit', date: '2023-02-15' }),
    doc('Enlaces', '/es/tutorials/enlaces.html', { lang: 'es', tags: ['links'], date: '2023-03-15' }),
    doc('About', '/about.html', { tags: 'html' }),
]

describe('overviewPath', () => {
    it('is tag_overview_path for every language without group_by_lang', () => {
        expect(overviewPath('en', 'en', config())).toBe('/tags')
        expect(overviewPath('de', 'en', config({ prefix_default_lang: true }))).toBe('/tags')
    })

    it('puts the language in front of the whole path, the site\'s language excepted', () => {
        const grouped = config({ group_by_lang: true, tag_overview_path: '/tutorials/tags' })

        expect(overviewPath('en', 'en', grouped)).toBe('/tutorials/tags')
        expect(overviewPath('de', 'en', grouped)).toBe('/de/tutorials/tags')
        expect(overviewPath('de', 'de', grouped)).toBe('/tutorials/tags')
    })

    it('prefixes the site\'s language too with prefix_default_lang', () => {
        expect(overviewPath('en', 'en', config({ group_by_lang: true, prefix_default_lang: true }))).toBe('/en/tags')
    })

    it('never doubles a slash for a language written with slashes', () => {
        expect(overviewPath('/de/', 'en', GROUPED)).toBe('/de/tags')
        expect(overviewPath('/', 'en', GROUPED)).toBe('/tags')
    })
})

describe('tagGroups', () => {
    it('puts every page into one group under the site\'s language without group_by_lang', () => {
        const { defaultLang, groups } = tagGroups(SITE, { lang: 'de' }, config())

        expect(defaultLang).toBe('de')
        expect([...groups.keys()]).toEqual(['de'])
        expect(groups.get('de').path).toBe('/tags')
        expect(groups.get('de').pages.map(({ page }) => page)).toEqual(SITE)
        expect(names(groups.get('de').cloud)).toEqual(['barrierefreiheit', 'html', 'links'])
    })

    it('falls back to en for a site without a language', () => {
        expect(tagGroups(SITE, {}, config()).defaultLang).toBe('en')
        expect(tagGroups(SITE, { lang: '  ' }, config()).defaultLang).toBe('en')
    })

    it('groups by the page language with group_by_lang, the groups ordered by language', () => {
        const { groups } = tagGroups([...SITE].reverse(), { lang: 'en' }, GROUPED)

        expect([...groups.keys()]).toEqual(['de', 'en', 'es'])
        expect([...groups].map(([lang, { path }]) => [lang, path])).toEqual([
            ['de', '/de/tags'],
            ['en', '/tags'],
            ['es', '/es/tags'],
        ])
        expect(names(groups.get('de').cloud)).toEqual(['barrierefreiheit', 'links'])
        expect(groups.get('de').cloud[1].href).toBe('/de/tags/links.html')
        expect(names(groups.get('es').cloud)).toEqual(['links'])
    })

    // By character code, so on every machine: capitals before small letters.
    // 3.4.1 used the machine's language (`de, DE, de-at, de-AT, de-CH` on an
    // English or German one).
    it('orders language codes that differ in case by character code', () => {
        const pages = ['de-at', 'de', 'de-CH', 'DE', 'de-AT'].map((lang) => doc(lang, `/${lang}/a.html`, { lang, tags: 'one' }))
        const { groups } = tagGroups(pages, { lang: 'en' }, GROUPED)

        expect([...groups.keys()]).toEqual(['DE', 'de', 'de-AT', 'de-CH', 'de-at'])
        expect(overviewPages(groups, GROUPED).map(({ meta }) => meta.href)).toEqual([
            '/DE/tags/one.html',
            '/de/tags/one.html',
            '/de-AT/tags/one.html',
            '/de-CH/tags/one.html',
            '/de-at/tags/one.html',
        ])
    })

    it('counts a page without lang, or with a blank one, to the site\'s language', () => {
        const pages = [doc('A', '/a.html', { tags: 'one' }), doc('B', '/b.html', { lang: '  ', tags: 'two' }), SITE[1]]
        const { groups } = tagGroups(pages, { lang: 'en' }, GROUPED)

        expect(titles(groups.get('en').pages.map(({ page }) => page))).toEqual(['A', 'B'])
        expect(names(groups.get('en').cloud)).toEqual(['one', 'two'])
    })

    it('trims the page language', () => {
        const { groups } = tagGroups([doc('A', '/a.html', { lang: ' de ', tags: 'one' })], { lang: 'en' }, GROUPED)

        expect([...groups.keys()]).toEqual(['de'])
    })

    it('reads the tags from meta_property_name, split by tag_separator', () => {
        const pages = [doc('A', '/a.html', { topics: 'css; web development', tags: 'ignored' })]
        const { groups, tagsOf } = tagGroups(pages, {}, config({ meta_property_name: 'topics', tag_separator: ';' }))

        expect(names(groups.get('en').cloud)).toEqual(['css', 'web development'])
        expect(tagsOf(pages[0].meta)).toEqual([
            { name: 'css', slug: 'css' },
            { name: 'web development', slug: 'web-development' },
        ])
    })

    // 3.4.1 read `meta.constructor` and made a tag of the function's source.
    it('reads only a key the page sets itself', () => {
        const pages = [doc('A', '/a.html', { tags: 'css' })]
        const { groups } = tagGroups(pages, {}, config({ meta_property_name: 'constructor' }))

        expect(groups.get('en').cloud).toEqual([])
    })

    it('warns once per unusable tag, naming the page', () => {
        const pages = [doc('A', '/a.html', { tags: ['css', { name: 'js' }] }), doc('B', '/b.html', { tags: '日本語' })]
        const { result, warnings } = collect((options) => tagGroups(pages, {}, config(), options))

        expect(names(result.groups.get('en').cloud)).toEqual(['css'])
        expect(warnings).toEqual([
            '/a.html: ignoring a tag that is not text, a number or a date',
            '/b.html: ignoring the tag "日本語", it has no letter or digit for its URL',
        ])
    })

    it('names a page without href in its warning', () => {
        const { warnings } = collect((options) => tagGroups([{ content: '', meta: { tags: '---' } }], {}, config(), options))

        expect(warnings).toEqual(['a page without href: ignoring the tag "---", it has no letter or digit for its URL'])
    })

    it('leaves out an entry without a meta mapping', () => {
        const { groups } = tagGroups([null, {}, { meta: 'text' }, SITE[0]], {}, config())

        expect(groups.get('en').pages).toHaveLength(1)
    })

    it('has no group for no pages', () => {
        expect(tagGroups([], {}, config()).groups.size).toBe(0)
    })
})

// The rule is plugin-utils' `byOrderDate`; these pin what a tag page gets.
describe('the order of a tag page', () => {
    const tagged = (pages) => pages.map((page) => ({ ...page, meta: { ...page.meta, tags: 'css' } }))
    const order = (pages, options) => titles(
        overviewPages(tagGroups(tagged(pages), { lang: 'en' }, config()).groups, config(), options)[0].meta.taggedPages,
    )

    it('orders newest first by the published date', () => {
        const pages = [
            doc('Old', '/old.html', { date: '2023-01-01' }),
            doc('New', '/new.html', { date: new Date('2024-06-01T00:00:00Z') }),
            doc('Middle', '/middle.html', { datePublished: '2023-06-01' }),
        ]

        expect(order(pages)).toEqual(['New', 'Middle', 'Old'])
    })

    it('falls back to createdAt for a page without a published date', () => {
        const pages = [
            doc('Created', '/created.html', { createdAt: new Date('2024-01-01T00:00:00Z') }),
            doc('Dated', '/dated.html', { date: '2023-01-01' }),
            doc('Created text', '/created-text.html', { createdAt: '2025-01-01' }),
        ]

        expect(order(pages)).toEqual(['Created text', 'Created', 'Dated'])
    })

    it('prefers the published date over createdAt', () => {
        const pages = [
            doc('Rewritten', '/rewritten.html', { date: '2020-01-01', createdAt: '2025-01-01' }),
            doc('Other', '/other.html', { date: '2021-01-01' }),
        ]

        expect(order(pages)).toEqual(['Other', 'Rewritten'])
    })

    // 23:30 without an offset on the 1st is before 00:30+02:00 on the 2nd
    // only when it is read as UTC; read in a zone east of UTC+1 it is not.
    it('reads a time without an offset as UTC, whatever the machine\'s time zone', () => {
        const pages = [
            doc('Evening', '/evening.html', { date: '2024-03-01 23:30' }),
            doc('Night', '/night.html', { date: '2024-03-02T00:30:00+02:00' }),
            doc('Midnight', '/midnight.html', { date: '2024-03-01T23:00:00Z' }),
        ]

        expect(order(pages)).toEqual(['Evening', 'Midnight', 'Night'])
    })

    it('orders pages of the same moment by href, whatever order they come in', () => {
        const pages = [
            doc('B', '/b.html', { date: '2024-01-01' }),
            doc('C', '/c.html', { date: '2024-01-01T00:00:00Z' }),
            doc('A', '/a.html', { createdAt: new Date('2024-01-01T00:00:00Z') }),
        ]

        expect(order(pages)).toEqual(['A', 'B', 'C'])
        expect(order([...pages].reverse())).toEqual(['A', 'B', 'C'])
    })

    it('puts pages without a usable date last, by href, and names a createdAt it cannot read', () => {
        const pages = [
            doc('None', '/z-none.html'),
            doc('Worded', '/a-worded.html', { createdAt: 'January 15, 2025' }),
            doc('Dated', '/dated.html', { date: '2020-01-01' }),
            doc('Null', '/m-null.html', { createdAt: null }),
        ]
        const expected = ['Dated', 'Worded', 'Null', 'None']
        const warning = '/a-worded.html: ignoring createdAt "January 15, 2025", '
            + 'expected a date like 2026-10-01 or 2026-10-01T09:30:00Z'

        const reversed = [...pages].reverse()

        expect(collect((options) => order(pages, options))).toEqual({ result: expected, warnings: [warning] })
        expect(collect((options) => order(reversed, options))).toEqual({ result: expected, warnings: [warning] })
    })

    it('warns once about a published date it cannot read, however often the page is compared', () => {
        const pages = [
            doc('German', '/german.html', { date: '1.10.2026', createdAt: '2024-05-01' }),
            doc('A', '/a.html', { date: '2024-01-01' }),
            doc('B', '/b.html', { date: '2024-02-01' }),
            doc('C', '/c.html', { date: '2024-03-01' }),
        ]
        const { result, warnings } = collect((options) => order(pages, options))

        expect(result).toEqual(['German', 'C', 'B', 'A'])
        expect(warnings).toEqual([
            '/german.html: ignoring date "1.10.2026", expected a date like 2026-10-01 or 2026-10-01T09:30:00Z',
        ])
    })
})

describe('overviewPages', () => {
    const build = (pages, settings, app = { lang: 'en' }, options = {}) => (
        overviewPages(tagGroups(pages, app, settings).groups, settings, options)
    )

    it('generates one page per tag, with the keys core renders a page from', () => {
        const before = Date.now()
        const [page] = build([doc('Post', '/post.html', { tags: 'Web Development' })], config())

        expect(page.content).toBe('')
        expect(page.meta.createdAt).toBeInstanceOf(Date)
        expect(page.meta.createdAt.getTime()).toBeGreaterThanOrEqual(before)
        expect({ ...page.meta, createdAt: null, taggedPages: titles(page.meta.taggedPages) }).toEqual({
            layout: 'pages/default.pug',
            title: 'Web Development',
            createdAt: null,
            href: '/tags/web-development.html',
            fullPath: '/tags/web-development.html',
            htmlPathName: '/tags/web-development.html',
            dirname: '/tags',
            filename: 'web-development.html',
            pagePathName: 'tags',
            tag: 'Web Development',
            tagSlug: 'web-development',
            taggedPages: ['Post'],
        })
    })

    it('writes the keys in the order 3.4.1 wrote them', () => {
        const [page] = build([doc('Post', '/post.html', { tags: 'css' })], GROUPED)

        expect(Object.keys(page.meta)).toEqual([
            'layout', 'title', 'createdAt', 'href', 'fullPath', 'htmlPathName', 'dirname', 'filename', 'pagePathName',
            'tag', 'tagSlug', 'lang', 'taggedPages',
        ])
    })

    it('generates the pages in the order of the cloud, language by language', () => {
        expect(build(SITE, GROUPED).map(({ meta }) => meta.href)).toEqual([
            '/de/tags/barrierefreiheit.html',
            '/de/tags/links.html',
            '/tags/html.html',
            '/tags/links.html',
            '/es/tags/links.html',
        ])
        expect(build(SITE, config()).map(({ meta }) => meta.href)).toEqual([
            '/tags/barrierefreiheit.html',
            '/tags/html.html',
            '/tags/links.html',
        ])
    })

    it('lists the pages that carry the tag in any spelling, newest first, as they were given', () => {
        const pages = [
            doc('Upper', '/upper.html', { tags: 'CSS', date: '2024-01-01' }),
            doc('Lower', '/lower.html', { tags: ['html', 'css'], date: '2024-03-01' }),
            doc('Twice', '/twice.html', { tags: 'css, Css', date: '2024-02-01' }),
            doc('Other', '/other.html', { tags: 'html' }),
        ]
        const generated = build(pages, config())
        const css = generated.find(({ meta }) => meta.tagSlug === 'css')

        expect(titles(generated)).toEqual(['CSS', 'html'])
        expect(titles(css.meta.taggedPages)).toEqual(['Lower', 'Twice', 'Upper'])
        expect(css.meta.taggedPages[0]).toBe(pages[1])
    })

    it('lists only the pages of its own language with group_by_lang, and carries that language', () => {
        const generated = build(SITE, GROUPED)
        const links = generated.filter(({ meta }) => meta.tagSlug === 'links')

        expect(links.map(({ meta }) => [meta.lang, titles(meta.taggedPages)])).toEqual([
            ['de', ['Verweise']],
            ['en', ['Links']],
            ['es', ['Enlaces']],
        ])
    })

    it('lists the pages of every language, and sets no lang, without group_by_lang', () => {
        const [, , links] = build(SITE, config())

        expect(titles(links.meta.taggedPages)).toEqual(['Enlaces', 'Verweise', 'Links'])
        expect(links.meta).not.toHaveProperty('lang')
    })

    it('merges tag_overview_meta into every page, its layout before tag_overview_layout', () => {
        const pages = [doc('Post', '/post.html', { tags: 'css' })]
        const withLayout = config({
            tag_overview_layout: 'pages/tag.pug',
            tag_overview_meta: { description: 'Browse', layout: 'pages/other.pug', title: 'ignored' },
        })
        const without = config({ tag_overview_layout: 'pages/tag.pug', tag_overview_meta: { description: 'Browse' } })

        expect(build(pages, withLayout)[0].meta).toMatchObject({ description: 'Browse', layout: 'pages/other.pug', title: 'css' })
        expect(build(pages, without)[0].meta).toMatchObject({ description: 'Browse', layout: 'pages/tag.pug' })
    })

    it('gives the page the language it was generated for, whatever tag_overview_meta says', () => {
        const grouped = config({ group_by_lang: true, tag_overview_meta: { lang: 'fr' } })

        expect(build([SITE[1]], grouped).map(({ meta }) => meta.lang)).toEqual(['de', 'de'])
    })

    it('generates nothing for pages without tags', () => {
        expect(build([doc('Post', '/post.html')], config())).toEqual([])
    })

    it('hands a date warning on, once for a page under several tags', () => {
        const pages = [
            doc('German', '/german.html', { tags: 'css, html', date: '1.10.2026', createdAt: '2024-01-01' }),
            doc('Dated', '/dated.html', { tags: 'css, html', date: '2023-01-01' }),
        ]
        const { result, warnings } = collect((options) => build(pages, config(), {}, options))

        expect(titles(result[0].meta.taggedPages)).toEqual(['German', 'Dated'])
        expect(warnings).toEqual([
            '/german.html: ignoring date "1.10.2026", expected a date like 2026-10-01 or 2026-10-01T09:30:00Z',
        ])
    })

    it('reads published as a flag silently and lists the page by its createdAt', () => {
        const pages = [
            doc('Flagged', '/flagged.html', { tags: 'css, html', published: true, createdAt: '2024-01-01' }),
            doc('Hidden', '/hidden.html', { tags: 'css, html', published: false, createdAt: '2022-01-01' }),
            doc('Dated', '/dated.html', { tags: 'css, html', date: '2023-01-01' }),
        ]
        const { result, warnings } = collect((options) => build(pages, config(), {}, options))

        expect(titles(result[0].meta.taggedPages)).toEqual(['Flagged', 'Dated', 'Hidden'])
        expect(warnings).toEqual([])
    })

    it('reads no date of a page that carries no tag', () => {
        const pages = [doc('Untagged', '/untagged.html', { date: 'soon' }), doc('Only', '/only.html', { tags: 'css', date: 'soon' })]
        const { warnings } = collect((options) => build(pages, config(), {}, options))

        // One tagged page: nothing to compare, so nothing is read either.
        expect(warnings).toEqual([])
    })
})

describe('withTagData', () => {
    const add = (pages, settings, app = { lang: 'en' }) => withTagData(pages, tagGroups(pages, app, settings), settings)

    it('gives every page its tagLinks, an empty list without tags', () => {
        const [post, about] = add([doc('Post', '/post.html', { tags: 'CSS, web development' }), doc('About', '/about.html')], config())

        expect(post.meta.tagLinks).toEqual([
            { name: 'CSS', slug: 'css', href: '/tags/css.html' },
            { name: 'web development', slug: 'web-development', href: '/tags/web-development.html' },
        ])
        expect(about.meta.tagLinks).toEqual([])
    })

    it('keeps the page\'s content and meta and sets no tagCloud without group_by_lang', () => {
        const [post] = add([doc('Post', '/post.html', { tags: 'css', description: 'Kept' })], config())

        expect(post.content).toBe('<h1>Post</h1>')
        expect(post.meta).toMatchObject({ title: 'Post', description: 'Kept', tags: 'css' })
        expect(post.meta).not.toHaveProperty('tagCloud')
    })

    it('links each page to the tag pages of its own language and gives it that language\'s cloud', () => {
        const result = add(SITE, GROUPED)

        expect(result.map(({ meta }) => meta.tagLinks.map(({ href }) => href))).toEqual([
            ['/tags/links.html', '/tags/html.html'],
            ['/de/tags/links.html', '/de/tags/barrierefreiheit.html'],
            ['/es/tags/links.html'],
            ['/tags/html.html'],
        ])
        expect(result.map(({ meta }) => names(meta.tagCloud))).toEqual([
            ['html', 'links'],
            ['barrierefreiheit', 'links'],
            ['links'],
            ['html', 'links'],
        ])
    })

    it('gives a page of a language without tags an empty cloud', () => {
        const pages = [doc('Solo', '/fr/solo.html', { lang: 'fr' })]
        const tags = tagGroups(SITE, { lang: 'en' }, GROUPED)

        expect(withTagData(pages, tags, GROUPED)[0].meta.tagCloud).toEqual([])
    })

    it('does not change the pages it was given', () => {
        const before = structuredClone(SITE)

        add(SITE, GROUPED)

        expect(SITE).toEqual(before)
    })

    it('gives an entry without a meta mapping an empty tagLinks', () => {
        expect(add([{ content: 'x' }], config())).toEqual([{ content: 'x', meta: { tagLinks: [] } }])
    })
})
