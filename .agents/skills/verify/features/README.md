# tech-blog verification map

This directory is the maintained verification map for user-facing behavior in `tech-blog`. Read this index before running checks, then follow the feature file that matches your change.

## Baseline preconditions

- Install dependencies with `pnpm install --frozen-lockfile` when `node_modules` is absent.
- Launch an isolated Astro server with `.agents/skills/verify/scripts/verify-blog.sh launch --run-id <id> --port 4329 --proof-dir /tmp/tech-blog-verify-proof/<id>`.
- Provide `MICRO_CMS_API_KEY` through the environment, `TECH_BLOG_ENV_FILE`, `<worktree>/.env.local`, or `<primary-checkout>/.env.local`. Never print or copy secrets into the worktree.
- Run `.agents/skills/verify/scripts/verify-blog.sh doctor --run-id <id>` and require `DOCTOR OK`.
- Open a dedicated browser tab with `.agents/skills/verify/scripts/verify-blog.sh open --run-id <id> --path /`.
- Never drive a server or browser tab that another process owns.

## Driving conventions

- Start each feature check from the baseline state unless its preconditions state otherwise.
- Discover live post, tag, and series slugs with `verify-blog.sh discover-routes --run-id <id>` rather than guessing slugs.
- Use accessible names and route paths (`Open main menu`, `RSS Feeds`, `Blog`, `Profile`, `About`, `/posts`, `/tags`, `/series`) instead of pixel coordinates.
- Run lifecycle and audit checks through `.agents/skills/verify/scripts/verify-blog.sh` and interactive clicks through `orca browser --page <page_id>`.
- Always run `verify-blog.sh cleanup --run-id <id>` after the run. Cleanup removes runtime state and never deletes proof files in `--proof-dir`.

## Proof and skip reporting

- Save proof files only under `--proof-dir` outside the git worktree.
- Include the viewport PNG screenshot, accessibility snapshot (`.aria.txt`), and audit JSON (`-audit.json`) for each audited route and viewport.
- Capture both before-action and after-action state for interactive controls such as the mobile hamburger menu and RSS dropdown.
- Record the feature ID, route, and viewport with each artifact.
- Report any unreachable path with the attempted command and the unmet precondition. Do not claim a skipped path passed through a different route.

## Feature entry contract

Each feature file starts with an H1 title and one summary paragraph, followed by four H2 sections in this exact order:

1. `Sub-features` lists short IDs with one line per user-visible behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with verify-blog` starts with `Preconditions:` and pairs each action with an exact command and observable result.
4. `Gotchas` lists known traps that can invalidate or slow down a verification run.

Keep internal implementation details out of feature files. Name only user routes, accessible labels, commands, and observable proof.

## Features

- [Home page](./home-page.md) covers the main visual hero, latest post spotlight, more posts grid, and global header and footer on `/`.
- [Post catalog and taxonomy](./post-catalog-and-taxonomy.md) covers `/posts`, `/tags`, `/tags/<hash>`, `/series`, and `/series/<hash>`.
- [Post detail and embeds](./post-detail-and-embeds.md) covers `/posts/<slug>`, hero header, metadata, markdown code blocks, images, OGP cards, and age warning banners.
- [Responsive layout and navigation](./responsive-and-navigation.md) covers desktop and mobile viewports, hamburger menu, RSS dropdown, horizontal overflow checks, and footer alignment.
