import { describe, expect, it } from 'vitest'
import { renderTemplate } from './helpers.js'

// The shipped views, rendered from data as the hooks write it. Markup and
// class names are the public contract a site styles against, so every
// expectation is the whole string: these are the bytes 3.4.1 rendered.

const TAGS = [
    { name: 'CSS & <b>', slug: 'css-b', href: '/tags/css-b.html' },
    { name: 'web development', slug: 'web-development', href: '/tags/web-development.html' },
]

const links = (block) => (
    `<a class="${block}__item" href="/tags/css-b.html">CSS &amp; &lt;b&gt;</a>` +
        `<a class="${block}__item" href="/tags/web-development.html">web development</a>`
)

describe('partials/tag-cloud.pug', () => {
    it('renders one link per tag of app.tagCloud, in the order given', () => {
        expect(renderTemplate('partials/tag-cloud.pug', { app: { tagCloud: TAGS } })).toBe(
            `<section class="tag-cloud">${links('tag-cloud')}</section>`,
        )
    })

    it('prefers the page\'s own meta.tagCloud', () => {
        const locals = { app: { tagCloud: TAGS }, meta: { tagCloud: [{ name: 'Rezepte', href: '/de/tags/rezepte.html' }] } }

        expect(renderTemplate('partials/tag-cloud.pug', locals)).toBe(
            '<section class="tag-cloud"><a class="tag-cloud__item" href="/de/tags/rezepte.html">Rezepte</a></section>',
        )
    })

    it('falls back to app.tagCloud for a page without meta.tagCloud', () => {
        expect(renderTemplate('partials/tag-cloud.pug', { app: { tagCloud: TAGS }, meta: {} })).toBe(
            `<section class="tag-cloud">${links('tag-cloud')}</section>`,
        )
    })

    it.each([
        ['an empty cloud', { app: { tagCloud: [] } }],
        ['no cloud at all', { app: {} }],
        ['an empty cloud of the page and none of the site', { app: {}, meta: { tagCloud: [] } }],
    ])('renders nothing for %s', (label, locals) => {
        expect(renderTemplate('partials/tag-cloud.pug', locals)).toBe('')
    })
})

describe('partials/tag-links.pug', () => {
    it('renders one link per tag of the page', () => {
        expect(renderTemplate('partials/tag-links.pug', { meta: { tagLinks: TAGS } })).toBe(
            `<section class="tag-links">${links('tag-links')}</section>`,
        )
    })

    it('renders nothing for a page without tags', () => {
        expect(renderTemplate('partials/tag-links.pug', { meta: { tagLinks: [] } })).toBe('')
    })
})

