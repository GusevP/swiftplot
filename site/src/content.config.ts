import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const guides = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/guides' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    llms: z.string().optional(),
    order: z.number(),
  }),
});

const stories = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/stories' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    llms: z.string().optional(),
    order: z.number(),
    credit: z.string(),
  }),
});

export const collections = { guides, stories };
