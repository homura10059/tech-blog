# Responsive layout and navigation

Responsive layout and navigation keep every page readable at desktop (`1440x900`) and mobile (`390x844`) viewports, open the mobile hamburger drawer and RSS dropdown menu, and hold the footer aligned with no extra trailing scroll area.

## Sub-features

- `nav-desktop-links` shows `Blog`, `Profile`, and `About` inline in the sticky header at `sm` width and above.
- `nav-mobile-drawer` hides inline nav links at `390px` width and toggles the navigation drawer via the `Open main menu` button.
- `nav-rss-dropdown` toggles the `RSS Feeds` menu button and exposes `feed`, `atom`, and `json` links (`/rss/feed.xml`, `/rss/atom.xml`, `/rss/feed.json`).
- `layout-mobile-overflow` keeps `scrollWidth <= clientWidth` across `/`, `/posts`, `/posts/<slug>`, `/profile`, and `/about` at `390x844`.
- `layout-footer-bounds` renders `Privacy Policy` and `Disclaimer` in `<footer>` with `extraBelowFooter === 0`.

## How to get to it (user POV)

- Resize the browser window to mobile width (`390x844`) and choose the hamburger icon button (`Open main menu`) in the top-left of the header.
- Choose the RSS icon button (`RSS Feeds`) in the top-right of the header at any viewport width.
- Choose **Blog**, **Profile**, or **About** from either the desktop header or mobile drawer, or choose **Privacy Policy** or **Disclaimer** in the footer.

## Driving it with verify-blog

Preconditions:

- `verify-blog.sh doctor --run-id <id>` prints `DOCTOR OK`.
- A dedicated browser tab is open via `verify-blog.sh open --run-id <id> --path /`.
- `PAGE_ID` is loaded from `/tmp/tech-blog-verify-state/<id>/page_id`.

- **Audit mobile home layout.** Switch to `390x844` mobile emulation and audit `/`. Run `.agents/skills/verify/scripts/verify-blog.sh audit --run-id <id> --path / --name home --viewport mobile`. Output reports `"ok": true`, `"horizontalOverflow": false`, and `"extraBelowFooter": 0`.
- **Open mobile hamburger menu.** Find and click `Open main menu`. Run `orca browser snapshot --page "$PAGE_ID" --interactive`, then click the button labeled `Open main menu` with `orca browser click --page "$PAGE_ID" --element <menu-button-ref> --json`, then save proof with `.agents/skills/verify/scripts/verify-blog.sh capture --run-id <id> --name mobile-menu-open`. The saved snapshot `<proof-dir>/mobile-menu-open.aria.txt` and screenshot `<proof-dir>/mobile-menu-open.png` display `Blog`, `Profile`, and `About` inside the opened mobile menu.
- **Navigate via mobile menu.** Click `About` inside the opened drawer. Run `orca browser snapshot --page "$PAGE_ID" --interactive` and `orca browser click --page "$PAGE_ID" --element <about-link-ref> --json`, then `.agents/skills/verify/scripts/verify-blog.sh audit --run-id <id> --path /about --name about --viewport mobile`. The page renders `このブログについて` with zero horizontal overflow.
- **Open RSS Feeds dropdown.** Switch back to desktop or stay on mobile and click `RSS Feeds`. Run `orca browser snapshot --page "$PAGE_ID" --interactive`, click the `RSS Feeds` button with `orca browser click --page "$PAGE_ID" --element <rss-button-ref> --json`, and run `.agents/skills/verify/scripts/verify-blog.sh capture --run-id <id> --name rss-menu-open`. The saved snapshot lists `feed`, `atom`, and `json` menu links.
- **Verify Profile and legal footer pages.** Audit `/profile`, `/about/privacy_policy`, and `/about/disclaimer` at desktop or mobile width via `verify-blog.sh audit`. Each route returns HTTP `200`, zero console errors, and `"horizontalOverflow": false`.

## Gotchas

- `orca browser viewport` persists across navigations until you run another `viewport` command or `orca browser viewport --reset`. Always pass `--viewport desktop` or `--viewport mobile` explicitly in `audit`.
- `orca browser snapshot --interactive --selector nav` prints element handles as `ref=e123`; pass them with a leading `@` (for example `--element @e123`) when calling `orca browser click`.
- Header hydration uses React (`<Header client:load />`). If you click `Open main menu` or `RSS Feeds` before client hydration completes, the menu does not open; wait for load (`orca browser wait --page "$PAGE_ID" --load load`) before clicking.
- In mobile emulation (`390x844`), `Container` relies on `px-4` padding so text does not touch viewport edges. Inspect `<proof-dir>/post-detail-mobile.png` and `<proof-dir>/about-mobile.png` visually to verify edge margins.
