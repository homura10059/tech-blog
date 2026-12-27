# Post detail and embeds

Post detail pages at `/posts/<slug>` display a hero cover header, publication date, tags and series metadata, syntax-highlighted markdown content, optional OGP link cards or media embeds, and an age warning banner for posts older than one year.

## Sub-features

- `post-hero-and-meta` renders the full-bleed cover image with post title and date, plus `og:title` and `og:image` tags in `<head>`.
- `post-metadata-layout` shows post metadata inline above the body below `lg` width and in a sticky right sidebar at `lg` width and above.
- `post-markdown-code` renders prose headings, links, lists, and syntax-highlighted `pre code` blocks without breaking page width.
- `post-embeds-and-images` renders embedded images, static OGP link preview cards, YouTube iframes, and client-hydrated Twitter embeds without console errors.
- `post-age-warning` shows the warning banner `この記事は最終更新日からN年以上が経過しています。` when the post is more than one year old.

## How to get to it (user POV)

- Choose the `Latest Post` card or any `More Posts` card on `/`.
- Choose any post card on `/posts`, `/tags/<hash>`, or `/series/<hash>`.
- Open `/posts/<slug>` directly in the browser.

## Driving it with verify-blog

Preconditions:

- `verify-blog.sh doctor --run-id <id>` prints `DOCTOR OK`.
- A dedicated browser tab is open via `verify-blog.sh open --run-id <id> --path /`.
- `verify-blog.sh discover-routes --run-id <id>` returns a `codePost` or `latestPost` path.

- **Pick a live post with code blocks.** Run `.agents/skills/verify/scripts/verify-blog.sh discover-routes --run-id <id>` and copy the `codePost` value (for example `/posts/<slug>`).
- **Audit post detail at desktop width.** Run `.agents/skills/verify/scripts/verify-blog.sh audit --run-id <id> --path "<codePost>" --name post-detail --viewport desktop --full-page --check-links`. Output reports `"ok": true`, `"horizontalOverflow": false`, `"consoleErrors": 0`, `"brokenLinks": 0`, non-null `ogTitle` and `ogImage`, and `codeBlocks >= 1` when `codePost` contains code fences.
- **Audit post detail at mobile width.** Run `.agents/skills/verify/scripts/verify-blog.sh audit --run-id <id> --path "<codePost>" --name post-detail --viewport mobile`. Output reports `"ok": true` and `"horizontalOverflow": false`, proving long code blocks and prose stay contained at `390px` width.
- **Verify sidebar versus mobile metadata visually.** Inspect `<proof-dir>/post-detail-desktop-full.png` and `<proof-dir>/post-detail-mobile.png`. At desktop width, the right `<aside>` metadata block sits beside the article body; at mobile width, metadata stacks above the body and `<aside>` is hidden.
- **Follow a tag link from post metadata.** Run `orca browser snapshot --page "$PAGE_ID" --interactive --urls`, locate a `/tags/` link in the metadata panel, and click it with `orca browser click --page "$PAGE_ID" --element <tag-ref> --json`. The tab navigates to `/tags/<hash>` and shows the tag's filtered post list.

## Gotchas

- `processHtmlEmbeds` fetches remote OGP metadata on the first request to a post in `astro dev`. Cold requests to posts with many external bare links can take several seconds and may log upstream timeouts if a remote site is unreachable; check `ogp-cache.json` and keep `git status --short` clean if a dev run updates cache files.
- Twitter embeds hydrate client-side via `TwitterEmbedActivator`. Third-party `platform.twitter.com` requests can be blocked in restricted networks and should be distinguished from local app console errors.
- At the current base revision, `tailwind.config.js` scans `./src/components/**/*.tsx` but omits `./src/components/**/*.astro`, so `lg:hidden` and `hidden lg:block` in `post-metadata.astro` and `post-by-slug.astro` do not switch to a right sidebar on desktop. Check `<proof-dir>/post-detail-desktop-full.png` directly when verifying metadata layout fixes.
- Container width regressions can push the article body off-center relative to the sticky header. Compare header and main container left/right alignment in `<proof-dir>/post-detail-desktop-full.png`.
