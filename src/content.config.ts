import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const faqItem = z.object({
  question: z.string(),
  answer: z.string(),
});

const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    category: z.enum(['news', 'listicle', 'guide']),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
    faqs: z.array(faqItem).default([]),
  }),
});

const games = defineCollection({
  loader: glob({ base: './src/content/games', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    name: z.string(),
    description: z.string(),
    robloxUrl: z.string().url().optional(),
    genre: z.array(z.string()).default([]),
    status: z.enum(['new', 'trending', 'classic']),
    whyPlay: z.array(z.string()).default([]),
    relatedTags: z.array(z.string()).default([]),
    featured: z.boolean().default(false),
    order: z.number().default(100),
  }),
});

export const collections = { blog, games };
