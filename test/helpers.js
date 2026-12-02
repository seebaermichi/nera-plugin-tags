import path from 'node:path'
import pug from 'pug'

export const ROOT = path.resolve(import.meta.dirname, '..')
export const VIEWS = path.join(ROOT, 'views')

/** Every file the plugin ships under views/, relative to it. */
export const TEMPLATES = ['pages/tag-overview.pug', 'partials/tag-cloud.pug', 'partials/tag-links.pug']

/**
 * A shipped template, rendered as it stands in the package.
 *
 * @param {string} name one of `TEMPLATES`
 * @param {object} locals what the page gets: `app`, `meta`, `t`
 * @returns {string}
 */
export function renderTemplate(name, locals) {
    return pug.renderFile(path.join(VIEWS, name), locals)
}

/**
 * One entry of `pagesData` as core hands it to the hooks: a rendered page
 * at `href`.
 *
 * @param {string} title
 * @param {string} href
 * @param {object} [meta] more frontmatter, such as `tags` or `lang`
 * @returns {{ content: string, meta: object }}
 */
export function doc(title, href, meta = {}) {
    return { content: `<h1>${title}</h1>`, meta: { title, href, layout: 'layouts/default.pug', ...meta } }
}

/** The names of a tag cloud or of a page's tag links, in their order. */
export const names = (tags) => tags.map((tag) => tag.name)

/** The titles of a list of pages, in its order. */
export const titles = (pages) => pages.map((page) => page.meta.title)