describe('pages/tag-overview.pug', () => {
    const item = (title, href, { date = '', description = '', more = 'Read more' } = {}) => (
        `<article class="tag-overview__item"><h2 class="tag-overview__item-title">${title}</h2>${date}` +
            `<p class="tag-overview__item-description">${description}</p>` +
            `<a class="tag-overview__item-link" href="${href}">${more}</a></article>`
    )
    const time = (iso, text) => `<time class="tag-overview__item-date" datetime="${iso}">${text}</time>`
    const overview = (title, { image = '', items = '' } = {}) => (
        '<section class="tag-overview"><header class="tag-overview__header">' +
            `<h1 class="tag-overview__title">${title}</h1>` +
            `${image && `<img class="tag-overview__image" src="${image}" alt=""/>`}</header>` +
            `${items && `<section class="tag-overview__content">${items}</section>`}</section>`
    )

    const GRID = { meta: { title: 'Grid <guide>', description: 'Learn & more', href: '/a/grid.html', createdAt: new Date('2026-02-03T00:00:00Z') } }
    const tagPage = (meta = {}) => ({ title: 'web development', tag: 'web development', tagSlug: 'web-development', ...meta })

    it('renders the tag, its image and every tagged page, in the order given', () => {
        const taggedPages = [
            GRID,
            { meta: { title: 'No date', href: '/a/none.html' } },
            { meta: { title: 'Text date', description: 'd', href: '/a/text.html', createdAt: '2026-09-21' } },
            { meta: { title: 'Bad date', description: 'd', href: '/a/bad.html', createdAt: 'soon' } },
        ]
        const html = renderTemplate('pages/tag-overview.pug', {
            app: { lang: 'en', tagsConfig: { tag_overview_default_image: '/img/d.jpg' } },
            meta: tagPage({ taggedPages }),
        })

        expect(html).toBe(overview('web development', {
            image: '/img/d.jpg',
            items: item('Grid &lt;guide&gt;', '/a/grid.html', { date: time('2026-02-03', 'February 3, 2026'), description: 'Learn &amp; more' }) +
                item('No date', '/a/none.html') +
                item('Text date', '/a/text.html', { date: time('2026-09-21', 'September 21, 2026'), description: 'd' }) +
                item('Bad date', '/a/bad.html', { description: 'd' }),
        }))
    })

    it('writes the date in the page language and the link text through t()', () => {
        const html = renderTemplate('pages/tag-overview.pug', {
            app: { lang: 'en' },
            t: (key) => ({ 'Read more': 'Weiterlesen' })[key] ?? key,
            meta: tagPage({ lang: 'de', taggedPages: [GRID] }),
        })

        expect(html).toBe(overview('web development', {
            items: item('Grid &lt;guide&gt;', '/a/grid.html', {
                date: time('2026-02-03', '3. Februar 2026'),
                description: 'Learn &amp; more',
                more: 'Weiterlesen',
            }),
        }))
    })

    // A page's date is a day, not a moment: a time late in the UTC day stays
    // on that day whatever the build machine's time zone is.
    it('reads the date in UTC', () => {
        const late = { meta: { title: 'Late', href: '/late.html', createdAt: new Date('2026-09-21T23:30:00Z') } }
        const html = renderTemplate('pages/tag-overview.pug', { app: { lang: 'en' }, meta: tagPage({ taggedPages: [late] }) })

        expect(html).toBe(overview('web development', {
            items: item('Late', '/late.html', { date: time('2026-09-21', 'September 21, 2026') }),
        }))
    })

    it('renders the header alone without app.tagsConfig and without tagged pages', () => {
        expect(renderTemplate('pages/tag-overview.pug', { app: {}, meta: tagPage() })).toBe(overview('web development'))
        expect(renderTemplate('pages/tag-overview.pug', { app: {}, meta: tagPage({ taggedPages: [] }) })).toBe(
            overview('web development'),
        )
    })

    // Most specific first: language and slug, slug, the tag as written,
    // the language's default, the default.
    it.each([
        ['the language and slug', {}, '/img/de-slug.jpg'],
        ['the slug', { 'tag_overview_de_web-development_image': null }, '/img/slug.jpg'],
        ['the tag as written', { 'tag_overview_de_web-development_image': null, 'tag_overview_web-development_image': null }, '/img/name.jpg'],
        ['the language\'s default', {
            'tag_overview_de_web-development_image': null,
            'tag_overview_web-development_image': null,
            'tag_overview_web development_image': null,
        }, '/img/de-default.jpg'],
        ['the default', {
            'tag_overview_de_web-development_image': null,
            'tag_overview_web-development_image': null,
            'tag_overview_web development_image': null,
            tag_overview_de_default_image: null,
        }, '/img/default.jpg'],
    ])('takes the image keyed by %s', (label, without, image) => {
        const tagsConfig = {
            'tag_overview_de_web-development_image': '/img/de-slug.jpg',
            'tag_overview_web-development_image': '/img/slug.jpg',
            'tag_overview_web development_image': '/img/name.jpg',
            tag_overview_de_default_image: '/img/de-default.jpg',
            tag_overview_default_image: '/img/default.jpg',
            ...without,
        }

        expect(renderTemplate('pages/tag-overview.pug', { app: { lang: 'en', tagsConfig }, meta: tagPage({ lang: 'de' }) })).toBe(
            overview('web development', { image }),
        )
    })
})
