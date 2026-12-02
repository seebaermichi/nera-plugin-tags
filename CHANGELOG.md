# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.5.0] - 2026-12-02

The plugin moves onto the shared Nera helpers: one config reader, one logger, one way to read languages and dates, one sort order. Markup and class names of the three templates are unchanged, and a template published before keeps working as it is; so do the config keys and their defaults, the URLs of the tag pages, and the shape of `app.tagCloud`, `app.tagCloudByLang`, `app.tagsConfig`, `meta.tagLinks`, `meta.tagCloud` and the tag pages. No action is needed on a site where all of this holds: every tag is written in one spelling and consists of letters, digits and single spaces; the pages of a tag have dates written as `2026-10-01` or as a full timestamp with `Z` or an offset (or dates Nera parsed from unquoted YAML), and no two of them the same; the config is one the 3.4.1 README describes, with no key set to an empty or blank text; with `group_by_lang`, the page languages are written in small letters (`de`, `en`, `pt-br`) or no two of them differ only in capitals; and the build machine is set to English, German, French or Spanish. Such a site builds the same `public/` as with 3.4.1. These cases need a look, each described below:

-   a tag written in several spellings, such as `CSS` on one page and `css` on another (under Changed: the tag's name),
-   tags with punctuation, such as `.NET` or `web-dev` (under Changed: the order of the cloud),
-   with `group_by_lang`, page languages written with capitals, such as `DE` beside `de` or `de-CH` beside `de-at` (under Changed: the order of the cloud),
-   pages of one tag with the same date, without a date, with a time that names no offset, or with a `datePublished`, `published` or a `createdAt` beside `date` (under Changed: the order on a tag page),
-   pages with a `published` that is no date, such as the flag `published: true` (under Changed),
-   a config value of the wrong kind, an empty or blank one, or a key the plugin does not know (under Added and Changed),
-   a build whose config folder is not `config/` (under Added).

### Added

-   `config/tags.yaml` is read from the config folder as Nera passes it to the plugin (`app.folders.config`), `config/` by default. The plugin used to read `config/` only. In a build whose config folder is another one, a `tags.yaml` left in `config/` is no longer found, and the plugin runs with its defaults, without a warning, as for a site that has no such file. Move the file into the config folder the build uses.
-   The date that orders the pages of a tag is read from `date`, `datePublished` or `published`, the first of them that holds a date, before `createdAt`. These are the keys the feed, sitemap and structured-data plugins read. See Changed for what that moves.
-   Config checks. Each of these prints a warning that names `config/tags.yaml`, and the build goes on: a key the plugin does not know (`group_by_language:`, also a name every JavaScript object inherits such as `constructor:`); a file whose top level is no mapping; a value of the wrong kind (see Changed for what each one does now). 3.4.1 printed nothing for any of them. The image keys (`tag_overview_default_image`, `tag_overview_<slug>_image`, `tag_overview_<lang>_<slug>_image`, `tag_overview_<lang>_default_image`) are known, whatever tag or language they name. A key the plugin does not know is still passed on in `app.tagsConfig`, so a template of your own that reads its own key there keeps working; it now gets the warning `ignoring unknown key …` on every build.
-   A published date the plugin cannot read prints a warning that names the page, the key and the value, once per page and build, for a page that shares a tag with another page:

    ```text
    ⚠️ plugin-tags: /posts/grid.html: ignoring date "15.01.2025", expected a date like 2026-10-01 or 2026-10-01T09:30:00Z
    ```

-   The README has a section for every warning, for the order of the cloud and of the tag pages, and a table of every key of a generated tag page.

### Changed

-   **A tag written in several spellings is named by the spelling with the capitals.** `CSS`, `css` and `Css` are one tag with one page, and the cloud and the tag page show one name for it. That name is now the spelling that comes first by character code, which puts capitals before small letters and plain letters before umlauts: `CSS`. 3.4.1 took the first one in the order of the build machine's language, which on an English or German machine was the one with the small letters: `css`. What changes on such a site is the `name` of the tag in `app.tagCloud`, `app.tagCloudByLang` and `meta.tagCloud`, and `title` and `tag` of the tag page, so the text of the cloud entry and the tag page's heading. The URL (`/tags/css.html`), `tagSlug` and each page's own `meta.tagLinks` (which keep the page's spelling) do not change. An image configured by the old form `tag_overview_<tag>_image` with the tag as written, not its slug, follows the name: `tag_overview_css_image` is found by the slug as before, `tag_overview_CSS_image` is found now and was not before. To choose the name yourself, write the tag the same way on every page.
-   **The tag cloud is ordered by slug.** 3.4.1 ordered it by name in the build machine's language. For tags of letters, digits and single spaces the order is the same as on an English, German, French or Spanish machine (300,000 random pairs each, no difference): `a11y`, `Äpfel`, `CSS`, `html`, `Über uns`, `zebra`. What moves: a tag with punctuation now stands where its slug puts it, with a hyphen for the punctuation, so `.NET` stands at `net` (was first), and `web-dev` before `web development` (was after); and on a machine set to a language that sorts umlauts after `z` (Swedish, Danish), `Äpfel` moves from the end to `apfel`. The tag pages are added to the build in the order of the cloud, as before. With `group_by_lang` the languages, so the keys of `app.tagCloudByLang` and the tag pages language by language, are ordered by character code, which puts capitals before small letters: `DE`, `de`, `de-AT`, `de-CH`, `de-at`. 3.4.1 ordered them in the build machine's language, on an English or German machine `de`, `DE`, `de-at`, `de-AT`, `de-CH`. Languages written in small letters throughout (`de`, `en`, `es`) keep their order. Each cloud, each tag page and every URL is the same; what can change is the order in which a template of your own that loops over `app.tagCloudByLang` prints the languages, and the order of the tag pages in what a later plugin sees.
-   **The pages of a tag: one order on every machine.** 3.4.1 ordered them by `createdAt` alone, read with JavaScript's `Date`. Now:
    -   A time without an offset is UTC. A `createdAt` that reaches the plugin as text without an offset, such as `createdAt: "2026-10-01 09:30"` (or a `date` in that form, which Nera copies into `createdAt`), was read in the local time of the build machine. On a machine that runs in UTC nothing moves; elsewhere such a page can change places with a page whose date names an offset or is a plain day.
    -   Only one date form is read: `YYYY-MM-DD`, optionally with a time (`2026-10-01 09:30`, `2026-10-01T09:30:00+02:00`), or a date Nera has parsed from unquoted YAML. 3.4.1 took whatever `Date` takes: `January 15, 2025`, `2025/01/15`, a number of milliseconds, a day that does not exist (`"2025-02-30"` became March 2), an offset without a colon (`+0200`). A page with such a date now counts as one without a date.
    -   Pages without a date the plugin can read come last. 3.4.1 left such a page wherever the sort happened to put it; a page with `createdAt: null` counted as 1970 and so came last already.
    -   `date`, `datePublished` and `published` come before `createdAt`. Nera fills `createdAt` from `createdAt` in the frontmatter, else from `date`, else from the file's creation time, so a page with only a `date` keeps its place. A page whose frontmatter has both a `createdAt` and a `date` is now ordered by `date` (was `createdAt`); a page with `datePublished` or `published` and no `date` is ordered by that key (was the file's creation time). The shipped tag page still prints `createdAt` as the page's date.
    -   Pages of the same moment are ordered by `href`. 3.4.1 left them in the order in which Nera read the files. Where the files are read in alphabetical order, one thing still moves: a page whose file name is the name of a folder next to it, or that name continued with a hyphen, a dot or a space, now comes before the pages of that folder (`/posts/trip.html` and `/posts/trip-notes.html` before `/posts/trip/day-1.html`). This only concerns pages of one tag with the same date and time.
