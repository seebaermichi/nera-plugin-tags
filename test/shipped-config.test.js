import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadYaml, useSiteCwd } from '@nera-static/test-utils'
import { getAppData, getMetaData } from '../index.js'
import { defaults, isImageKey, normalizeConfig } from '../src/config.js'
import { ROOT, doc, renderTemplate } from './helpers.js'

// `nera add tags` copies this file into a site that has none. Whatever is
// active in it becomes the site's config, so it may hold the built-in
// defaults only: a sample image or sample meta in it would land on every
// tag page of every fresh site.
const shipped = path.join(ROOT, 'config/tags.yaml')
const text = fs.readFileSync(shipped, 'utf-8')

const PAGES = [
    doc('Getting Started with JavaScript', '/articles/js-basics.html', {
        description: 'Learn the basics',
        date: '2026-01-02',
        tags: 'javascript, web development',
    }),
    doc('CSS Grid Layout Guide', '/articles/css-grid.html', {
        description: 'Master CSS Grid',
        date: '2026-02-03',
        tags: 'css, web development',
    }),
]

/** Both hooks for a site with these files, and every tag page through the shipped template. */
function build(files) {
    useSiteCwd(files)

    const app = getAppData({ app: { lang: 'en' }, pagesData: PAGES })
    const pages = getMetaData({ app, pagesData: PAGES })
    const generated = pages.filter(({ meta }) => meta.tagSlug)

    return {
        // `tagsConfig` is the file itself, so it differs by design.
        app: { ...app, tagsConfig: null },
        // A tag page's createdAt is the moment of the build.
        pages: pages.map((page) => (page.meta.tagSlug ? { ...page, meta: { ...page.meta, createdAt: null } } : page)),
        overviews: generated.map(({ meta }) => renderTemplate('pages/tag-overview.pug', { app, meta })),
    }
}

describe('config/tags.yaml', () => {
    it('reads without a warning', () => {
        const warnings = []

        normalizeConfig(loadYaml(shipped), { warn: (message) => warnings.push(message) })

        expect(warnings).toEqual([])
    })

    it('sets every key that has a default, to that default', () => {
        const { tag_overview_meta, ...listed } = defaults()

        expect(loadYaml(shipped)).toEqual(listed)
        expect(tag_overview_meta).toEqual({})
    })

    it('activates no sample image and no sample meta', () => {
        expect(Object.keys(loadYaml(shipped)).filter(isImageKey)).toEqual([])
        expect(loadYaml(shipped)).not.toHaveProperty('tag_overview_meta')
    })

    it('shows the keys without a default as comments', () => {
        expect(text).toContain('\n# tag_overview_meta:\n#     keywords: some, tag, related, keys\n')
        expect(text).toContain('\n# tag_overview_default_image: /img/banner/banner.jpg\n')
        expect(text).toContain('\n# tag_overview_web-development_image: /img/banner/website-banner.jpg\n')
        expect(text).toContain('\n# tag_overview_de_web-development_image: /img/banner/webseite-banner.jpg\n')
    })

    it('builds the same tag pages as a site without the file', () => {
        const without = build({})
        const withFile = build({ 'config/tags.yaml': text })

        expect(withFile).toEqual(without)
        expect(withFile.overviews).toHaveLength(3)
        expect(withFile.overviews.join('')).not.toContain('tag-overview__image')
    })

    it('builds what its comments promise once they are active', () => {
        const active = text.replaceAll(/^# (tag_overview_(?:meta|.+_image):| {4}(?:keywords|description):)/gm, '$1')
        const { pages, overviews } = build({ 'config/tags.yaml': active })
        const generated = pages.filter(({ meta }) => meta.tagSlug)

        expect(generated.map(({ meta }) => meta.keywords)).toEqual(Array(3).fill('some, tag, related, keys'))
        expect(overviews.map((html) => /src="([^"]+)"/.exec(html)[1])).toEqual([
            '/img/banner/banner.jpg',
            '/img/banner/banner.jpg',
            '/img/banner/website-banner.jpg',
        ])
    })
})

describe('README.md', () => {
    it('shows the shipped config file as it is', () => {
        const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf-8')

        expect(readme).toContain(`\`\`\`yaml\n${text}\`\`\``)
    })
})

describe('package.json', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf-8'))

    // index.js imports src/, so a tarball without it fails on import.
    it('ships the config, the entry point, src/ and the views with their bin', () => {
        expect(pkg.files).toEqual(expect.arrayContaining(['bin', 'config', 'index.js', 'src', 'views', 'CHANGELOG.md']))
    })

    it('has the package entry as its one export', () => {
        expect(pkg.main).toBe('index.js')
        expect(pkg.exports).toEqual({ '.': './index.js' })
    })
})
