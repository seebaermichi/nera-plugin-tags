import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { useSiteCwd } from '@nera-static/test-utils'
import { getAppData, getMetaData } from '../index.js'
import { ROOT, doc, renderTemplate } from './helpers.js'

// The README's "Markup" blocks are what the shipped templates render for
// the two pages of its Usage section. A template change that does not
// reach the README fails here.
const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf-8')

// The two pages of the README's Usage section, as core hands them over.
const PAGES = [
    doc('Getting Started with JavaScript', '/articles/js-basics.html', {
        description: 'Learn the basics of JavaScript programming',
        date: new Date('2026-01-02T00:00:00Z'),
        createdAt: new Date('2026-01-02T00:00:00Z'),
        tags: 'javascript, web development',
    }),
    doc('CSS Grid Layout Guide', '/articles/css-grid.html', {
        description: 'Master CSS Grid for modern web layouts',
        date: new Date('2026-02-03T00:00:00Z'),
        createdAt: new Date('2026-02-03T00:00:00Z'),
        tags: ['css', 'web development'],
    }),
]

function build() {
    useSiteCwd({})

    const app = getAppData({ app: { lang: 'en' }, pagesData: PAGES })
    const pages = getMetaData({ app, pagesData: PAGES })

    return { app, pages, tagPage: pages.find(({ meta }) => meta.tagSlug === 'web-development') }
}

/** The `html` code blocks of the README, in their order. */
const htmlBlocks = readme.split('```html\n').slice(1).map((block) => block.split('```')[0])

describe('README.md, Generated Output', () => {
    it('shows the tag cloud and the tag links as the templates render them', () => {
        const { app, pages } = build()

        expect(htmlBlocks[0]).toBe([
            '<!-- partials/tag-cloud.pug -->',
            renderTemplate('partials/tag-cloud.pug', { app, meta: pages[1].meta }),
            '',
            '<!-- partials/tag-links.pug, on the CSS page -->',
            renderTemplate('partials/tag-links.pug', { app, meta: pages[1].meta }),
            '',
        ].join('\n'))
    })

    it('shows the tag page as the template renders it, broken into lines', () => {
        const { app, tagPage } = build()
        const [comment, ...lines] = htmlBlocks[1].split('\n')

        expect(comment).toBe('<!-- pages/tag-overview.pug, at /tags/web-development.html -->')
        expect(lines.map((line) => line.trim()).join('')).toBe(
            renderTemplate('pages/tag-overview.pug', { app, meta: tagPage.meta }),
        )
    })

    it('shows app.tagCloud and a page\'s meta.tagLinks as the hooks write them', () => {
        const { app, pages } = build()
        const shown = (list) => list.map(({ name, slug, href }) => `    { name: '${name}', slug: '${slug}', href: '${href}' },\n`).join('')

        expect(readme).toContain(`app.tagCloud = [\n${shown(app.tagCloud)}]`)
        expect(readme).toContain(`meta.tagLinks = [\n${shown(pages[1].meta.tagLinks)}]`)
    })

    it('lists every key of a generated tag page', () => {
        const { tagPage } = build()
        const table = readme.split('### The tag pages')[1].split('### Markup')[0]

        for (const key of Object.keys(tagPage.meta)) {
            expect(table, key).toContain(`\`${key}\``)
        }
    })

    it('lists every class the templates render', () => {
        const { app, pages, tagPage } = build()
        const html = renderTemplate('partials/tag-cloud.pug', { app }) +
            renderTemplate('partials/tag-links.pug', { meta: pages[0].meta }) +
            renderTemplate('pages/tag-overview.pug', {
                app: { ...app, tagsConfig: { tag_overview_default_image: '/i.jpg' } },
                meta: tagPage.meta,
            })
        const classes = [...new Set([...html.matchAll(/class="([^"]+)"/g)].map(([, name]) => name))]
        const styling = readme.split('## 🎨 Styling')[1].split('## 📊 Generated Output')[0]

        expect(classes).toHaveLength(14)
        for (const name of classes) {
            expect(styling, name).toContain(`| \`.${name}\` |`)
        }
    })
})

describe('README.md, Plugin ordering', () => {
    it('names the plugin as core names it in config/plugin-order.yaml', () => {
        expect(readme).toContain('start:\n    - plugin-tags\n')
    })
})