-   **A `published` that is no date warns.** `published` is one of the keys read as a date. A site that uses it as a flag (`published: true`, `published: false`) gets one warning on every build for each page with such a flag and neither a `date` nor a `datePublished`, once the page shares a tag with another page: `ignoring published true, expected a date like …`. The page's place does not change: it is listed with `createdAt`, as in 3.4.1. The warning goes away when the page has a `date` or when the flag gets another name; the plugin has no switch for it. The README's Warnings section says the same.
-   **Config values of the wrong kind are not used**, each with a warning that names the key:
    -   `meta_property_name` and `tag_overview_layout` must be text. A number (`meta_property_name: 5`) was used as it stood and now gives the default (`tags`, `pages/default.pug`); quote it (`"5"`) to keep it. Both are trimmed: a quoted value with spaces around it now means the value without them. An empty text (`""`) gave the default before and still does, now with the warning `invalid tag_overview_layout "", using "pages/default.pug"` on every build; remove the key or give it a value. A text of blanks only (`"  "`) was used as it stood (a key or a layout no site has) and now gives the default, with the same warning.
    -   `tag_separator` must be text and is used as written, blanks included. A number (`tag_separator: 1`) was used as it stood and now gives `,`; quote it. An empty text (`""`) gave `,` before and still does, now with the warning.
    -   `tag_overview_path` must be text that names a folder. A value that is no text, or names none (`/`, blanks), gave `/tags` before and still does, now with the warning.
    -   `tag_overview_meta` must be a mapping. A text or a list was spread into the meta of every tag page key by key (`0`, `1`, …) and is now left out.
    -   `group_by_lang` and `prefix_default_lang` must be `true` or `false`. Anything else (`yes`, `"true"`, `1`) counted as `false` before and still does, now with the warning.
