import { describe, expect, it } from 'vitest'
import { readTags, slugifyTag, tagCloud, tagLinks } from '../src/tags.js'

/** `readTags` with a comma, plus the warnings it gave. */
function read(value, separator = ',') {
    const warnings = []
    const tags = readTags(value, separator, { warn: (message) => warnings.push(message), where: '/post.html' })

    return { tags, warnings }
}

const tag = (name, slug = name) => ({ name, slug })

describe('slugifyTag', () => {
    it.each([
        ['javascript', 'javascript'],
        ['JavaScript', 'javascript'],
        ['CSS', 'css'],
        ['web development', 'web-development'],
        ['  spaced  out  ', 'spaced-out'],
        ['vue.js', 'vue-js'],
        ['C++', 'c'],
        ['Übergrößen', 'ubergrossen'],
        ['Café', 'cafe'],
        ['---', ''],
        ['日本語', ''],
    ])('slugifies %o to %o', (input, expected) => {
        expect(slugifyTag(input)).toBe(expected)
    })
})

describe('readTags', () => {
    it('reads separated text and a list alike, in the order written', () => {
        const expected = [tag('css'), tag('JavaScript', 'javascript'), tag('web development', 'web-development')]

        expect(read('css, JavaScript, web development')).toEqual({ tags: expected, warnings: [] })
        expect(read(['css', 'JavaScript', 'web development'])).toEqual({ tags: expected, warnings: [] })
    })

    it('splits each entry of a list too', () => {
        expect(read(['css, js', 'html']).tags).toEqual([tag('css'), tag('js'), tag('html')])
    })

    it('trims every tag and leaves out empty ones', () => {
        expect(read('  css  ,, javascript ,  ')).toEqual({ tags: [tag('css'), tag('javascript')], warnings: [] })
    })

    it('splits by the separator it is given, which may be blanks or longer than one character', () => {
        expect(read('css; web development', ';').tags).toEqual([tag('css'), tag('web development', 'web-development')])
        expect(read('css js', ' ').tags).toEqual([tag('css'), tag('js')])
        expect(read('css | js', ' | ').tags).toEqual([tag('css'), tag('js')])
        expect(read('css, js', ';').tags).toEqual([tag('css, js', 'css-js')])
    })

    it('keeps a tag the page carries twice, in each spelling', () => {
        expect(read('css, CSS, css').tags).toEqual([tag('css'), tag('CSS', 'css'), tag('css')])
    })

    it.each([
        ['undefined', undefined],
        ['null', null],
        ['empty text', ''],
        ['blank text', '   '],
        ['an empty list', []],
        ['a list of nothing', [null, undefined, '']],
    ])('reads no tag from %s, without a warning', (label, value) => {
        expect(read(value)).toEqual({ tags: [], warnings: [] })
    })

    it('reads a number and a boolean as written', () => {
        expect(read(2024).tags).toEqual([tag('2024')])
        expect(read([2024, 1.5, true]).tags).toEqual([tag('2024'), tag('1.5', '1-5'), tag('true')])
    })

    // An unquoted `tags: 2026-10-01` reaches the plugin as a Date. Its text
    // form names the build machine's time zone; its day does not.
    it('reads a date as its day', () => {
        expect(read(new Date('2026-10-01T00:00:00Z')).tags).toEqual([tag('2026-10-01')])
        expect(read([new Date('2026-10-01T09:30:00Z')]).tags).toEqual([tag('2026-10-01T09:30:00Z', '2026-10-01t09-30-00z')])
    })

    it('leaves out an entry that is a mapping, a nested list or no date, with a warning', () => {
        expect(read(['css', { name: 'js' }, ['html'], new Date('nope')])).toEqual({
            tags: [tag('css')],
            warnings: [
                '/post.html: ignoring a tag that is not text, a number or a date',
                '/post.html: ignoring a tag that is not text, a number or a date',
                '/post.html: ignoring a tag that is not text, a number or a date',
            ],
        })
        expect(read({ name: 'js' }).tags).toEqual([])
    })

    it('leaves out a tag without a letter or digit, with a warning', () => {
        expect(read('日本語, css, ---')).toEqual({
            tags: [tag('css')],
            warnings: [
                '/post.html: ignoring the tag "日本語", it has no letter or digit for its URL',
                '/post.html: ignoring the tag "---", it has no letter or digit for its URL',
            ],
        })
    })

    it('reads silently and names "a page" when it is given no options', () => {
        expect(readTags('日本語, css', ',')).toEqual([tag('css')])
    })
})

describe('tagLinks', () => {
    it('links every tag to its page, in the order and the spelling written', () => {
        expect(tagLinks([tag('CSS', 'css'), tag('web development', 'web-development'), tag('css')], '/de/tags')).toEqual([
            { name: 'CSS', slug: 'css', href: '/de/tags/css.html' },
            { name: 'web development', slug: 'web-development', href: '/de/tags/web-development.html' },
            { name: 'css', slug: 'css', href: '/de/tags/css.html' },
        ])
    })

    it('gives a page without tags an empty list', () => {
        expect(tagLinks([], '/tags')).toEqual([])
    })
})

describe('tagCloud', () => {
    const cloudOf = (...pages) => tagCloud(pages.map((value) => readTags(value, ',')), '/tags')

    it('lists every tag once, with its slug and the address of its page', () => {
        expect(cloudOf('javascript, react', 'javascript, web development', undefined)).toEqual([
            { name: 'javascript', slug: 'javascript', href: '/tags/javascript.html' },
            { name: 'react', slug: 'react', href: '/tags/react.html' },
            { name: 'web development', slug: 'web-development', href: '/tags/web-development.html' },
        ])
    })

    it('builds the addresses below the folder it is given', () => {
        expect(cloudOf('css').map(({ href }) => href)).toEqual(['/tags/css.html'])
        expect(tagCloud([readTags('css', ',')], '/de/tutorials/tags')[0].href).toBe('/de/tutorials/tags/css.html')
    })

    // By slug, so neither capitals nor umlauts move a tag to the front or
    // the end, and the order is the same on every machine.
    it('orders the tags by their slug, whatever their case and diacritics', () => {
        const cloud = cloudOf('zebra, Äpfel, CSS', 'apples, a11y, Über uns, 3D, JavaScript, html')

        expect(cloud.map(({ name }) => name)).toEqual([
            '3D', 'a11y', 'Äpfel', 'apples', 'CSS', 'html', 'JavaScript', 'Über uns', 'zebra',
        ])
    })

    it('orders a tag before the tags that continue its slug', () => {
        expect(cloudOf('web development, webdev, web, web-dev').map(({ slug }) => slug)).toEqual([
            'web', 'web-dev', 'web-development', 'webdev',
        ])
    })

    it('folds the spellings of one slug into one entry, named by the first by character code', () => {
        expect(cloudOf('css', 'CSS', 'Css')).toEqual([{ name: 'CSS', slug: 'css', href: '/tags/css.html' }])
        expect(cloudOf('C++', 'C#', 'c')).toEqual([{ name: 'C#', slug: 'c', href: '/tags/c.html' }])
    })

    it('names a tag the same whatever order the pages come in', () => {
        const pages = ['css, node.js', 'CSS, Node.js', 'Css, node js']

        expect(cloudOf(...pages)).toEqual(cloudOf(...[...pages].reverse()))
        expect(cloudOf(...pages).map(({ name }) => name)).toEqual(['CSS', 'Node.js'])
    })

    it('returns an empty cloud for pages without tags', () => {
        expect(tagCloud([[], []], '/tags')).toEqual([])
        expect(tagCloud([], '/tags')).toEqual([])
    })
})
