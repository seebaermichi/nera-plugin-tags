// The plugin's config: config/tags.yaml in the site. The reader of
// @nera-static/plugin-utils/config merges the file over defaults() and
// warns about an unknown key or a bad value rather than failing the build:
// a bad value keeps its default.
import { createConfigReader, loadPluginConfig } from '@nera-static/plugin-utils/config'
import { isPlainObject, isText } from '@nera-static/plugin-utils/values'

/** The config file's name in the site's config folder, without `.yaml`. */
export const CONFIG_NAME = 'tags'

/** The config file as the site owner knows it, the prefix of every config warning. */
export const CONFIG_FILE = `config/${CONFIG_NAME}.yaml`

const DEFAULTS = Object.freeze({
    meta_property_name: 'tags',
    tag_separator: ',',
    tag_overview_path: '/tags',
    tag_overview_layout: 'pages/default.pug',
    tag_overview_meta: {},
    group_by_lang: false,
    prefix_default_lang: false,
})

// `tag_overview_default_image`, `tag_overview_<slug>_image`,
// `tag_overview_<lang>_<slug>_image`: the image of a tag page. The shipped
// tag-overview.pug reads them from `app.tagsConfig`; the hooks do not.
const IMAGE_KEY = /^tag_overview_.+_image$/

/**
 * Whether `key` names the image of a tag page, such as
 * `tag_overview_default_image` or `tag_overview_de_web-development_image`.
 *
 * @param {string} key a key of config/tags.yaml
 * @returns {boolean}
 */
export function isImageKey(key) {
    return IMAGE_KEY.test(key)
}

const trimmedText = (name) => (value, current, reader) => (
    isText(value) ? value.trim() : reader.bad(name, value, current)
)

const flag = (name) => (value, current, reader) => (
    typeof value === 'boolean' ? value : reader.bad(name, value, current)
)

const READERS = {
    // The name of the frontmatter key that holds a page's tags.
    meta_property_name: trimmedText('meta_property_name'),

    // What separates the tags of a text value. Kept as written, so `' | '`
    // and a single space work too.
    tag_separator: (value, current, reader) => (
        typeof value === 'string' && value !== '' ? value : reader.bad('tag_separator', value, current)
    ),

    // The folder of the tag pages, with exactly one leading slash and no
    // trailing one, so an href built from it never holds `//`.
    tag_overview_path(value, current, reader) {
        const folder = isText(value) ? value.trim().replace(/^\/+/, '').replace(/\/+$/, '') : ''

        return folder ? `/${folder}` : reader.bad('tag_overview_path', value, current)
    },

    tag_overview_layout: trimmedText('tag_overview_layout'),

    // Merged into the meta of every tag page, as written.
    tag_overview_meta: (value, current, reader) => (
        isPlainObject(value) ? value : reader.bad('tag_overview_meta', value, current)
    ),

    group_by_lang: flag('group_by_lang'),
    prefix_default_lang: flag('prefix_default_lang'),
}

/** The full default config, a fresh copy on every call. */
export function defaults() {
    return structuredClone(DEFAULTS)
}

/**
 * The config from a parsed config/tags.yaml: defaults() with every valid
 * key of `raw` over it. The image keys (see `isImageKey`) are known and
 * left out: they are for the template. Pure apart from warnings;
 * `normalizeConfig({})` is the full default config.
 *
 * @param {unknown} raw the parsed file (`{}` when it is missing)
 * @param {{ warn?: (message: string) => void }} [options] where warnings go
 * @returns {{
 *     meta_property_name: string,
 *     tag_separator: string,
 *     tag_overview_path: string,
 *     tag_overview_layout: string,
 *     tag_overview_meta: object,
 *     group_by_lang: boolean,
 *     prefix_default_lang: boolean,
 * }}
 */
export function normalizeConfig(raw, { warn } = {}) {
    const checked = isPlainObject(raw)
        ? Object.fromEntries(Object.entries(raw).filter(([key]) => !isImageKey(key)))
        : raw

    return createConfigReader({ file: CONFIG_FILE, defaults: DEFAULTS, readers: READERS, warn }).normalize(checked)
}

/**
 * The site's config: config/tags.yaml below `cwd`, in `app.folders.config`
 * when the build uses another config folder. Called inside the hooks, not
 * at module scope, so each build (and each test) sees the current file.
 *
 * @param {{ cwd?: string, app?: object, warn?: (message: string) => void }} [options]
 * @returns {{ config: ReturnType<typeof normalizeConfig>, tagsConfig: object }}
 *     `tagsConfig` is the file as the site wrote it (`{}` without one), for
 *     `app.tagsConfig`
 */
export function loadConfig({ cwd = process.cwd(), app, warn } = {}) {
    const file = loadPluginConfig(CONFIG_NAME, { cwd, app })

    return { config: normalizeConfig(file, { warn }), tagsConfig: isPlainObject(file) ? file : {} }
}
