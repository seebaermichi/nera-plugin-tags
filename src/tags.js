// The tags of a page, read from its frontmatter, and what is built from
// them: the tag cloud of a set of pages and the tag links of one page.
// Nothing here depends on the build machine's language or on the order
// core hands the pages over in, which is the file system's.
import { slugify } from '@nera-static/plugin-utils'
import { formatW3C } from '@nera-static/plugin-utils/dates'
import { byString } from '@nera-static/plugin-utils/sort'

/**
 * A tag as the token of its URL: diacritics stripped, case folded, every
 * run of other characters one hyphen. Tags that differ only in case or
 * punctuation share one slug and so one page: `CSS` and `css` are the same
 * tag to a reader. The rule is `slugify` of @nera-static/plugin-utils; the
 * name says what it is applied to, and the package exports it.
 *
 * @param {string} tag a tag as written, trimmed
 * @returns {string} the slug, `''` when the tag has no letter or digit
 */
export function slugifyTag(tag) {
    return slugify(tag)
}

// One entry of the frontmatter value as the text it stands for: text, a
// number or a boolean as written, a date as its day (`2026-10-01`).
// `null` for what has no single text form: a mapping, a nested list.
function tagText(entry) {
    if (entry instanceof Date) return formatW3C(entry)
    return typeof entry === 'object' ? null : String(entry)
}

/**
 * The tags a frontmatter value holds, in the order written. `tags: css, js`
 * and `tags: [css, js]` are both natural to write and YAML types them
 * differently; either works, and each entry of a list may itself hold
 * several tags. A tag without a slug has no page to link to and is left
 * out with a warning, as is an entry that is a mapping or a list.
 *
 * @param {unknown} value the frontmatter value
 * @param {string} separator what separates the tags of a text value
 * @param {{ warn?: (message: string) => void, where?: string }} [options]
 *     where warnings go, and the page they name
 * @returns {Array<{ name: string, slug: string }>} `name` is the tag as written, trimmed
 */
export function readTags(value, separator, { warn = () => {}, where = 'a page' } = {}) {
    const entries = Array.isArray(value) ? value : [value]

    return entries.flatMap((entry) => {
        if (entry === null || entry === undefined) return []

        const text = tagText(entry)
        if (text === null) {
            warn(`${where}: ignoring a tag that is not text, a number or a date`)
            return []
        }
        return text.split(separator).flatMap((part) => {
            const name = part.trim()
            const slug = slugifyTag(name)

            if (name && !slug) {
                warn(`${where}: ignoring the tag ${JSON.stringify(name)}, it has no letter or digit for its URL`)
            }
            return slug ? [{ name, slug }] : []
        })
    })
}

// The address of a tag's page below `path`, the folder of the tag pages.
const tagHref = (path, slug) => `${path}/${slug}.html`

/**
 * The tag links of one page: every tag it carries, in the order and the
 * spelling written, linked to the tag's page.
 *
 * @param {Array<{ name: string, slug: string }>} tags the page's tags (see `readTags`)
 * @param {string} path the folder of the tag pages, such as `/tags`
 * @returns {Array<{ name: string, slug: string, href: string }>}
 */
export function tagLinks(tags, path) {
    return tags.map(({ name, slug }) => ({ name, slug, href: tagHref(path, slug) }))
}

/**
 * The tag cloud of a set of pages: every distinct tag once, ordered by its
 * slug, which ignores case and diacritics. Spellings that share a slug are
 * one entry, named by the spelling that comes first by character code
 * (`CSS` before `Css` before `css`), whatever page it is on.
 *
 * @param {Array<Array<{ name: string, slug: string }>>} tagLists the tags of each page
 * @param {string} path the folder of the tag pages, such as `/tags`
 * @returns {Array<{ name: string, slug: string, href: string }>}
 */
export function tagCloud(tagLists, path) {
    const names = new Map()

    for (const { name, slug } of tagLists.flat()) {
        const known = names.get(slug)
        if (known === undefined || byString(name, known) < 0) names.set(slug, name)
    }
    return [...names]
        .sort(([a], [b]) => byString(a, b))
        .map(([slug, name]) => ({ name, slug, href: tagHref(path, slug) }))
}
