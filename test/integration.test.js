import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { $, buildSite, listFiles, makeSite, readPublic } from '@nera-static/test-utils'
import { ROOT, TEMPLATES, VIEWS } from './helpers.js'

// End to end through core's real pipeline: a throwaway site loads this
// repo's index.js as a local plugin, carries the shipped views under
// views/vendor/plugin-tags/ as `npx nera-tags` puts them there, includes
// them in its layouts, and `run()` builds it.

const ENTRY = path.join(ROOT, 'index.js')

const VENDOR = Object.fromEntries(TEMPLATES.map((name) => (
    [`views/vendor/plugin-tags/${name}`, fs.readFileSync(path.join(VIEWS, name), 'utf-8')]
)))

const markdown = (frontmatter, layout = true) => (
    ['---', ...(layout ? ['layout: layout.pug'] : []), ...frontmatter, '---', 'Text', ''].join('\n')
)

const LAYOUT = [
    'doctype html',
    'html(lang=meta.lang || app.lang)',
    '    body',
    '        main',
    '            block main',
    '                != content',
    '        footer',
    '            include /vendor/plugin-tags/partials/tag-links',
    '        aside',
    '            include /vendor/plugin-tags/partials/tag-cloud',
].join('\n')

// The layout of the tag pages: the site's layout around the shipped view.
const TAG_LAYOUT = [
    'extends /layout',
    'block main',
    '    include /vendor/plugin-tags/pages/tag-overview',
].join('\n')

const VIEWS_OF_SITE = { ...VENDOR, 'views/layout.pug': LAYOUT, 'views/pages/default.pug': TAG_LAYOUT }

/** The links of one of the two partials on a built page, as `[href, text]`. */
function links(root, rel, block) {
    const page = $(readPublic(root, rel))
    return page(`.${block}__item`).map((_, el) => [[page(el).attr('href'), page(el).text()]]).get()
}

/** The tag page at `rel`: its title, its image and its items as `[href, title, datetime]`. */
function overview(root, rel) {
    const page = $(readPublic(root, rel))
    const items = page('.tag-overview__item').map((_, el) => [[
        page(el).find('.tag-overview__item-link').attr('href'),
        page(el).find('.tag-overview__item-title').text(),
        page(el).find('.tag-overview__item-date').attr('datetime'),
    ]]).get()

    return { lang: page('html').attr('lang'), title: page('.tag-overview__title').text(), image: page('.tag-overview__image').attr('src'), items }
}

describe('a site without config/tags.yaml', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeSite({
            plugins: { tags: ENTRY },
            files: {
                ...VIEWS_OF_SITE,
                'pages/index.md': markdown(['title: Home']),
                // Unquoted, quoted with a time, with an offset: all read as UTC.
                'pages/articles/js-basics.md': markdown([
                    'title: JS basics',
                    'description: Learn JavaScript',
                    'tags: JavaScript, web development',
                    'date: 2023-01-15',
                ]),
                'pages/articles/grid.md': markdown([
                    'title: Grid guide',
                    'tags:',
                    '    - css',
                    '    - web development',
                    'date: "2023-02-10 23:30"',
                ]),
                'pages/articles/specificity.md': markdown(['title: Specificity', 'tags: CSS', 'date: 2023-02-11T00:30:00+02:00']),
                'pages/articles/same-day.md': markdown(['title: Same day', 'tags: css', 'date: 2023-02-10T22:30:00Z']),
                'pages/fragment.md': markdown(['title: Fragment', 'tags: css', 'date: 2020-01-01'], false),
            },
        })
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('builds without warnings', () => {
        expect(warnings).toEqual([])
    })

    it('writes one page per tag to /tags, beside the site\'s own pages', () => {
        expect(listFiles(path.join(root, 'public'), ['.html'])).toEqual([
            'articles/grid.html',
            'articles/js-basics.html',
            'articles/same-day.html',
            'articles/specificity.html',
            'index.html',
            'tags/css.html',
            'tags/javascript.html',
            'tags/web-development.html',
        ])
    })

    it('renders the cloud on every page, the tag pages included', () => {
        const cloud = [
            ['/tags/css.html', 'CSS'],
            ['/tags/javascript.html', 'JavaScript'],
            ['/tags/web-development.html', 'web development'],
        ]

        expect(links(root, 'index.html', 'tag-cloud')).toEqual(cloud)
        expect(links(root, 'tags/css.html', 'tag-cloud')).toEqual(cloud)
    })

    it('renders a page\'s own tags in its own spelling, and none on a page without tags', () => {
        expect(links(root, 'articles/grid.html', 'tag-links')).toEqual([
            ['/tags/css.html', 'css'],
            ['/tags/web-development.html', 'web development'],
        ])
        expect($(readPublic(root, 'index.html'))('.tag-links')).toHaveLength(0)
        expect($(readPublic(root, 'tags/css.html'))('.tag-links')).toHaveLength(0)
    })

    // The dates the template prints are left out here: it reads a quoted
    // time without an offset in the build machine's zone.
    it('lists the pages of a tag newest first, pages of one moment by href', () => {
        const { items, ...rest } = overview(root, 'tags/css.html')

        expect(rest).toEqual({ lang: 'en', title: 'CSS', image: undefined })
        expect(items.map(([href, title]) => [href, title])).toEqual([
            ['/articles/grid.html', 'Grid guide'],
            ['/articles/same-day.html', 'Same day'],
            ['/articles/specificity.html', 'Specificity'],
            // A page without a layout is listed, though Nera writes no file for it.
            ['/fragment.html', 'Fragment'],
        ])
        expect(fs.existsSync(path.join(root, 'public/fragment.html'))).toBe(false)
    })

    it('renders the markup the README documents', () => {
        const page = $(readPublic(root, 'tags/javascript.html'))

        expect(page.html('.tag-overview').replace(/\s*\n\s*/g, '')).toBe(
            '<section class="tag-overview"><header class="tag-overview__header">' +
                '<h1 class="tag-overview__title">JavaScript</h1></header>' +
                '<section class="tag-overview__content">' +
                '<article class="tag-overview__item"><h2 class="tag-overview__item-title">JS basics</h2>' +
                '<time class="tag-overview__item-date" datetime="2023-01-15">January 15, 2023</time>' +
                '<p class="tag-overview__item-description">Learn JavaScript</p>' +
                '<a class="tag-overview__item-link" href="/articles/js-basics.html">Read more</a></article>' +
                '</section></section>',
        )
    })
})

