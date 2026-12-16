# Design

Premium editorial portfolio for TCAS interview panels (redesign, Dec 2026). Full spec: SPEC.md in the project files.

- Paper `#f4efe4`, ink `#1d1b17`, muted `#5f594e`, rule `#cfc5b2`, accent oxblood `#7a2e1f`, gold `#9a7a2f`.
- Display: Noto Serif Display (Latin) + Noto Serif Thai. Text: IBM Plex Sans Thai. All self-hosted under `public/assets/fonts` (OFL).
- Bilingual: every string exists as `<span lang="th">` and `<span lang="en">`; `site.js` sets `<html lang>`. Thai is the default; `?lang=en` forces English.
- Never publish ID numbers, phone numbers, home address, parent details or transcripts.
- The deployable site lives in `public/`. Cloudflare Workers (`wrangler.jsonc`) and Netlify (`netlify.toml`) both serve that folder only, so `.git` and docs are never published.
