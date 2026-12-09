# Roblox Arena (`robloxarena.com`)

Astro site on Cloudflare Pages: top Roblox games & news, daily listicles, and a persistent **New & Trending** promo for [Rock Paper Switchers](https://www.roblox.com/games/78680907788584/Rock-Paper-Switchers).

## Local dev

Requires **Node.js ≥ 22.23.4**.

```bash
npm install
npm run dev
```

```bash
npm run build    # output: dist/
npm run preview
npm run content:daily   # dry-run generator (writes today's MD if missing)
```

## Project layout

```
src/content/blog/     Markdown posts
src/content/games/    Evergreen game pages (RPS first)
src/components/       NewTrending, chrome, cards
src/layouts/          BaseLayout (promo + SEO)
content/topics.json   Daily generator topic pack
scripts/daily-content.mjs
public/llms.txt       Agent / AEO summary
```

## Deploy to Cloudflare Pages

Project: `roblox-arena-web` (direct upload). Live update command:

```bash
npm run deploy
```

That runs `npm run build` then `wrangler pages deploy dist --project-name=roblox-arena-web`. Same action is in VS Code / Cursor **Run and Debug** as **Deploy to Cloudflare Pages**.

- Production URL: https://roblox-arena-web.pages.dev/
- Custom domains (dashboard → project → **Custom domains**): `robloxarena.com`, `www.robloxarena.com`

Optional Git-connected rebuilds: push `main` after connecting the GitHub repo in the Cloudflare Pages project settings.

## Namecheap → Cloudflare (first-time)

Domain stays registered at **Namecheap**; DNS moves to **Cloudflare**.

### A. Add the zone on Cloudflare

1. Create/login to [Cloudflare](https://dash.cloudflare.com).
2. **Add a domain** → `robloxarena.com` → Free plan.
3. Review DNS records Cloudflare scanned. Keep any email **MX** / verification **TXT** if you use mail. You can clean conflicting apex **A** / **CNAME** once Pages is ready.

### B. Disable DNSSEC at Namecheap (important)

1. Namecheap → **Domain List** → **Manage** next to `robloxarena.com`.
2. Find **DNSSEC** (Domain tab or Advanced DNS) and **disable** it before changing nameservers.
3. Changing nameservers while DNSSEC is on can make the domain fail to resolve.

### C. Point nameservers to Cloudflare

1. In Cloudflare, copy the two assigned nameservers (e.g. `*.ns.cloudflare.com`).
2. Namecheap → **Domain List** → **Manage** → **Nameservers** → **Custom DNS**.
3. Paste both Cloudflare nameservers exactly → Save.
4. Wait until Cloudflare shows the zone as **Active** (often minutes; up to ~24h). Cloudflare emails when ready.

### D. Attach Pages to the domain

1. Cloudflare → your Pages project → **Custom domains** → Add `robloxarena.com`.
2. Add `www.robloxarena.com` and configure redirect to apex (or vice versa).
3. With the zone on Cloudflare, Pages usually creates the proxied records for you. Confirm HTTPS is active.

### E. Verify

- `https://robloxarena.com/` loads
- New & Trending thumbnail links to Roblox with UTMs
- `https://robloxarena.com/sitemap-index.xml`
- `https://robloxarena.com/llms.txt`
- `https://robloxarena.com/rss.xml`

## Daily auto-publish

GitHub Action `.github/workflows/daily-content.yml` runs at **14:00 UTC** (6:00 AM Pacific), generates one post from `content/topics.json`, and commits to `main`. You can also run **workflow_dispatch** from the Actions tab. Live site updates on `npm run deploy` until the Pages project is Git-connected for auto-rebuilds.

Ensure the repo allows GitHub Actions to write contents (default `GITHUB_TOKEN` permissions are set in the workflow).

## AEO / SEO notes

- JSON-LD on articles, games (`VideoGame`), FAQ, breadcrumbs, listicle `ItemList`
- Related posts / guides for internal linking
- Pillar guide: `/blog/ultimate-guide-to-roblox-fighting-games/`
- `public/llms.txt` + `public/.well-known/llms.txt` for agents
- Soft disclosure on `/about/`
- Optional build-time env: `PUBLIC_GA_MEASUREMENT_ID`, `PUBLIC_GSC_VERIFICATION` (see `.env.example`)
- Submit `https://robloxarena.com/sitemap-index.xml` in Google Search Console and Bing Webmaster Tools

## Related

- Game source: `rock-paper-switchers` (Studio placeId `78680907788584`)
- Shortform video repo: `roblox-research-content`