describe('a multilingual site with group_by_lang, its own paths and images', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeSite({
            plugins: { tags: ENTRY },
            files: {
                ...VENDOR,
                'views/layout.pug': LAYOUT,
                'views/pages/tag.pug': TAG_LAYOUT,
                'config/app.yaml': [
                    'name: Demo',
                    'lang: en',
                    'origin: https://example.com/',
                    'translations:',
                    '    de:',
                    '        Read more: Weiterlesen',
                    '',
                ].join('\n'),
                'config/tags.yaml': [
                    'meta_property_name: topics',
                    'tag_separator: ";"',
                    'tag_overview_path: tutorials/topics/',
                    'tag_overview_layout: pages/tag.pug',
                    'tag_overview_meta:',
                    '    description: Pages by topic',
                    'group_by_lang: true',
                    'tag_overview_default_image: /img/default.jpg',
                    'tag_overview_de_links_image: /img/verweise.jpg',
                    '',
                ].join('\n'),
                'pages/tutorials/links.md': markdown(['title: Links', 'topics: links; html', 'date: 2023-01-15']),
                'pages/de/tutorials/links.md': markdown([
                    'title: Verweise',
                    'lang: de',
                    'topics: links; Barrierefreiheit',
                    'date: 2023-02-15',
                ]),
                'pages/de/tutorials/bilder.md': markdown(['title: Bilder', 'lang: de', 'topics: [barrierefreiheit]', 'date: 1.3.2023']),
                'pages/es/tutorials/enlaces.md': markdown(['title: Enlaces', 'lang: es', 'topics: links', 'date: 2023-03-15']),
            },
        })
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('warns about the one date it cannot read and builds on', () => {
        expect(warnings).toEqual([
            '⚠️ plugin-tags: /de/tutorials/bilder.html: ignoring date "1.3.2023", ' +
                'expected a date like 2026-10-01 or 2026-10-01T09:30:00Z',
        ])
    })

    it('writes each language\'s tag pages into that language\'s tree', () => {
        expect(listFiles(path.join(root, 'public'), ['.html']).filter((file) => file.includes('topics/'))).toEqual([
            'de/tutorials/topics/barrierefreiheit.html',
            'de/tutorials/topics/links.html',
            'es/tutorials/topics/links.html',
            'tutorials/topics/html.html',
            'tutorials/topics/links.html',
        ])
    })

    it('renders each page with the cloud and the links of its own language', () => {
        expect(links(root, 'de/tutorials/links.html', 'tag-cloud')).toEqual([
            ['/de/tutorials/topics/barrierefreiheit.html', 'Barrierefreiheit'],
            ['/de/tutorials/topics/links.html', 'links'],
        ])
        expect(links(root, 'de/tutorials/links.html', 'tag-links')).toEqual([
            ['/de/tutorials/topics/links.html', 'links'],
            ['/de/tutorials/topics/barrierefreiheit.html', 'Barrierefreiheit'],
        ])
        expect(links(root, 'tutorials/links.html', 'tag-cloud')).toEqual([
            ['/tutorials/topics/html.html', 'html'],
            ['/tutorials/topics/links.html', 'links'],
        ])
        expect(links(root, 'es/tutorials/topics/links.html', 'tag-cloud')).toEqual([['/es/tutorials/topics/links.html', 'links']])
    })

    it('renders a tag page in its language, with that language\'s pages and image', () => {
        // Bilder has no date the plugin can read, so it comes last; core
        // gives it the file's date as createdAt, which the template prints.
        const german = overview(root, 'de/tutorials/topics/barrierefreiheit.html')

        expect({ ...german, items: german.items.map(([href, title]) => [href, title]) }).toEqual({
            lang: 'de',
            title: 'Barrierefreiheit',
            image: '/img/default.jpg',
            items: [
                ['/de/tutorials/links.html', 'Verweise'],
                ['/de/tutorials/bilder.html', 'Bilder'],
            ],
        })
        expect(overview(root, 'de/tutorials/topics/links.html')).toEqual({
            lang: 'de',
            title: 'links',
            image: '/img/verweise.jpg',
            items: [['/de/tutorials/links.html', 'Verweise', '2023-02-15']],
        })
        expect(overview(root, 'tutorials/topics/links.html')).toEqual({
            lang: 'en',
            title: 'links',
            image: '/img/default.jpg',
            items: [['/tutorials/links.html', 'Links', '2023-01-15']],
        })
    })

    it('translates the link text and writes the date in the page language', () => {
        const page = $(readPublic(root, 'de/tutorials/topics/links.html'))

        expect(page('.tag-overview__item-link').text()).toBe('Weiterlesen')
        expect(page('.tag-overview__item-date').text()).toBe('15. Februar 2023')
    })
})
