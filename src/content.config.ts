import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * Blog: one folder per article.
 *
 *   src/content/blog/<slug>/index.md   → https://www.kristinavogel.com/blog-<slug>
 *   src/content/blog/<slug>/cover.jpg  → cover image (WebP is generated automatically at build time)
 *
 * The easiest way to add an article is the content editor in the dev server:
 * `npm run dev` → http://127.0.0.1:4321/keystatic (see README).
 */
const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '*/index.md' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().min(1),
      /** Meta description for search engines and social media. */
      description: z.string().min(1),
      /** Short text on the blog overview. Empty = description. */
      excerpt: z.string().optional(),
      /** Publication date, e.g. 2026-12-04. */
      date: z
        .union([z.date(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')])
        .transform((value) => (typeof value === 'string' ? value : value.toISOString().slice(0, 10))),
      /** Optional label in front of the date, e.g. "Gespräch · Interview". */
      category: z.string().optional(),
      /** File name of the cover image inside the article folder. */
      cover: z.preprocess(
        (value) => (typeof value === 'string' && !/^(\.{1,2}\/|\/)/.test(value) ? `./${value}` : value),
        image(),
      ),
      /** Image description for screen readers and search engines. */
      coverAlt: z.string().min(1),
      tags: z.array(z.string()).default([]),
      /** Drafts are only visible in the dev server and are never published. */
      draft: z.boolean().default(false),
    }),
});

export const collections = { blog };
