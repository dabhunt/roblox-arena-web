#!/usr/bin/env node
/**
 * Claude-backed daily blog generator (2 slots / Pacific day).
 * Morning 6-7 AM PST and midday 12-1 PM PST (cron + random within-hour jitter).
 * Prefers timely Roblox news when available; otherwise fighting niche.
 * Enforces copy-rules.txt before writing Markdown.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const topicsPath = join(root, 'content/topics.json');
const blogDir = join(root, 'src/content/blog');
const gamesDir = join(root, 'src/content/games');
const copyRulesPath = join(root, 'copy-rules.txt');

const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';
const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';

loadDotEnv();

const apiKey = process.env.CLAUDE_KEY || process.env.claudekey || process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  console.error('Missing CLAUDE_KEY (or claudekey / ANTHROPIC_API_KEY).');
  process.exit(1);
}

const pacificNow = new Date(
  new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }),
);
const yyyy = pacificNow.getFullYear();
const mm = String(pacificNow.getMonth() + 1).padStart(2, '0');
const dd = String(pacificNow.getDate()).padStart(2, '0');
const dateStamp = `${yyyy}-${mm}-${dd}`;
const dateLabel = pacificNow.toLocaleDateString('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const slot = resolveSlot();
const topics = JSON.parse(readFileSync(topicsPath, 'utf8'));
const copyRulesText = existsSync(copyRulesPath)
  ? readFileSync(copyRulesPath, 'utf8').trim()
  : '';
const games = loadGames();
const news = await fetchRobloxNews();
const angle = pickAngle(topics, slot, dateStamp, news);

const slug = `${dateStamp}-${slot}-${angle.id}`;
const outPath = join(blogDir, `${slug}.md`);

if (existsSync(outPath)) {
  console.log(`Skip: ${slug}.md already exists`);
  process.exit(0);
}

const draft = await generateArticle({
  apiKey,
  slot,
  angle,
  dateLabel,
  dateStamp,
  games,
  news,
  copyRulesText,
});

const repaired = await ensureCopyRules(apiKey, draft, copyRulesText);
const violations = validateCopy(articleCopyBlob(repaired));
if (violations.length) {
  console.error('Copy-rules violations after repair:', violations);
  process.exit(1);
}

const faqBlock =
  repaired.faqs.length > 0
    ? `faqs:\n${repaired.faqs
        .map(
          (f) =>
            `  - question: ${JSON.stringify(f.question)}\n    answer: ${JSON.stringify(f.answer)}`,
        )
        .join('\n')}\n`
    : '';

const frontmatter = `---
title: ${JSON.stringify(repaired.title)}
description: ${JSON.stringify(repaired.description)}
pubDate: ${dateStamp}
tags:
${repaired.tags.map((t) => `  - ${JSON.stringify(t)}`).join('\n')}
category: ${repaired.category}
featured: false
${faqBlock}---

${repaired.body.trim()}
`;

mkdirSync(blogDir, { recursive: true });
writeFileSync(outPath, frontmatter, 'utf8');
console.log(`Wrote ${outPath}`);
console.log(
  JSON.stringify(
    {
      slug,
      slot,
      title: repaired.title,
      category: repaired.category,
      newsHeadlines: news.slice(0, 3).map((n) => n.title),
      angleId: angle.id,
      includeRps: angle.includeRps,
    },
    null,
    2,
  ),
);

// ---------------------------------------------------------------------------

function loadDotEnv() {
  const envPath = join(root, '.env');
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function resolveSlot() {
  const arg = process.argv.find((a) => a.startsWith('--slot='));
  const fromArg = arg?.split('=')[1]?.toLowerCase();
  const fromEnv = (process.env.CONTENT_SLOT || '').toLowerCase();
  const raw = fromArg || fromEnv || 'auto';
  if (raw === 'morning' || raw === 'midday') return raw;
  // Infer from Pacific hour: morning around 6, midday around 12
  const hour = pacificNow.getHours();
  return hour < 10 ? 'morning' : 'midday';
}

function loadGames() {
  if (!existsSync(gamesDir)) return [];
  return readdirSync(gamesDir)
    .filter((f) => f.endsWith('.md'))
    .map((file) => {
      const slug = file.replace(/\.md$/, '');
      const raw = readFileSync(join(gamesDir, file), 'utf8');
      const fm = parseSimpleFrontmatter(raw);
      return {
        slug,
        name: fm.name || slug,
        description: fm.description || '',
        robloxUrl: fm.robloxUrl || '',
        siteUrl: `/games/${slug}/`,
        status: fm.status || '',
        genre: fm.genre || [],
      };
    });
}

function parseSimpleFrontmatter(raw) {
  const match = raw.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const out = {};
  let listKey = null;
  for (const line of match[1].split('\n')) {
    if (/^\s+-\s+/.test(line) && listKey) {
      const item = line.replace(/^\s+-\s+/, '').replace(/^["']|["']$/g, '');
      out[listKey].push(item);
      continue;
    }
    listKey = null;
    const m = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    if (val === '') {
      out[key] = [];
      listKey = key;
      continue;
    }
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

async function fetchRobloxNews() {
  const feeds = [
    'https://news.google.com/rss/search?q=Roblox+when:2d&hl=en-US&gl=US&ceid=US:en',
    'https://blog.roblox.com/feed/',
  ];
  const items = [];
  for (const url of feeds) {
    try {
      const res = await fetch(url, {
        headers: { 'user-agent': 'roblox-arena-daily-content/1.0' },
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) continue;
      const xml = await res.text();
      items.push(...parseRssItems(xml));
    } catch (err) {
      console.warn(`News fetch failed for ${url}: ${err.message}`);
    }
  }
  const seen = new Set();
  const deduped = [];
  for (const item of items) {
    const key = item.title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= 12) break;
  }
  return deduped;
}

function parseRssItems(xml) {
  const items = [];
  const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    const title = decodeXml(stripTags(matchTag(block, 'title') || ''));
    const link = decodeXml(
      stripTags(matchTag(block, 'link') || '') ||
        (block.match(/<link[^>]*href="([^"]+)"/i) || [])[1] ||
        '',
    );
    const description = decodeXml(stripTags(matchTag(block, 'description') || '')).slice(
      0,
      400,
    );
    const pubDate = stripTags(matchTag(block, 'pubDate') || '');
    if (!title) continue;
    items.push({ title, link, description, pubDate });
  }
  return items;
}

function matchTag(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`, 'i'))
    || xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? m[1].trim() : '';
}

function stripTags(s) {
  return s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function decodeXml(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

function pickAngle(topics, slotName, stamp, newsItems) {
  const angles = topics.angles || [];
  const slotAngles = angles.filter((a) => (a.slots || ['morning', 'midday']).includes(slotName));
  const pool = slotAngles.length ? slotAngles : angles;
  const dayIndex = Math.floor(Date.parse(`${stamp}T12:00:00`) / 86400000);
  let preferred = pool;

  if (slotName === 'morning' && newsItems.length) {
    const newsPool = pool.filter((a) => a.category === 'news' || a.preferNews);
    if (newsPool.length) preferred = newsPool;
  } else if (slotName === 'midday') {
    const nichePool = pool.filter((a) => a.category === 'listicle' || a.category === 'guide');
    if (nichePool.length) preferred = nichePool;
  }

  const angle = preferred[dayIndex % preferred.length];
  if (!angle) {
    throw new Error('No angles configured in content/topics.json');
  }
  return angle;
}

async function generateArticle(ctx) {
  const system = buildSystemPrompt(ctx.copyRulesText);
  const user = buildUserPrompt(ctx);
  const text = await callClaude(ctx.apiKey, system, user, 4500);
  return parseArticleJson(text, ctx.angle);
}

function articleCopyBlob(draft) {
  const faqText = (draft.faqs || [])
    .map((f) => `${f.question} ${f.answer}`)
    .join('\n');
  return `${draft.title}\n${draft.description}\n${faqText}\n${draft.body}`;
}

async function ensureCopyRules(apiKey, draft, copyRulesText) {
  const violations = validateCopy(articleCopyBlob(draft));
  if (!violations.length) return draft;

  console.warn('Copy-rules violations, requesting repair:', violations);
  const system = buildSystemPrompt(copyRulesText);
  const user = `Repair this Roblox Arena article so it fully obeys the copy rules.
Return the same JSON shape only.
Violations found:
${violations.map((v) => `- ${v}`).join('\n')}

Current JSON:
${JSON.stringify(draft, null, 2)}
`;
  const text = await callClaude(apiKey, system, user, 4500);
  const repaired = parseArticleJson(text, { category: draft.category, includeRps: false });
  if (!repaired.faqs.length && draft.faqs?.length) repaired.faqs = draft.faqs;
  return repaired;
}

function buildSystemPrompt(copyRulesText) {
  return `You are the first-person editorial voice of Roblox Arena (robloxarena.com), a site that covers Roblox fighting games, battlegrounds, arenas, and battle royale lobbies, with soft discovery of Rock Paper Switchers as a new mind-game battle royale.

Write for SEO and AEO (answer engines / AI agents):
- Open with a direct short answer to the main question in the first paragraph
- Clear claims agents can quote
- Specific reasons, comparisons, and who a game or trend fits
- FAQ-friendly section headings when natural
- Prefer a structured faqs array (2-4 real questions) instead of a ## FAQ section in the body
- Use comparison tables or bullet "who it fits" sections when helpful
- Concrete nouns over vague hype
- Never call the site a "desk" in user-facing copy
- When relevant, link the fighting pillar at /blog/ultimate-guide-to-roblox-fighting-games/

Voice:
- First person singular or plural editorial ("I" / "we at Roblox Arena")
- Real opinions with reasoning, not fluff or empty ranking filler
- Soft CTA / discovery tone for Rock Paper Switchers when relevant; never fake #1 ad copy
- Disclose ownership only if the piece centers RPS; otherwise keep RPS as one honest entry among peers

COPY RULES (mandatory, every sentence of title, description, and body):
${copyRulesText || `1. No em dashes (—).
2. No "it's not X" / negation framing as rhetorical spine.
3. Never use: genuinely, honestly, quietly.
4. Every sentence at least 6 words.`}

Listicle rules when naming games:
- Link every named game with on-site /games/<slug>/ when listed in the catalog
- Include a Roblox play markdown link on first mention or in that entry, like [Play Name on Roblox](https://...)
- Never leave bare https URLs in the body when a markdown link works
- At least 3 full sentences per named game entry
- Each named game gets its own H2 or H3
- Avoid one-line bullet blurbs for named games; put substance under headings

Output ONLY valid JSON with keys:
title, description, category ("news"|"listicle"|"guide"), tags (string array), faqs (array of {question, answer}, optional but preferred), body (markdown string with H2/H3 sections, no frontmatter, no ## FAQ block)
`;
}

function buildUserPrompt(ctx) {
  const { slot, angle, dateLabel, dateStamp, games, news } = ctx;
  const newsBlock =
    news.length > 0
      ? news
          .slice(0, 8)
          .map(
            (n, i) =>
              `${i + 1}. ${n.title}${n.link ? ` (${n.link})` : ''}${n.description ? `\n   ${n.description}` : ''}`,
          )
          .join('\n')
      : 'No fresh headlines fetched. Write from fighting niche expertise instead.';

  const gamesBlock = games
    .map(
      (g) =>
        `- ${g.name} | site: ${g.siteUrl} | play: ${g.robloxUrl} | status: ${g.status} | ${g.description}`,
    )
    .join('\n');

  return `Write today's ${slot} Roblox Arena article for ${dateLabel} (pubDate ${dateStamp}).

Angle id: ${angle.id}
Category target: ${angle.category}
Include Rock Paper Switchers naturally: ${angle.includeRps ? 'yes' : 'only if it truly fits'}
Brief: ${angle.promptBrief}

Slot guidance:
- morning: prefer timely Roblox news if headlines are real and relevant; still tie back to fighting / competitive Roblox when honest
- midday: prefer fighting games, battle royale, party-competitive opinions and shortlists with strong takes

Fresh headlines / sources:
${newsBlock}

On-site game catalog (use these links when naming them):
${gamesBlock}

Constraints:
- Body length roughly 600 to 1100 words
- Open with a clear opinionated lede in first person
- Use H2 sections; for listicles give each named game its own heading
- description must be one or two sentences, each at least 6 words, no em dashes
- tags: 3 to 6 short strings
- If using news, ground claims in the headlines without inventing quotes or patch notes you do not have
`;
}

async function callClaude(apiKey, system, user, maxTokens) {
  const res = await fetch(ANTHROPIC_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: user }],
    }),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = payload?.error?.message || JSON.stringify(payload).slice(0, 400);
    throw new Error(`Anthropic API ${res.status}: ${msg}`);
  }

  const text = (payload.content || [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
  if (!text) throw new Error('Anthropic API returned empty content');
  return text;
}

function parseArticleJson(text, angle) {
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  let data;
  try {
    data = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      data = JSON.parse(cleaned.slice(start, end + 1));
    } else {
      throw new Error('Model did not return parseable JSON');
    }
  }

  const category = ['news', 'listicle', 'guide'].includes(data.category)
    ? data.category
    : angle.category || 'guide';
  const tags = Array.isArray(data.tags)
    ? data.tags.map(String).slice(0, 8)
    : ['roblox', 'fighting'];

  const faqs = Array.isArray(data.faqs)
    ? data.faqs
        .map((f) => ({
          question: String(f?.question || '').trim(),
          answer: String(f?.answer || '').trim(),
        }))
        .filter((f) => f.question && f.answer)
        .slice(0, 6)
    : [];

  return {
    title: String(data.title || '').trim(),
    description: String(data.description || '').trim(),
    category,
    tags,
    faqs,
    body: String(data.body || '').trim(),
  };
}

function validateCopy(text) {
  const violations = [];
  if (text.includes('—')) violations.push('Contains em dash (—)');
  for (const word of ['genuinely', 'honestly', 'quietly']) {
    const re = new RegExp(`\\b${word}\\b`, 'i');
    if (re.test(text)) violations.push(`Banned word: ${word}`);
  }
  const negation =
    /\bit['’]s not\b/i.test(text) ||
    /\byou are not\b/i.test(text) ||
    /\bthis is not\b/i.test(text) ||
    /\bnot just\b/i.test(text);
  if (negation) violations.push('Negation framing ("it\'s not" / "not just" / similar)');

  // Strip markdown headings and links for sentence length checks on prose
  const prose = text
    .split('\n')
    .filter((line) => !/^#{1,6}\s/.test(line.trim()))
    .join(' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`]/g, '');

  const sentences = prose
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && /[A-Za-z]/.test(s));

  for (const sentence of sentences) {
    const words = sentence.split(/\s+/).filter(Boolean);
    if (words.length > 0 && words.length < 6) {
      violations.push(`Sentence under 6 words: "${sentence.slice(0, 80)}"`);
      if (violations.length > 12) break;
    }
  }
  return violations;
}
