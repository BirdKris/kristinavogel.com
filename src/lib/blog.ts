import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'blog'>;

/** Published articles, newest first. Drafts are only included in the dev server. */
export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('blog', ({ data }) => import.meta.env.DEV || !data.draft);
  // Same date: alphabetical by slug, so the order is stable.
  return posts.sort((a, b) => b.data.date.localeCompare(a.data.date) || a.id.localeCompare(b.id));
}

/** URL path of an article, e.g. "/blog-new-work" (same scheme as the original site). */
export const postPath = (post: Post) => `/blog-${post.id}`;

/** "2026-12-04" → "04.12.26" */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return `${day}.${month}.${year.slice(2)}`;
}

/** Meta line above an article, e.g. "Gespräch · Interview · 18.05.25". */
export function metaLine(post: Post): string {
  const draft = import.meta.env.DEV && post.data.draft ? 'Entwurf' : undefined;
  return [draft, post.data.category?.trim(), formatDate(post.data.date)].filter(Boolean).join(' · ');
}

/** Teaser text on the overview: the excerpt, or the description as fallback. */
export const excerptOf = (post: Post) => post.data.excerpt?.trim() || post.data.description;
