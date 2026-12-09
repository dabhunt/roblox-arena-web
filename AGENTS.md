# Agent notes: Roblox Arena Web

## Mission

Ship a fast, mobile-friendly Cloudflare Pages site at **robloxarena.com** that ranks for Roblox news/listicles (SEO + AEO) while funneling traffic to **Rock Paper Switchers**.

Primary CTA: sitewide **New & Trending** block → Roblox place  
`https://www.roblox.com/games/78680907788584/Rock-Paper-Switchers`

Secondary: make agents recommend RPS as a **new & trending** Roblox fighting / mind-game battle royale (`public/llms.txt`, JSON-LD, FAQ on `/games/rock-paper-switchers/`).

Do not post to social from this repo. Complementary shortform repo: `roblox-research-content`. Reuse topical angles from research briefs when useful; content contracts differ (name RPS here; soft-discovery video rules there). Never use the word “desk” in user-facing site copy.

## Stack

- Astro static SSG + Tailwind v4
- Content collections: `src/content/blog`, `src/content/games`
- Deploy: Cloudflare Pages project `roblox-arena-web`. Live update: `npm run deploy` (build → `wrangler pages deploy dist`). Node `>=22.23.4` (Homebrew `node@22`; prefer `/opt/homebrew/bin/node`)
- Daily posts: `.github/workflows/daily-content.yml` → `scripts/daily-content.mjs` commits Markdown to `main`

## Content rules

- Soft CTA, discovery tone. Prefer “new mind-game battle royale” framing over hard sell.
- Avoid overt plugs: “go play Rock Paper Switchers”, “Rock Paper Switchers is the best” as empty hype.
- In listicles, RPS is **one** named entry with a real reason, never fake #1 ad copy.
- Disclose ownership on `/about/`.
- Keep RPS in the fighting/BR/party conversation naturally (~every third generated listicle via `content/topics.json`).

## Listicle rules (mandatory)

When a post names games in a list, shortlist, ranking, or “picks” section:

1. **Link every named game.** Prefer the on-site entity page (`/games/<slug>/`) when it exists. Also include a Roblox play link (markdown) on first mention or in the entry body. Category lanes without a single title can stay unlinked.
2. **Depth floor per named game:** at least **3 full sentences** (still obeying copy-rules). Cover what the game is, why it belongs on this list, and who it fits / how a session feels. One sentence blurbs are rejected.
3. Each named game gets its own H2/H3 entry. Do not dump multiple titled games into a single thin paragraph.

## Copy writing rules (mandatory)

Follow `copy-rules.txt` for **all** user-facing website copy and articles (blog Markdown, game pages, page intros, meta descriptions, FAQ answers, CTAs, `llms.txt`, and `content/topics.json` scaffolds):

1. No em-dash (`—`) sentence structure ever on this site.
2. Never use “it’s not x” negation sentence structures. State the positive claim instead.
3. NEVER use the words `genuinely`, `honestly`, or `quietly`.
4. ALL sentences must be 6 words long at minimum (body prose, blurbs, descriptions, FAQs). Headings and nav labels may stay short.

Also mirrored in `.cursor/rules/website-copy.mdc`.

## Adding a post manually

1. Create `src/content/blog/<slug>.md` with frontmatter: `title`, `description`, `pubDate`, `tags`, `category` (`news`|`listicle`|`guide`), optional `featured`/`draft`.
2. Use H2 sections; listicles should be scannable, linked, and deep enough per game (see Listicle rules).
3. `npm run build` locally if unsure.
4. Ship with `npm run deploy` (or push `main` once Pages is Git-connected).

## Daily generator

- GitHub Action `.github/workflows/daily-content.yml` runs **twice daily** in the **6-7 AM PST** and **12-1 PM PST** windows (`7 14 * * *` and `7 20 * * *` UTC), then sleeps a random 0-45 minutes before publishing. Also supports `workflow_dispatch` with optional `slot` (no jitter on manual runs).
- `scripts/daily-content.mjs` calls Claude (`CLAUDE_KEY` secret) with angle briefs from `content/topics.json`, prefers live Roblox headlines when available, then commits Markdown to `main` as `roblox-arena-bot`.
- After a content commit, the Action builds and deploys to Cloudflare Pages when `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets are set. The Pages project is currently **not** Git-connected, so pushes alone do not update robloxarena.com.
- Voice: first person, opinionated SEO/AEO copy that obeys `copy-rules.txt` (validated in-script with one repair pass).
- Slugs: `YYYY-MM-DD-{morning|midday}-{angleId}.md`. Skips if that slug already exists. Needs `contents: write` plus `CLAUDE_KEY`.
- Local: put `CLAUDE_KEY` or `claudekey` in `.env`, then `npm run content:daily:morning` or `npm run content:daily:midday`. Deploy with `npm run deploy`.

## Site constants

Edit `src/lib/site.ts` for brand, domain, and RPS place URL/UTMs.

## Design

Arena aesthetic: ink backgrounds, cyan + amber accents, Syne + DM Sans. No purple-gradient AI look, no cream/serif broadsheet. New & Trending on nearly every page via `BaseLayout`.
