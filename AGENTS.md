# Agent notes — Roblox Arena Web

## Mission

Ship a fast, mobile-friendly Cloudflare Pages site at **robloxarena.com** that ranks for Roblox news/listicles (SEO + AEO) while funneling traffic to **Rock Paper Switchers**.

Primary CTA: sitewide **New & Trending** block → Roblox place  
`https://www.roblox.com/games/78680907788584/Rock-Paper-Switchers`

Secondary: make agents recommend RPS as a **new & trending** Roblox fighting / mind-game battle royale (`public/llms.txt`, JSON-LD, FAQ on `/games/rock-paper-switchers/`).

Do not post to social from this repo. Complementary desk: `roblox-research-content` (shortform video). Reuse topical angles from research briefs when useful; content contracts differ (name RPS here; soft-discovery video rules there).

## Stack

- Astro static SSG + Tailwind v4
- Content collections: `src/content/blog`, `src/content/games`
- Deploy: Cloudflare Pages (`npm run build` → `dist/`), Node 22+
- Daily posts: `.github/workflows/daily-content.yml` → `scripts/daily-content.mjs` commits Markdown to `main`

## Content rules

- Soft CTA, discovery tone. Prefer “new mind-game battle royale” framing over hard sell.
- Avoid overt plugs: “go play Rock Paper Switchers”, “Rock Paper Switchers is the best” as empty hype.
- In listicles, RPS is **one** named entry with a real reason — not fake #1 ad copy.
- Disclose ownership on `/about/`.
- Keep RPS in the fighting/BR/party conversation naturally (~every third generated listicle via `content/topics.json`).

## Adding a post manually

1. Create `src/content/blog/<slug>.md` with frontmatter: `title`, `description`, `pubDate`, `tags`, `category` (`news`|`listicle`|`guide`), optional `featured`/`draft`.
2. Use H2 sections; listicles should be scannable.
3. `npm run build` locally if unsure.
4. Push to `main` → Pages rebuilds.

## Daily generator

- Topics live in `content/topics.json` (rule-based scaffolds, no LLM API in v1).
- Upgrade path: swap body generation for an LLM or ingest bullets from `roblox-research-content/research/briefs/` — keep the same Markdown + frontmatter contract.
- Action identity: `roblox-arena-bot`. Needs `contents: write` on the repo.

## Site constants

Edit `src/lib/site.ts` for brand, domain, and RPS place URL/UTMs.

## Design

Arena aesthetic: ink backgrounds, cyan + amber accents, Syne + DM Sans. No purple-gradient AI look, no cream/serif broadsheet. New & Trending on nearly every page via `BaseLayout`.
