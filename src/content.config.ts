import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob, file } from 'astro/loaders';

const emptyToUndefined = (val: unknown) =>
  val === '' || val === null ? undefined : val;

const nullToUndefined = (val: unknown) => (val === null ? undefined : val);

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());
const optionalUrl = z.preprocess(emptyToUndefined, z.url().optional());
const optionalRating = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? undefined : Number(val)),
  z.number().int().min(1).max(5).optional()
);

const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    categories: z.array(z.enum(['Research', 'Notes', 'Life'])).default(['Notes']),
    tags: z.array(z.string()).default([]),
    description: optionalString,
    draft: z.boolean().default(false),
  }),
});

const projects = defineCollection({
  loader: file('src/data/projects.yaml'),
  schema: z.object({
    id: z.string(),
    title: z.string(),
    tagline: optionalString,
    description: z.string(),
    category: z.string(),
    year: optionalString,
    status: optionalString,
    featured: z.boolean().default(false),
    tags: z.array(z.string()).default([]),
    highlights: z.preprocess(nullToUndefined, z.array(z.string()).optional()),
    links: z.preprocess(
      nullToUndefined,
      z
        .object({
          github: optionalUrl,
          demo: optionalUrl,
          paper: optionalUrl,
        })
        .optional()
    ),
  }),
});

const timeline = defineCollection({
  loader: file('src/data/timeline.yaml'),
  schema: z.object({
    id: z.string(),
    date: z.string(),
    tag: optionalString,
    content: z.string(),
  }),
});

const media = defineCollection({
  loader: file('src/data/media.yaml'),
  schema: z.object({
    id: z.string(),
    title: z.string(),
    creator: optionalString,
    type: z.enum(['book', 'screen', 'game', 'music']),
    status: z.enum(['in-progress', 'done', 'wishlist']).default('done'),
    rating: optionalRating,
    date: optionalString,
    cover: optionalString,
    note: optionalString,
    tags: z.preprocess(nullToUndefined, z.array(z.string()).default([])),
    reviewUrl: optionalString,
    link: optionalUrl,
  }),
});

export const collections = { posts, projects, timeline, media };
