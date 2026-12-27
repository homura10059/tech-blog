# Post catalog and taxonomy

Post catalog and taxonomy pages let a reader browse all posts in a multi-column card wall, browse all tags and series, and filter posts by a chosen tag or series.

## Sub-features

- `catalog-all-posts` renders `/posts` with the `All Posts` heading and masonry post cards showing title, date, cover image, and `#<tag>` badges.
- `taxonomy-all-tags` renders `/tags` with the `All Tags` heading and a grid of tag cards linking to `/tags/<hash>`.
- `taxonomy-tag-detail` renders `/tags/<hash>` with the `#<tag>` heading, an `All Tags` link back to `/tags`, and the filtered posts list.
- `taxonomy-series` renders `/series` with `All Series` links and `/series/<hash>` with the `シリーズ：<title>` heading and filtered posts.

## How to get to it (user POV)

- Choose **Blog** in the header navigation to open `/posts`.
- Open `/tags` or `/series` directly, or choose a tag or series link inside any post detail page's metadata panel.
- Choose **All Tags** on a `/tags/<hash>` page to return to `/tags`.

## Driving it with verify-blog

Preconditions:

- `verify-blog.sh doctor --run-id <id>` prints `DOCTOR OK`.
- A dedicated browser tab is open via `verify-blog.sh open --run-id <id> --path /`.
- `verify-blog.sh discover-routes --run-id <id>` returns non-null `firstTag` and `firstSeries` paths.

- **Discover live taxonomy routes.** Query the running server for live slugs. Run `.agents/skills/verify/scripts/verify-blog.sh discover-routes --run-id <id>`. Record `firstTag` (for example `/tags/<hash>`) and `firstSeries` (for example `/series/<hash>`).
- **Audit All Posts.** Navigate to `/posts` at desktop width. Run `.agents/skills/verify/scripts/verify-blog.sh audit --run-id <id> --path /posts --name posts-catalog --viewport desktop --check-links`. Output reports `"ok": true`, `"h1": "All Posts"`, `"horizontalOverflow": false`, and `"brokenLinks": 0`.
- **Audit All Tags.** Navigate to `/tags` at desktop width. Run `.agents/skills/verify/scripts/verify-blog.sh audit --run-id <id> --path /tags --name tags-index --viewport desktop --check-links`. Output reports `"ok": true`, `"h1": "All Tags"`, and zero broken tag links.
- **Audit Tag detail.** Navigate to `<firstTag>`. Run `.agents/skills/verify/scripts/verify-blog.sh audit --run-id <id> --path "<firstTag>" --name tag-detail --viewport desktop`. Output reports `"ok": true`, displays the tag name in `h1`, and `<proof-dir>/tag-detail-desktop.aria.txt` includes the `All Tags` link.
- **Audit Series index and detail.** Navigate to `/series` and `<firstSeries>`. Run `.agents/skills/verify/scripts/verify-blog.sh audit --run-id <id> --path /series --name series-index --viewport desktop` and `.agents/skills/verify/scripts/verify-blog.sh audit --run-id <id> --path "<firstSeries>" --name series-detail --viewport desktop`. `/series` reports `"h1": "All Series"` and `<firstSeries>` reports a heading starting with `シリーズ：`.

## Gotchas

- Tag and series URLs use MicroCMS content IDs (`hash`), not human-readable names. Always pull them from `discover-routes` instead of guessing slugs.
- `/tags` and `/series` are not top-level links in `NAVIGATIONS`. Users reach them from post metadata links or direct URLs.
- Each `PostCard` on `/posts` renders its title in an `h1` element inside the card overlay, so `document.querySelector("h1")` still resolves to `All Posts` at the top of the page, while multiple `h1` elements exist in the accessibility tree.
- At the current base revision, `/posts` emits two React console errors during hydration (`NavLinks` className mismatch on non-root paths and a duplicate post slug key `2024-01-08-1` in `PostCards`). `audit` reports these failures truthfully rather than suppressing them.
