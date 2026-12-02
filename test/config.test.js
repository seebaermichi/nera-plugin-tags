import { beforeEach, describe, expect, it } from 'vitest'
import { createLogger } from '@nera-static/plugin-utils/log'
import { captureConsole, tempDir, writeFiles } from '@nera-static/test-utils'
import { defaults, isImageKey, loadConfig, normalizeConfig } from '../src/config.js'

// The plugin's own logger, so the warnings read exactly as a build prints them.
const { warn } = createLogger('plugin-tags')
const normalize = (raw) => normalizeConfig(raw, { warn })

const PREFIX = '⚠️ plugin-tags: config/tags.yaml: '

let warnings

beforeEach(() => {
    warnings = captureConsole('warn')
})

describe('normalizeConfig', () => {
    it('returns the defaults for an empty or missing config', () => {
        expect(normalize({})).toEqual(defaults())
        expect(normalize(null)).toEqual(defaults())
        expect(normalize(undefined)).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('defaults to the key tags, a comma, /tags, the default layout and one namespace', () => {
        expect(defaults()).toEqual({
            meta_property_name: 'tags',
            tag_separator: ',',
            tag_overview_path: '/tags',
            tag_overview_layout: 'pages/default.pug',
            tag_overview_meta: {},
            group_by_lang: false,
            prefix_default_lang: false,
        })
    })

    it('takes every key', () => {
        const config = {
            meta_property_name: 'topics',
            tag_separator: ';',
            tag_overview_path: '/topics',
            tag_overview_layout: 'pages/topic.pug',
            tag_overview_meta: { description: 'Browse', layout: 'pages/other.pug' },
            group_by_lang: true,
            prefix_default_lang: true,
        }

        expect(normalize(config)).toEqual(config)
        expect(warnings()).toEqual([])
    })

    it('treats a key that is present but empty like an absent one', () => {
        expect(normalize({
            meta_property_name: null,
            tag_separator: null,
            tag_overview_path: null,
            tag_overview_layout: null,
            tag_overview_meta: null,
            group_by_lang: null,
            prefix_default_lang: null,
        })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('gives every call its own copy of the defaults', () => {
        normalize({}).tag_overview_meta.description = 'changed'

        expect(defaults().tag_overview_meta).toEqual({})
        expect(normalize({}).tag_overview_meta).toEqual({})
    })

    it.each([
        ['themen', '/themen'],
        ['/themen/', '/themen'],
        ['//themen//', '/themen'],
        ['  /tutorials/tags  ', '/tutorials/tags'],
    ])('gives tag_overview_path %o one leading slash and no trailing one', (written, folder) => {
        expect(normalize({ tag_overview_path: written }).tag_overview_path).toBe(folder)
        expect(warnings()).toEqual([])
    })

    it.each([
        ['"/"', '/'],
        ['"  "', '  '],
        ['5', 5],
        ['["/tags"]', ['/tags']],
    ])('keeps /tags for a tag_overview_path that names no folder (%s), with a warning', (shown, written) => {
        expect(normalize({ tag_overview_path: written }).tag_overview_path).toBe('/tags')
        expect(warnings()).toEqual([`${PREFIX}invalid tag_overview_path ${shown}, using "/tags"`])
    })

    it('trims meta_property_name and tag_overview_layout', () => {
        expect(normalize({ meta_property_name: ' topics ', tag_overview_layout: ' pages/tag.pug ' })).toMatchObject({
            meta_property_name: 'topics',
            tag_overview_layout: 'pages/tag.pug',
        })
        expect(warnings()).toEqual([])
    })

    // Same result as 3.4.1, which took the default for `""` without a word.
    // A blank value was used as it stood there.
    it.each([
        ['""', ''],
        ['"  "', '  '],
    ])('keeps the default of a meta_property_name or tag_overview_layout without text (%s), with a warning', (shown, written) => {
        expect(normalize({ meta_property_name: written, tag_overview_layout: written })).toEqual(defaults())
        expect(warnings()).toEqual([
            `${PREFIX}invalid meta_property_name ${shown}, using "tags"`,
            `${PREFIX}invalid tag_overview_layout ${shown}, using "pages/default.pug"`,
        ])
    })

    // A separator may be blanks, or have blanks around it.
    it.each([[' '], [' | '], [';']])('keeps the tag_separator %o as written', (separator) => {
        expect(normalize({ tag_separator: separator }).tag_separator).toBe(separator)
        expect(warnings()).toEqual([])
    })

    it('keeps the default of a key whose value has the wrong type, with one warning each', () => {
        expect(normalize({
            meta_property_name: 5,
            tag_separator: '',
            tag_overview_layout: ['pages/tag.pug'],
            tag_overview_meta: 'description',
            group_by_lang: 'true',
            prefix_default_lang: 1,
        })).toEqual(defaults())
        expect(warnings()).toEqual([
            `${PREFIX}invalid meta_property_name 5, using "tags"`,
            `${PREFIX}invalid tag_separator "", using ","`,
            `${PREFIX}invalid tag_overview_layout ["pages/tag.pug"], using "pages/default.pug"`,
            `${PREFIX}invalid tag_overview_meta "description", using {}`,
            `${PREFIX}invalid group_by_lang "true", using false`,
            `${PREFIX}invalid prefix_default_lang 1, using false`,
        ])
    })

    it('knows the image keys of the tag pages and leaves them to the template', () => {
        expect(normalize({
            tag_overview_default_image: '/img/default.jpg',
            'tag_overview_web-development_image': '/img/web.jpg',
            'tag_overview_de_web-development_image': '/img/web-de.jpg',
            tag_overview_de_default_image: '/img/default-de.jpg',
        })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('warns about a key it does not know, also one named like a property of every object', () => {
        expect(normalize({ tag_overview: '/tags', tag_overview__image: 'x', constructor: 1, group_by_language: true })).toEqual(
            defaults(),
        )
        expect(warnings()).toEqual([
            `${PREFIX}ignoring unknown key "tag_overview"`,
            `${PREFIX}ignoring unknown key "tag_overview__image"`,
            `${PREFIX}ignoring unknown key "constructor"`,
            `${PREFIX}ignoring unknown key "group_by_language"`,
        ])
    })

    it.each([
        ['a list', ['tags']],
        ['text', 'tags'],
    ])('uses the defaults for a file that holds %s, with a warning', (label, raw) => {
        expect(normalize(raw)).toEqual(defaults())
        expect(warnings()).toEqual([`${PREFIX}expected a mapping at the top level, using defaults`])
    })
})

describe('isImageKey', () => {
    it.each([
        'tag_overview_default_image',
        'tag_overview_css_image',
        'tag_overview_web-development_image',
        'tag_overview_de_web-development_image',
        'tag_overview_web development_image',
    ])('knows %o', (key) => {
        expect(isImageKey(key)).toBe(true)
    })

    it.each(['tag_overview__image', 'tag_overview_image', 'tag_overview_path', 'my_tag_overview_css_image', 'tag_overview_css_images'])(
        'does not know %o',
        (key) => {
            expect(isImageKey(key)).toBe(false)
        },
    )
})

describe('loadConfig', () => {
    it('reads config/tags.yaml below cwd and hands the file on as tagsConfig', () => {
        const cwd = writeFiles(tempDir(), {
            'config/tags.yaml': 'tag_overview_path: themen\ntag_overview_default_image: /img/d.jpg\n',
        })

        expect(loadConfig({ cwd, warn })).toEqual({
            config: { ...defaults(), tag_overview_path: '/themen' },
            tagsConfig: { tag_overview_path: 'themen', tag_overview_default_image: '/img/d.jpg' },
        })
        expect(warnings()).toEqual([])
    })

    it.each([
        ['no file', {}],
        ['an empty file', { 'config/tags.yaml': '' }],
        ['a file of comments', { 'config/tags.yaml': '# nothing set\n' }],
    ])('returns the defaults and an empty tagsConfig for %s', (label, files) => {
        expect(loadConfig({ cwd: writeFiles(tempDir(), files), warn })).toEqual({ config: defaults(), tagsConfig: {} })
        expect(warnings()).toEqual([])
    })

    it('reads the file from app.folders.config', () => {
        const cwd = writeFiles(tempDir(), {
            'settings/tags.yaml': 'meta_property_name: topics\n',
            'config/tags.yaml': 'meta_property_name: labels\n',
        })

        expect(loadConfig({ cwd, app: { folders: { config: 'settings' } }, warn }).config.meta_property_name).toBe('topics')
    })

    it('hands on an empty tagsConfig for a file that is no mapping', () => {
        const cwd = writeFiles(tempDir(), { 'config/tags.yaml': '- tags\n' })

        expect(loadConfig({ cwd, warn })).toEqual({ config: defaults(), tagsConfig: {} })
        expect(warnings()).toEqual([`${PREFIX}expected a mapping at the top level, using defaults`])
    })

    it('throws on YAML that does not parse', () => {
        const cwd = writeFiles(tempDir(), { 'config/tags.yaml': 'tag_overview_meta: [unclosed\n' })

        expect(() => loadConfig({ cwd, warn })).toThrow()
    })
})
