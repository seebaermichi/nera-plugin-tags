# @nera-static/plugin-tags

[![Test](https://github.com/seebaermichi/nera-plugin-tags/actions/workflows/test.yml/badge.svg)](https://github.com/seebaermichi/nera-plugin-tags/actions/workflows/test.yml)
[![npm version](https://img.shields.io/npm/v/@nera-static/plugin-tags)](https://www.npmjs.com/package/@nera-static/plugin-tags)

A plugin for the [Nera](https://github.com/seebaermichi/nera) static site generator that builds a tag cloud, tag links for every page and one overview page per tag from the tags in your pages' frontmatter. On a multilingual site it can keep the tags of each language apart. It ships Pug templates for all three.

📖 **Documentation:** [nera.js.org](https://nera.js.org)

## ✨ Features

-   Tags in the frontmatter, as separated text (`tags: css, javascript`) or as a YAML list
-   A tag cloud for the whole site: `app.tagCloud`
-   The tags of each page as links: `meta.tagLinks`
-   One generated page per tag that lists the pages carrying it, newest first
-   `CSS` and `css` are one tag with one page: URLs are built from a slug that ignores case, diacritics and punctuation
-   Optional: tags, tag pages and clouds per language on a multilingual site
-   The same output on every machine: it depends neither on the build machine's time zone or language nor on the order files are read from disk
-   Ready-made Pug templates with BEM class names
-   A config value, a tag or a date that cannot be read prints a warning; the build goes on
-   Static output, no script in the browser

## 🚀 Installation

```bash
nera add tags
```

`nera add` installs the package, copies `config/tags.yaml` into your site when it has none, and publishes the templates (see [Template Publishing](#️-template-publishing)). By hand:

```bash
npm install @nera-static/plugin-tags
npx nera-tags
```

Nera detects the plugin and applies it during `nera build`. It works without a `config/tags.yaml`: every key has a default.

## 🧩 Usage

Give your pages tags in the frontmatter, as text with commas:

```yaml
---
layout: pages/default.pug
title: Getting Started with JavaScript
description: Learn the basics of JavaScript programming
date: 2026-01-02
tags: javascript, web development
---
```

or as a list, which needs no separator:

```yaml
---
layout: pages/default.pug
title: CSS Grid Layout Guide
description: Master CSS Grid for modern web layouts
date: 2026-02-03
tags:
    - css
    - web development
---
```

Include the published partials where the tag cloud and a page's own tags should appear, for example in your layout:

```pug
include /vendor/plugin-tags/partials/tag-links
include /vendor/plugin-tags/partials/tag-cloud
```

The plugin adds one page per tag, at `/tags/<slug>.html`. Such a page has no content of its own; it is rendered with the layout `tag_overview_layout` names (`pages/default.pug` unless you set it), and that layout shows the tagged pages by including the third template:

```pug
//- views/pages/tag.pug, with `tag_overview_layout: pages/tag.pug`
extends ../layouts/layout

block content
    include /vendor/plugin-tags/pages/tag-overview
```

The link text of the tag page is the translation key `Read more`. Add it under `translations.<lang>` in `config/app.yaml` (`Read more: Weiterlesen`) to translate it.

You can also write your own markup from the data, see [Generated Output](#-generated-output):

```pug
if app.tagCloud.length > 0
    nav.topics
        each tag in app.tagCloud
            a(href=tag.href) #{ tag.name }
```

## ⚙️ Configuration

`config/tags.yaml` in your site. The file and every key are optional.

| Key | Default | Meaning |
|---|---|---|
| `meta_property_name` | `tags` | The frontmatter key that holds a page's tags. |
| `tag_separator` | `,` | What separates the tags of a text value. Used as written, so `' \| '` works too. A YAML list needs none. |
| `tag_overview_path` | `/tags` | The folder of the tag pages. Written with or without slashes around it. |
| `tag_overview_layout` | `pages/default.pug` | The layout of the tag pages. |
| `tag_overview_meta` | none | A mapping merged into the meta of every tag page, such as a `description`. A `layout` in it wins over `tag_overview_layout`. |
| `group_by_lang` | `false` | `true` collects tags per page language, see [Per-language tags](#per-language-tags). |
| `prefix_default_lang` | `false` | Only with `group_by_lang`: `true` puts the tag pages of the site's own language below `/<lang>/` too. |
| `tag_overview_default_image`, `tag_overview_<slug>_image`, … | none | The image at the top of a tag page, see [Tag images](#tag-images). |

The file the package ships, which `nera add tags` copies into your site. Its active keys are the defaults, so it changes nothing until you edit it:

```yaml
# Default configuration for @nera-static/plugin-tags.
#
# This file is documentation and a starting point. The plugin reads
# config/tags.yaml from YOUR project root, not from this package: copy this
# file there and edit it. Every key is optional. The active keys below are
# the built-in defaults, so the file changes nothing until you edit it; the
# commented-out keys are examples, not defaults.

# The frontmatter key that holds a page's tags.
meta_property_name: tags

# What separates the tags of a text value (`tags: css, javascript`).
tag_separator: ','

# The folder of the tag pages: /tags/<slug>.html.
tag_overview_path: /tags

# The layout of the tag pages.
tag_overview_layout: pages/default.pug

# Multilingual sites: collect tags per page language (`lang` in the
# frontmatter) instead of in one namespace for the whole site.
group_by_lang: false

# Only read when group_by_lang is true. A page's language becomes a URL
# segment in front of the whole tag_overview_path, so `de` and
# `/tutorials/tags` give /de/tutorials/tags/<slug>.html, next to the site's
# own German pages. The site's language (`lang` in config/app.yaml) stays
# without a segment unless this is true.
prefix_default_lang: false

# Example. Merged into the meta of every tag page (default: nothing).
# A `layout` here wins over tag_overview_layout above.
# tag_overview_meta:
#     keywords: some, tag, related, keys
#     description: This is an overview page

# Examples. Shown as an image at the top of a tag page (default: no image).
# A tag's own key is looked up by the tag's slug, so the tag
# `web development` is configured as tag_overview_web-development_image.
# tag_overview_default_image: /img/banner/banner.jpg
# tag_overview_web-development_image: /img/banner/website-banner.jpg

# A key with a language wins over the plain one on that language's pages.
# tag_overview_de_web-development_image: /img/banner/webseite-banner.jpg
# tag_overview_de_default_image: /img/banner/banner-de.jpg
```

The plugin reads the file from your site's config folder, never from the package.

## Tags in the frontmatter

A tag is trimmed, and empty ones are left out, so `tags: css, , javascript ,` holds two tags. Each entry of a list may itself hold several tags, separated by `tag_separator`. A number is a tag as written (`tags: 2024`), and so is a date written without quotes, as its day (`2026-10-01`).

Every tag gets a slug for its URL: diacritics are stripped, case is folded, `ß` becomes `ss`, and every run of characters that are neither letters nor digits becomes one hyphen.

| Tag | Slug | URL |
|---|---|---|
| `JavaScript` | `javascript` | `/tags/javascript.html` |
| `web development` | `web-development` | `/tags/web-development.html` |
| `vue.js` | `vue-js` | `/tags/vue-js.html` |
| `Übergrößen` | `ubergrossen` | `/tags/ubergrossen.html` |

**Tags that share a slug are one tag** with one page: `CSS`, `css` and `Css`, but also `C++` and `C#`. Each page's own tag links keep the spelling of that page. The tag cloud and the tag page have one name for the tag: the spelling that comes first by character code, which puts capitals before small letters (`CSS` before `Css` before `css`). It does not depend on which page is read first. To choose the name yourself, write the tag the same way on every page.

A tag without any letter or digit (`+++`, or a tag in a script the slug cannot fold to Latin letters, such as `日本語`) has no slug and so no page; it is left out with a warning. So is an entry that is a mapping or a nested list.

The package exports the slug rule as `slugifyTag`, for a local plugin or script that builds a tag URL itself:

```js
import { slugifyTag } from '@nera-static/plugin-tags'

slugifyTag('Web Development') // 'web-development'
```

## Order and dates

**The tag cloud** is ordered by the tags' slugs, so neither capitals nor umlauts move a tag to the front or the end: `a11y`, `Äpfel`, `CSS`, `html`, `Über uns`, `zebra`. Punctuation counts as the hyphen the slug holds for it: `.NET` stands at `net`, and `web-dev` before `web development`.

**The pages of a tag** are listed newest first. A page's date is the first of the frontmatter keys `date`, `datePublished` and `published` that holds a date, else `createdAt`, which Nera fills from the frontmatter or from the file's creation time. These are the keys the feed, sitemap and structured-data plugins read.

-   A date is `YYYY-MM-DD`, optionally with a time (`2026-10-01 09:30`, `2026-10-01T09:30:00+02:00`), or a date Nera has parsed from unquoted YAML. A time without an offset is UTC, on every machine.
-   Pages without a date the plugin can read come last.
-   Pages of the same moment are ordered by their `href`.

The shipped tag page prints each page's `createdAt` as its date, which Nera sets from `date` unless the frontmatter has a `createdAt` of its own.

## Tag images

The `tag_overview_*_image` keys are the one part of the config the plugin's hooks do not use. The whole file is passed to the templates as `app.tagsConfig`, and the shipped `pages/tag-overview.pug` picks the image from it. A template of your own shows no image until it reads `app.tagsConfig` too.

The keys are tried in this order, and the first one that is set wins:

1.  `tag_overview_<lang>_<slug>_image`
2.  `tag_overview_<slug>_image`
3.  `tag_overview_<tag>_image`, with the tag as written: only for configs older than 3.0.0, which had no slugs
4.  `tag_overview_<lang>_default_image`
5.  `tag_overview_default_image`

`<slug>` is the tag's slug, so the tag `web development` is configured as `tag_overview_web-development_image`. `<lang>` is the language of the tag page, which only differs between tag pages with [per-language tags](#per-language-tags).

## Per-language tags

By default the whole site shares one set of tags. On a multilingual site that mixes the languages: `/tags/links.html` lists English, German and Spanish pages together, and the cloud holds the tags of all three.

```yaml
group_by_lang: true
```

gives every language its own tags, tag pages and cloud. A page's language is `lang` in its frontmatter; a page without one belongs to the site's language (`lang` in `config/app.yaml`, `en` when that is not set either).

The language becomes a URL segment in front of the **whole** `tag_overview_path`, so the tag pages sit in the same tree as that language's own pages. The site's language gets no segment unless `prefix_default_lang` is set:

| Config | `en` (the site's language) | `de` |
|---|---|---|
| `tag_overview_path: /tags` | `/tags/links.html` | `/de/tags/links.html` |
| `tag_overview_path: /tutorials/tags` | `/tutorials/tags/links.html` | `/de/tutorials/tags/links.html` |
| `prefix_default_lang: true` | `/en/tags/links.html` | `/de/tags/links.html` |

Use `prefix_default_lang` when every language of your site lives in its own folder, and leave it off when one language is served from the root.

What the templates get:

-   `meta.tagLinks` of a page links to the tag pages of that page's language.
-   `meta.tagCloud` is the cloud of the page's language. It exists **only** with `group_by_lang`; the shipped `tag-cloud` partial falls back to `app.tagCloud`, so it renders the right cloud either way.
-   `app.tagCloudByLang` is `{ de: […], en: […], es: […] }`. The languages are ordered by character code, the same on every machine; that puts capitals before small letters (`DE`, `de`, `de-AT`, `de-at`), so write a language the same way on every page. The tag pages are added in that order, language by language.
-   `app.tagCloud` is the cloud of the site's language, so a template that knows nothing of languages still renders a coherent one.
-   A generated tag page has the `lang` it was generated for, and its `taggedPages` are the pages of that language.

## Plugin ordering

This plugin adds pages, and a plugin only sees the pages that exist when it runs. Plugins run alphabetically unless `config/plugin-order.yaml` says otherwise, so a plugin whose name sorts before `plugin-tags` (`plugin-canonical-links`, `plugin-navigation`) never sees the tag pages: a layout that reads `meta.canonicalLink.href` works on your own pages and fails on a tag page.

If your layout needs what such a plugin adds, let this plugin run first:

```yaml
start:
    - plugin-tags
```

The trade-off: `meta.taggedPages` then holds each page as it was **before** the later plugins added their data. Order for whichever of the two your templates read.

## 🛠️ Template Publishing

```bash
npx nera-tags
```

copies the templates into your site. On a site scaffolded with `nera new`, whose presentation lives in `theme/views/`:

```text
theme/views/vendor/plugin-tags/
├── pages/
│   └── tag-overview.pug
└── partials/
    ├── tag-cloud.pug
    └── tag-links.pug
```

On a site that renders from a root `views/` folder they land in `views/vendor/plugin-tags/`; the command picks the right place.

| Template | Renders | Include it |
|---|---|---|
| `partials/tag-cloud.pug` | the cloud of the site, or of the page's language | anywhere |
| `partials/tag-links.pug` | the tags of the current page | in a layout or page |
| `pages/tag-overview.pug` | a tag page: the tag, its image, the tagged pages | in the layout of the tag pages |

An existing `vendor/plugin-tags/` folder is **left alone**, so your edits are never overwritten. To get the templates of a newer version, run the command with `--force`; it replaces your copies, so re-apply your edits afterwards:

```bash
npx nera-tags --force
```

## 🎨 Styling

The templates use BEM class names and ship no CSS:

| Class | Element |
|---|---|
| `.tag-cloud` | the cloud, a `<section>` |
| `.tag-cloud__item` | one tag of the cloud, a link |
| `.tag-links` | the tags of a page, a `<section>` |
| `.tag-links__item` | one tag of the page, a link |
| `.tag-overview` | the tag page, a `<section>` |
| `.tag-overview__header` | its header |
| `.tag-overview__title` | the tag, an `<h1>` |
| `.tag-overview__image` | the tag's image, when one is configured |
| `.tag-overview__content` | the list of tagged pages |
| `.tag-overview__item` | one tagged page, an `<article>` |
| `.tag-overview__item-title` | its title, an `<h2>` |
| `.tag-overview__item-date` | its date, a `<time>` |
| `.tag-overview__item-description` | its description |
| `.tag-overview__item-link` | the link to it |

**The markup and these class names are a public contract.** You style them from your own CSS, so changing one is a breaking change and ships as a major version.

## 📊 Generated Output

### `app`

```js
app.tagCloud = [
    { name: 'css', slug: 'css', href: '/tags/css.html' },
    { name: 'javascript', slug: 'javascript', href: '/tags/javascript.html' },
    { name: 'web development', slug: 'web-development', href: '/tags/web-development.html' },
]

// The cloud of each language. Without group_by_lang: the one cloud, under the site's language.
app.tagCloudByLang = { en: [/* the same entries */] }

// config/tags.yaml as you wrote it, `{}` without the file. The shipped tag page reads its images from it.
app.tagsConfig = { tag_overview_default_image: '/img/banner.jpg' }
```

### Every page

```js
// The page's tags, in the order and the spelling of its frontmatter; [] without tags.
meta.tagLinks = [
    { name: 'css', slug: 'css', href: '/tags/css.html' },
    { name: 'web development', slug: 'web-development', href: '/tags/web-development.html' },
]

// Only with group_by_lang: the cloud of the page's language.
meta.tagCloud = [/* as app.tagCloud */]
```

### The tag pages

One page per tag is added after your own pages, in the order of the cloud (language by language with `group_by_lang`). Its `content` is empty; its `meta`:

| Key | Value |
|---|---|
| `tag` | the tag's name, such as `web development` |
| `tagSlug` | its slug, `web-development` |
| `title` | the same as `tag`, so a layout's `h1` works unchanged |
| `taggedPages` | the pages that carry the tag, newest first (see [Order and dates](#order-and-dates)). Each is the page as the plugin received it, `{ content, meta }`, so `content`, the page's rendered HTML, is there for an excerpt. |
| `lang` | the language the page was generated for, **only** with `group_by_lang` |
| `layout` | `tag_overview_meta.layout`, else `tag_overview_layout` |
| `href`, `fullPath`, `htmlPathName`, `dirname`, `filename`, `pagePathName` | the path keys Nera has for every page, here from the tag's URL |
| `createdAt` | the moment of the build |
| `tagLinks` | `[]`, so a layout that includes the `tag-links` partial renders nothing there |
| everything in `tag_overview_meta` | as written |

A page without a `layout` is rendered by nobody, but it is a page with tags like any other: it is counted in the cloud and listed on the tag pages, where the shipped template then links to a file Nera does not write.

### Markup

What the shipped templates render for the two pages of [Usage](#-usage):

```html
<!-- partials/tag-cloud.pug -->
<section class="tag-cloud"><a class="tag-cloud__item" href="/tags/css.html">css</a><a class="tag-cloud__item" href="/tags/javascript.html">javascript</a><a class="tag-cloud__item" href="/tags/web-development.html">web development</a></section>

<!-- partials/tag-links.pug, on the CSS page -->
<section class="tag-links"><a class="tag-links__item" href="/tags/css.html">css</a><a class="tag-links__item" href="/tags/web-development.html">web development</a></section>
```

```html
<!-- pages/tag-overview.pug, at /tags/web-development.html -->
<section class="tag-overview">
    <header class="tag-overview__header">
        <h1 class="tag-overview__title">web development</h1>
    </header>
    <section class="tag-overview__content">
        <article class="tag-overview__item">
            <h2 class="tag-overview__item-title">CSS Grid Layout Guide</h2>
            <time class="tag-overview__item-date" datetime="2026-02-03">February 3, 2026</time>
            <p class="tag-overview__item-description">Master CSS Grid for modern web layouts</p>
            <a class="tag-overview__item-link" href="/articles/css-grid.html">Read more</a>
        </article>
        <article class="tag-overview__item">
            <h2 class="tag-overview__item-title">Getting Started with JavaScript</h2>
            <time class="tag-overview__item-date" datetime="2026-01-02">January 2, 2026</time>
            <p class="tag-overview__item-description">Learn the basics of JavaScript programming</p>
            <a class="tag-overview__item-link" href="/articles/js-basics.html">Read more</a>
        </article>
    </section>
</section>
```

The output is one line; the second block is broken up here for reading. The date is the page's `createdAt` as a calendar date in the page language, with the ISO date in `datetime`. `.tag-overview__image` only appears when a [tag image](#tag-images) is configured, as `<img class="tag-overview__image" src="…" alt="">` after the `<h1>`. A partial without tags renders nothing at all.

## ⚠️ Warnings

Each problem prints one line and the build goes on:

```text
⚠️ plugin-tags: config/tags.yaml: invalid meta_property_name 5, using "tags"
⚠️ plugin-tags: config/tags.yaml: invalid tag_separator "", using ","
⚠️ plugin-tags: config/tags.yaml: invalid tag_overview_path "/", using "/tags"
⚠️ plugin-tags: config/tags.yaml: invalid tag_overview_layout 5, using "pages/default.pug"
⚠️ plugin-tags: config/tags.yaml: invalid tag_overview_meta "description", using {}
⚠️ plugin-tags: config/tags.yaml: invalid group_by_lang "yes", using false
⚠️ plugin-tags: config/tags.yaml: invalid prefix_default_lang 1, using false
⚠️ plugin-tags: config/tags.yaml: ignoring unknown key "group_by_language"
⚠️ plugin-tags: config/tags.yaml: expected a mapping at the top level, using defaults
⚠️ plugin-tags: /posts/grid.html: ignoring a tag that is not text, a number or a date
⚠️ plugin-tags: /posts/grid.html: ignoring the tag "+++", it has no letter or digit for its URL
⚠️ plugin-tags: /posts/grid.html: ignoring date "15.01.2025", expected a date like 2026-10-01 or 2026-10-01T09:30:00Z
```

`meta_property_name`, `tag_separator`, `tag_overview_path` and `tag_overview_layout` take text; an empty one (`tag_overview_layout: ""`) warns like a value of the wrong kind and gives the default, and so does one of blanks only, except for `tag_separator`, which may be a blank. `group_by_lang` and `prefix_default_lang` take `true` or `false` only; `yes` and `"true"` are text. A key the plugin does not know is still part of `app.tagsConfig`, where a template of your own can read it. The lines about a tag or a date name the page. Each is printed once per build; the date line only for a page that shares a tag with another page.

A `createdAt` the plugin cannot read prints nothing: the page is one without a date and comes last on its tag pages.

**`published` as a flag.** The plugin reads `published` as a date, like the feed, sitemap and structured-data plugins. A page with `published: true` or `published: false` and neither a `date` nor a `datePublished` therefore warns on every build, once it shares a tag with another page:

```text
⚠️ plugin-tags: /posts/grid.html: ignoring published true, expected a date like 2026-10-01 or 2026-10-01T09:30:00Z
```

Its place on the tag pages is not affected: it is listed with `createdAt`. The plugin has no switch for this warning. It does not appear for a page with a `date`, or when the flag has another name, such as `draft`.

A `config/tags.yaml` that is no valid YAML stops the build with the parser's message.

## 🧩 Compatibility

-   **Nera**: v4.1.0 or later (the engine is `@nera-static/core` since 4.9; before that it was the cloned generator). The plugin uses nothing above the 4.x line. The root-absolute `include /vendor/…` needs v4.3.0 or later, [Plugin ordering](#plugin-ordering) v4.2.0 or later; the `theme/` folder layout of the examples, what `nera new` scaffolds, needs v4.6.0 or later.
-   **Node.js**: 22.12.0 or later is what the package declares (`engines`) and is tested on, the same floor as `@nera-static/core` since 4.17.0. The code still runs on Node 20 (20.19 was run; the publish command needs 20.11 or later), so a site on an older core and Node 20 keeps building; `npm install` prints an `EBADENGINE` warning there. Node 20 is past its end of life and not tested any more, so do not count on it for later releases.
-   **`@nera-static/plugin-utils`**: `^1.10.0`, which brings the shared config reader, logger, languages, dates, sort order and `slugify`.
-   **Plugin API**: `getAppData()` writes `app.tagCloud`, `app.tagCloudByLang` and `app.tagsConfig`; `getMetaData()` adds `meta.tagLinks` (and `meta.tagCloud`) and the tag pages. Both are synchronous.
-   **Plugin order**: the plugin's name in `config/plugin-order.yaml` is `plugin-tags`, see [Plugin ordering](#plugin-ordering).

## 🧪 Development

```bash
npm install
npm test
npm run lint
```

`npm test` runs the suite once, `npm run test:watch` in watch mode. `npm run lint` runs [`nera-stan`](https://www.npmjs.com/package/@nera-static/stan), the Nera style check. The tests cover the config, the tags of a page, the cloud and its order, the language groups, the tag pages and the order of their lists for different orders of the input, the hooks, the templates (rendered with Pug), the publish command, the markup this README shows, and throwaway sites built with the real `@nera-static/core` in a temp directory.

## 🤝 Contributing

See the [Nera contributing guide](https://github.com/seebaermichi/nera/blob/main/CONTRIBUTING.md) and the [style guide](https://nera.js.org/docs/style-guide/). For this repo: bump the version and update `CHANGELOG.md` in the same commit as the change, and treat the config keys, `app.tagCloud`, `app.tagCloudByLang`, `app.tagsConfig`, `meta.tagLinks`, the meta of the tag pages, `slugifyTag`, the template markup and its BEM class names as public contract, so changing any of them is a major release. Releases publish from CI on a pushed `v*` tag.

## 📦 License

MIT, see [LICENSE](LICENSE).
