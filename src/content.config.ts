import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob, file } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    categories: z.array(z.enum(['Research', 'Notes', 'Life'])).default(['Notes']),
    tags: z.array(z.string()).default([]),
    description: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

const projects = defineCollection({
  loader: file('src/data/projects.yaml'),
  schema: z.object({
    id: z.string(),
    title: z.string(),
    tagline: z.string().optional(),
    description: z.string(),
    category: z.string(),
    year: z.string().optional(),
    status: z.string().optional(),
    featured: z.boolean().default(false),
    tags: z.array(z.string()).default([]),
    highlights: z.array(z.string()).optional(),
    links: z
      .object({
        github: z.url().optional(),
        demo: z.url().optional(),
        paper: z.url().optional(),
      })
      .optional(),
  }),
});

const timeline = defineCollection({
  loader: file('src/data/timeline.yaml'),
  schema: z.object({
    id: z.string(),
    date: z.string(),
    tag: z.string().optional(),
    content: z.string(),
  }),
});

export const collections = { posts, projects, timeline };
