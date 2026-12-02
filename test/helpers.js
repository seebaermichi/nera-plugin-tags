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
