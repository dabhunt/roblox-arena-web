#!/usr/bin/env node
/**
 * Rule-based daily blog generator.
 * Writes one Markdown post under src/content/blog/ and exits 0.
 * Skips if today's slug already exists (exit 0) so the Action stays green.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const topicsPath = join(root, 'content/topics.json');
const blogDir = join(root, 'src/content/blog');

const now = new Date();
const yyyy = now.getUTCFullYear();
const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
const dd = String(now.getUTCDate()).padStart(2, '0');
const dateStamp = `${yyyy}-${mm}-${dd}`;
const dateLabel = now.toLocaleDateString('en-US', {
  timeZone: 'UTC',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const { rotation } = JSON.parse(readFileSync(topicsPath, 'utf8'));
// Day-of-year style index so the rotation is stable per calendar day.
const start = Date.UTC(yyyy, 0, 0);
const dayOfYear = Math.floor((Date.UTC(yyyy, now.getUTCMonth(), now.getUTCDate()) - start) / 86400000);
const topic = rotation[dayOfYear % rotation.length];

const slug = `${dateStamp}-${topic.id}`;
const outPath = join(blogDir, `${slug}.md`);

if (existsSync(outPath)) {
  console.log(`Skip: ${slug}.md already exists`);
  process.exit(0);
}

const title = topic.titleTemplate.replaceAll('{{dateLabel}}', dateLabel);
const body = topic.sections
  .map((s) => `## ${s.heading}\n\n${s.body}`)
  .join('\n\n');

const frontmatter = `---
title: ${JSON.stringify(title)}
description: ${JSON.stringify(topic.description)}
pubDate: ${dateStamp}
tags:
${topic.tags.map((t) => `  - ${t}`).join('\n')}
category: ${topic.category}
featured: false
---

${body}
`;

mkdirSync(blogDir, { recursive: true });
writeFileSync(outPath, frontmatter, 'utf8');
console.log(`Wrote ${outPath}`);
console.log(
  JSON.stringify(
    {
      slug,
      title,
      category: topic.category,
      includeRps: topic.includeRps,
    },
    null,
    2,
  ),
);
