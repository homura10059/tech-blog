# Home page

The home page at `/` introduces the blog with a full-screen main visual, highlights the latest post, lists older posts in a grid, and provides header and footer navigation.

## Sub-features

- `home-main-visual` renders the full-screen cover image with the `HOMURA'S` / `TECH BLOG` title and `programming memo & tech posts.` subtitle.
- `home-latest-post` displays the `Latest Post` section with a clickable cover card linking to the newest `/posts/<slug>`.
- `home-more-posts` displays the `More Posts` section with a responsive two-column grid on desktop and single column on mobile.
- `home-links` keeps all internal header, post, and footer links valid without 404 responses.

## How to get to it (user POV)

- Open `/` directly in the browser.
- Choose the site logo link in the top-left corner of the sticky header from any page.

## Driving it with verify-blog

Preconditions:

- `verify-blog.sh doctor --run-id <id>` prints `DOCTOR OK`.
- A dedicated browser tab is open via `verify-blog.sh open --run-id <id> --path /`.
- MicroCMS contains at least two published posts.

- **Audit desktop home page.** Load `/` at `1440x900` with link verification. Run `.agents/skills/verify/scripts/verify-blog.sh audit --run-id <id> --path / --name home --viewport desktop --full-page --check-links`. Output reports `"ok": true`, `"horizontalOverflow": false`, `"consoleErrors": 0`, `"brokenLinks": 0`, and `"extraBelowFooter": 0`.
- **Confirm visible sections.** Read the saved accessibility snapshot `<proof-dir>/home-desktop.aria.txt` and inspect `<proof-dir>/home-desktop.png` and `<proof-dir>/home-desktop-full.png`. The snapshot contains headings `Latest Post` and `More Posts`, navigation links `Blog`, `Profile`, and `About`, and footer links `Privacy Policy` and `Disclaimer`.
- **Open latest post from home.** Find the first `/posts/` link ref in the snapshot and click it. Run `orca browser snapshot --page "$PAGE_ID" --interactive --urls`, then `orca browser click --page "$PAGE_ID" --element <latest-post-ref> --json`. The browser navigates to `/posts/<slug>` and renders the matching post title as `h1`.
- **Return via logo.** Click the header logo link back to `/`. Run `orca browser click --page "$PAGE_ID" --selector 'nav a[href="/"]' --json`. The URL returns to `http://127.0.0.1:<port>/`.

## Gotchas

- The logo, main visual, and post cover images load from `i.imgur.com`. Requests from `127.0.0.1` can fail on external CDN checks, and the base `Logo` component appends `m.webp` to a `.png` URL (`H2X0iCp.pngm.webp`). Separate external CDN failures from broken local assets.
- `MainVisual` occupies `h-screen`, so the `Latest Post` and `More Posts` sections appear below the fold. Pass `--full-page` when you need visual proof of the entire home page.
- `/` renders over 170 post links. `audit --check-links` checks all non-post links plus the newest post links up to `--max-links` (default `25`) to keep `astro dev` runs fast. Pass `--max-links 0` to probe every link.
- `extraBelowFooter` catches regressions where extra empty space renders below `<footer>`. Investigate any non-zero value.