-   `app.tagsConfig` is `{}` for a `config/tags.yaml` whose top level is a list or a text (was that list or text). For a mapping it is the file as written, as before.
-   **Warnings about tags are printed once per build and name the page.** 3.4.1 printed `⚠️ plugin-tags: ignoring a tag that is not a scalar value.` and `⚠️ plugin-tags: tag "+++" has no URL-safe characters and was skipped.` several times per build and without the page. They are now `⚠️ plugin-tags: /posts/grid.html: ignoring a tag that is not text, a number or a date` and `⚠️ plugin-tags: /posts/grid.html: ignoring the tag "+++", it has no letter or digit for its URL`.
-   A tag that is a date written without quotes (`tags: 2026-10-01`) is the tag `2026-10-01`. 3.4.1 made a tag of the date's text in the build machine's language and time zone (`Thu Oct 01 2026 02:00:00 GMT+0200 …`).
-   `meta_property_name` only counts when the page's frontmatter has that key. With a name every JavaScript object inherits (`meta_property_name: constructor`), 3.4.1 gave every page a tag made of source text.
-   `engines` declares Node.js 22.12.0 or later (was `>=20.0.0`), like every Nera package: `@nera-static/core`, which the plugin runs in, requires it since 4.17.0, and it is what the plugin is tested on (Node 22 and 24). The code itself still runs on Node 20 (the hooks and the publish command were run on 20.19.6; the publish command needs 20.11). `npm install` prints an `EBADENGINE` warning there, and refuses only with `engine-strict` set. Node 20 is past its end of life and no longer tested here, so a later release may stop running on it. `@nera-static/plugin-utils` is `^1.10.0` (was `^1.4.0`).
-   The shipped `config/tags.yaml` has the comment header and comments of every Nera plugin's config file. Its active keys and values are the same six defaults, and the same examples are commented out, now indented by four spaces.
-   `npx nera-tags` publishes every `.pug` file under the package's `views/` (the same three files, to the same place) instead of a list of names.
-   The package entry exports the two hooks and `slugifyTag`, as before; the logic lives in `src/`, which the package now ships. The hooks take their argument as `{ app, pagesData }` with defaults like every Nera plugin: called without pages they return an `app` with empty clouds and an empty list (3.4.1 threw), an entry of `pagesData` without a `meta` mapping is passed through with an empty `tagLinks` (3.4.1 threw), and other keys of an entry beside `content` and `meta` are kept (3.4.1 dropped them; Nera's own entries have none). Called with `null` they throw a `TypeError`, as before. Nera always passes the object.
-   The README follows the outline of every Nera plugin's README: "Author" and "Links" are gone (`package.json` has both), Usage comes before Configuration, and Installation shows `nera add tags`.

### Fixed

-   The names in the tag cloud, its order and the order of the pages on a tag page no longer depend on the build machine's language and time zone, nor on the order in which the files are read. The same site gives the same pages on a laptop and in CI.
-   Two pages of a tag without a readable date no longer make the order of the whole list unpredictable.

## [3.4.1] - 2026-11-19

### Fixed

-   The shipped `config/tags.yaml` no longer sets sample values as if they were defaults. `nera add tags` copies this file into a site, so every tag page of a fresh site pointed at banner images the site does not have and carried sample keywords and description. Its active keys are now exactly the built-in defaults (a site with the copied file builds the same tag pages as a site without one), and the examples are comments. The README's configuration section now separates the defaults from an example of the optional keys.
-   A site that got its `config/tags.yaml` from `nera add tags` before this release keeps the old values. Unless you set them on purpose, delete these three keys from it: `tag_overview_meta` (with its `keywords` and `description`), `tag_overview_default_image` and `tag_overview_web-development_image`.

## [3.4.0] - 2026-10-15

### Changed

-   `pages/tag-overview.pug` shows each page's date as a calendar date in the page language (`January 2, 2026`, `2. Januar 2026`) instead of a date and time (`1/2/2026, 12:00:00 AM`), and its `<time>` carries the ISO date in `datetime`. Class names are unchanged. A site with its own copy under `views/vendor/plugin-tags/` keeps the old output until it re-publishes the template (`npx nera-tags` after deleting the folder).

### Fixed

-   The date no longer depends on the build machine's time zone: it was read in local time, so a site built west of UTC (e.g. on a laptop in New York) showed a post dated 2026-09-21 as `9/20/2026, 8:00:00 PM`. It is now read in UTC, the zone core parses a frontmatter `date` in.

## [3.3.0] - 2026-10-13

### Added

-   **The tag overview's "Read more" is translatable.** `tag-overview.pug`
    renders the link text through `t('Read more')`, so a site translates it
    under `translations.<lang>` in `config/app.yaml`; without a translation
    it stays `Read more`. Markup and classes are unchanged. A site that
    published the template before picks this up with `npx nera-tags --force`,
    or by changing the text in its copy.

## [3.2.3] - 2026-10-08

Documentation only — no code or template changed, so nothing needs
re-publishing.

### Fixed

-   **`README.md` showed published templates landing in root
    `views/vendor/plugin-tags/`.** A site scaffolded with `nera new` keeps its
    presentation in `theme/views/`, and `npx nera-tags` (theme-aware since
    `@nera-static/plugin-utils` 1.5.0) publishes to
    `theme/views/vendor/plugin-tags/` there. The Template Publishing section
    now shows the themed path, with a one-line note for sites still on the
    root `views/` layout

## [3.2.2] - 2026-07-22

Documentation only — no code changed, and no template changed, so nothing needs
re-publishing. From this repo's README audit (`audit/readme/README-tags.md`):
14 findings, none of them a defect in the plugin's behaviour.

### Fixed

-   **`README.md` claimed Nera `v4.1.0+` while its own instructions required
    `v4.3.0`.** The Usage section documents the root-absolute
    `include /vendor/plugin-tags/…`, which needs the Pug `basedir` the
    generator began setting in 4.3.0, and the Plugin ordering section documents
    `config/plugin-order.yaml`, which arrived in 4.2.0. On v4.1.x–v4.2.x a
    reader copying the include got
    `the "basedir" option is required to use includes and extends with
    "absolute" paths` and a dead build. Compatibility now states **v4.3.0+**,
    names both features, and gives the relative include as the fallback. The
    plugin itself still needs nothing above the 4.x baseline
-   the `## [3.2.0]` heading in this file, which was overwritten rather than
    pushed down when 3.2.1 was written. Every per-language feature —
    `group_by_lang`, `prefix_default_lang`, `app.tagCloudByLang`,
    `meta.tagCloud`, the language-qualified image keys — was filed under a
    patch release, and the published `v3.2.0` had no entry at all. Restored,
    and 3.2.1's duplicated `### Changed` groups merged

### Added

-   **the meta generated tag pages actually carry.** `meta.tag` and
    `meta.tagSlug` were written since 3.0.0 and documented nowhere, which made
    the documented `tag_overview_<slug>_image` keys unusable from a layout of
    your own. Documented alongside `meta.title`, `meta.lang` and the generator
    path keys
-   **where the `tag_overview_*_image` keys are read.** They are the one part of
    `config/tags.yaml` this plugin does not consume itself: it forwards the
    config as `app.tagsConfig` and the shipped `pages/tag-overview.pug`
    resolves the image, so replacing that template silently disables them. The
    full five-step lookup order is now documented, including the un-slugged
    `tag_overview_<tag>_image` fallback that only `CHANGELOG.md` mentioned
-   that `tag_overview_meta.layout` **wins over** `tag_overview_layout` — true
    since 3.0.0, stated in `config/tags.yaml` and this file but not in the
    README, whose example set both keys to different values
-   that the plugin runs with **no `config/tags.yaml` at all**; every key has a
    fallback
-   that `meta.taggedPages` entries are whole page objects (`content` is
    available alongside `meta`) and are sorted newest-first
-   that non-scalar tag entries — a nested YAML mapping, say — are skipped with
    a warning, which sat next to the already-documented skip for tags with no
    URL-safe characters
-   a `### Markup` block under Generated Output showing what the three shipped
    templates emit, generated by rendering them rather than written by hand —
    and `test/readme-output.test.js`, which re-renders them and fails if that
    block and the templates ever disagree
-   a `## 🤝 Contributing` section linking to the Nera contributing guide, and a
    note that the BEM class names are a **public contract**

### Changed

-   `app.tagCloudByLang` is now documented as present in **both** modes; it was
    described only inside the per-language section, though the code has always
    written it unconditionally
-   the Development section says `npx vitest run`; `npm test` is watch mode and
    never exits
-   removed a duplicated `CSS Grid Layout Guide` frontmatter example, and added
    the two-space hard break after the author name

## [3.2.1] - 2026-07-22

### Changed

-   `slugifyTag` now delegates to `slugify` in `@nera-static/plugin-utils`
    rather than implementing the rule inline. **Output is unchanged** — it is
    the same algorithm, moved: verified by diffing the two implementations over
    20 000 randomised inputs drawn from an alphabet of ASCII, punctuation,
    umlauts, `ß`, accented Latin and CJK, with zero differences, plus the
    existing `slugifyTag` test table, which is unmodified and still passes

    `plugin-one-page` had independently written the same helper and got it
    wrong (`Über uns` → `-ber-uns`, an id that is not a valid CSS identifier).
    One shared implementation means a future fix reaches both instead of only
    the repo that noticed. `slugifyTag` stays exported — it is public API, and
    naming the tag-slug rule at the call site is worth a one-line wrapper

-   minimum `@nera-static/plugin-utils` raised to `^1.4.0`, which is where
    `slugify` was added

### Fixed

-   README stated **Node.js >= 18**; the real floor is `>=20.0.0` per
    `engines.node`, and has been since 3.0.0. Corrected along with the
    `plugin-utils` range, which the Compatibility block now states accurately.
    Folded in here rather than left for this repo's own README audit, since a
    release was happening anyway

No action needed on upgrade. Tag slugs, tag page URLs and `meta.tagSlug` are
byte-identical to 3.2.0, so no `/tags/<slug>.html` moves and no link breaks.


## [3.2.0] - 2026-07-21

### Added

-   `group_by_lang` (default `false`): collect tags per `meta.lang` instead of
    in one global namespace. Each language gets its own tag pages, its own
    cloud, and tag chips that link within the same language. Pages without
    `meta.lang` belong to the site's default language (`app.lang`)
-   `prefix_default_lang` (default `false`), which controls whether the default
    language's tag pages get a URL segment of their own. Every other language
    is prefixed with its `lang` in front of the whole `tag_overview_path`, so
    `de` + `/tutorials/tags` gives `/de/tutorials/tags/<slug>.html`
-   `app.tagCloudByLang`, a `{ <lang>: [...] }` map of every language's cloud.
    Present in both modes; with grouping off it holds the single namespace
    under the default language key
-   `meta.tagCloud` on every page, scoped to that page's language. Only added
    when `group_by_lang` is enabled
-   `meta.lang` on generated tag pages, so they render in their own language
-   language-qualified tag image config keys —
    `tag_overview_<lang>_<slug>_image` and `tag_overview_<lang>_default_image`
    — which take precedence over the language-agnostic keys

### Changed

-   the shipped `partials/tag-cloud.pug` renders `meta.tagCloud` when present
    and falls back to `app.tagCloud`, and `pages/tag-overview.pug` prefers a
    language-qualified image key and formats dates in the page's own language.
    No markup or BEM class changed, but sites that published templates before
    need `npx nera-tags --force` to pick these up
-   `app.tagCloud` is unchanged with grouping off; with grouping on it holds
    the default language's cloud, keeping its flat-array shape


## [3.1.0] - 2026-07-21

### Changed

-   raised minimum Node from 18 to 20; Node 18 reached end-of-life on
    2025-04-30 and the dev toolchain requires Node 20+


## [3.0.0] - 2026-07-19

### Fixed

-   **BREAKING**: generated tag pages are written to `public/tags/<slug>.html`
    instead of a single `public/tags/undefined` file. Generated page meta now
    carries `filename`, `dirname` and `fullPath`, derived from the same href
    the tag links point at, so no tag link can 404 against its own page
-   **BREAKING**: tag URLs are slugified and case-folded, so `CSS` and `css`
    resolve to one page listing every page tagged either way
-   **BREAKING**: the shipped `views/pages/tag-overview.pug` no longer reads
    `app.tagsConfig` unguarded. Using it as `tag_overview_layout` previously
    failed the whole build with `Cannot read properties of undefined`
-   `tags` frontmatter accepts a YAML list (`tags: [css, js]`) as well as a
    separated string. The list form previously threw `tags.split is not a
    function` and aborted the build; non-string scalars such as `tags: 2024`
    are coerced rather than throwing
-   `tag_overview_meta.layout` is honoured instead of being silently
    overridden by `tag_overview_layout`, as `README.md` has always documented
-   `getMetaData` no longer mutates the `pagesData` array it is given
-   `tag_overview_path` is normalized, so `tags`, `/tags` and `/tags/` all
    produce the same hrefs

### Added

-   `app.tagsConfig` exposes `config/tags.yaml`, making the documented
    `tag_overview_default_image` and `tag_overview_<tag>_image` keys work
-   `slug` on every `app.tagCloud` and `meta.tagLinks` entry, and `tagSlug` on
    generated pages, so templates can address a tag by its URL token
-   `--force` on `publish-template`, to overwrite an existing
    `views/vendor/plugin-tags/` (requires `@nera-static/plugin-utils@^1.2.0`)

### Changed

-   Configuration is read inside the hooks rather than at module load, so a
    host that changes directory between import and render is handled correctly

### Migration from v2.x

**Tag overview pages did not work at all in 2.x** — every one of them was
written to the single file `public/tags/undefined`, so no tag URL ever
resolved. Nothing that currently serves can break; what changes is the set of
hrefs the plugin emits into your pages.

Tag hrefs were already lowercased in 2.x, so a tag that is a single
alphanumeric word is unaffected. Anything else changes:

| Tag in frontmatter | 2.x href | 3.0.0 href |
|---|---|---|
| `javascript` | `/tags/javascript.html` | `/tags/javascript.html` (unchanged) |
| `JavaScript` | `/tags/javascript.html` | `/tags/javascript.html` (unchanged) |
| `web development` | `/tags/web development.html` | `/tags/web-development.html` |
| `vue.js` | `/tags/vue.js.html` | `/tags/vue-js.html` |
| `C++` | `/tags/c++.html` | `/tags/c.html` |
| `Übergrößen` | `/tags/übergrößen.html` | `/tags/ubergrossen.html` |

`JavaScript` and `javascript` previously produced **two** overview pages that
claimed the same href, each listing only the pages matching its exact casing.
They now produce **one** page listing both. The displayed tag name is the
alphabetically first variant found, so a site using both `CSS` and `css` shows
`css`; pick one spelling in your frontmatter if you want the other.

Two things need action on your side:

1.  **Re-publish the templates.** `publish-template` skips a directory that
    already exists, so an existing `views/vendor/plugin-tags/` keeps the 2.x
    `tag-overview.pug` — including the unguarded `app.tagsConfig` read that
    breaks the build. Run `npx nera-tags --force`, or delete the directory
    first. If you have edited your copy, re-apply your changes afterwards.
2.  **Rename any `tag_overview_<tag>_image` key to use the slug.** The lookup
    is now `tag_overview_web-development_image`, not
    `tag_overview_web development_image` — which YAML could not express in the
    first place. The un-slugged key is still accepted as a fallback, so
    single-word tags need no change.

If you hardcoded a tag URL anywhere, or styled one via a URL selector, update
it using the table above. The BEM class names are unchanged.

## [2.0.0] - 2025-07-20

### Added

-   **BREAKING**: Complete rewrite for Nera v4.1.0 compatibility
-   Professional CHANGELOG.md for release tracking
-   Enhanced template publishing system via `@nera-static/plugin-utils@^1.1.0`
-   BEM CSS methodology for all tag templates:
    -   `.tag-cloud` and `.tag-cloud__item` classes
    -   `.tag-links` and `.tag-links__item` classes
    -   `.tag-overview` with semantic sub-elements
-   Comprehensive test suite with 20 tests covering:
    -   Unit tests for core tag functionality
    -   Integration tests for template publishing
    -   Template rendering tests for all Pug templates
-   CLI tool `npx @nera-static/plugin-tags run publish-template` for template publishing
-   ESLint configuration with modern JavaScript standards
-   Support for custom tag separators (comma, pipe, etc.)
-   Tag-specific image configuration for overview pages
-   Proper URL-safe tag generation (spaces to hyphens, lowercase)

### Changed

-   **BREAKING**: Migrated from CommonJS to ES modules
-   **BREAKING**: Package name changed to `@nera-static/plugin-tags`
-   **BREAKING**: Now uses `@nera-static/plugin-utils` instead of legacy configuration loading
-   **BREAKING**: Configuration loading moved from plugin directory to project root
-   Enhanced package.json with modern configuration and proper dependencies
-   Improved tag overview template structure with semantic HTML
-   Updated all templates to use BEM CSS methodology
-   Enhanced README.md with comprehensive documentation following plugin standards
-   Migrated to ES modules with proper `import`/`export` syntax
-   Uses modern `getAppData()` and `getMetaData()` exports for Nera v4.1.0
-   Leverages `@nera-static/plugin-utils` for configuration and template publishing
-   All templates follow BEM CSS naming conventions for better maintainability
-   Comprehensive test coverage using Vitest testing framework
-   Proper semantic versioning and npm package structure

Templates now use standardized BEM CSS classes:

```
views/vendor/plugin-tags/
├── pages/
│   └── tag-overview.pug          # .tag-overview, .tag-overview__header, etc.
└── partials/
    ├── tag-cloud.pug             # .tag-cloud, .tag-cloud__item
    └── tag-links.pug             # .tag-links, .tag-links__item
```

### Fixed

-   **Critical Fix**: Configuration now loads from project's `config/tags.yaml` instead of plugin directory
-   Template rendering properly handles missing images and empty tag lists
-   Tag cloud generation now correctly deduplicates and sorts tags alphabetically
-   Tag overview pages properly sort tagged content by creation date (newest first)

### Migration from v1.x

1. Update package name: `@nera-static/plugin-tags`
2. Move `config/tags.yaml` to project root if using custom configuration
3. Update template includes to use `/vendor/plugin-tags/` paths
4. Update CSS to use new BEM class names
5. Use `npx @nera-static/plugin-tags run publish-template` instead of manual copying

---

Versions 1.x: previous versions were part of the original Nera plugin ecosystem before the v4.1.0 modernization. See git history for detailed changes in legacy versions.
