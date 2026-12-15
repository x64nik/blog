# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Hugo static site (personal blog, rushidarunte.com) using a customized copy of the Ritzy theme. No Node/npm tooling, tests, or linter: the only toolchain is Hugo (extended, v0.157.0).

## Commands

```bash
hugo server -D          # dev server at http://localhost:1313, includes drafts
hugo build --gc --minify  # production build into public/ (what Vercel runs, via build.sh)
```

Deployment is Vercel: `vercel.json` runs `build.sh`, which downloads Hugo/Go/Dart Sass/Node into the Linux build image and builds with `--baseURL https://${VERCEL_PROJECT_PRODUCTION_URL}`. `build.sh` is Linux-only; don't run it locally. Bump `HUGO_VERSION` there when changing Hugo versions.

## Architecture

- **Theme is vendored, not a submodule.** `.gitmodules` still lists `themes/ritzy`, but its files are committed directly and have been edited (e.g. the black `#000` background, `#a0a0a0` paragraph/list text, `#c9d1d9` headings, and Consolas font live in `themes/ritzy/layouts/_default/baseof.html`). Edit theme files in place; don't run `git submodule update` expecting to pull upstream.
- **Overrides in `layouts/`** take precedence over the theme:
  - `layouts/index.html` – homepage. Renders `content/_about.md` content, then "Now" and "Simba" preview cards (via `partials/page-preview.html`), then up to 4 posts from `posts` with `featured: true` (sorted by date desc; `originalYear` param overrides the displayed year), then `content/_contact.md`.
  - `layouts/_default/single.html` – used for posts and standalone pages. It renders `.RawContent` through `markdownify` (not `.Content`), and splits on a literal `<!--gallery-->` marker: text before it, then an image wall built from the front-matter `images:` list, then text after it. See `content/simba.md`. It also holds the post styles (tables, code blocks, callouts, charts) and a script that wraps every `<pre>` in a frame with a language label and copy button.
  - `layouts/partials/page-preview.html` – takes `page`, `label`, `clamp`, `dot`; shows the first non-empty paragraph of the page that doesn't start with `<` (so leading `<details>` blocks are skipped).
- Page-specific CSS is inline `<style>` in each layout. The exception is syntax highlighting: `hugo.toml` sets `markup.highlight.noClasses = false`, and colours come from `static/css/syntax.css` (generated with `hugo gen chromastyles --style=github-dark`, plus site overrides at the bottom of the file; keep those when regenerating).
- `hugo.toml` enables `goldmark.renderer.unsafe`, so raw HTML in Markdown (e.g. `<details>` blocks in `content/now.md`, styled in `single.html`) is intentional.
- `content/_about.md` and `content/_contact.md` are fragments pulled into the homepage via `.Site.GetPage`, not standalone pages.
- `public/` is build output and is git-ignored; Vercel builds it on deploy. `hugo server` writes livereload scripts and `localhost` URLs into it, so never commit it.

## Writing posts

Posts go in `content/posts/*.md` with YAML front matter: `title`, `date`, `description` (shown on the homepage and used for meta/OG tags), `featured: true` to appear on the homepage (only the 4 newest featured posts show), optional `tags`, `draft`. Vercel builds without drafts, so a `draft: true` post doesn't appear on previews either. Images go in `static/images/` and are referenced as `/images/...`. An `<em>` line directly after an image renders as a centered caption.

Raw HTML components available in posts (styled in `single.html`). A raw HTML block ends at the first blank line, so keep each block free of blank lines:

- **Callout:** `<div class="callout callout-red"><p class="callout-title">Note</p><p>…</p></div>`
- **Bar chart:** `<figure class="chart-figure">` containing `<div class="chart-panels">` with one or more `<div class="bar-chart" data-chart='{…json…}'>` panels. Drawn by `static/js/bar-chart.js` (options documented at the top of that file), which is only loaded when the post contains `bar-chart`. Series colours are fixed slots 1–4 (`--slot-1`…`--slot-4` in `single.html`), validated for colour-blind safety on the `#0d1117` background; keep a series on the same slot across charts.
- **Side-by-side images:** `<div class="image-pair">` containing two `<figure><img …><figcaption>…</figcaption></figure>`; crops both to 3:4 and stacks below 560px.
- **Section anchors:** `## Heading {#my-id}` gives a stable id for in-page links.
