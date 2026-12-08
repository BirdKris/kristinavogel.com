// sitemap.xml, generated at build time: main pages, then all articles (newest first),
// then the legal pages – the same order as the original site.
import type { APIRoute } from 'astro';
import { getPosts, postPath } from '../lib/blog';

const MAIN_PAGES = ['/', '/ueber-mich', '/leistungen', '/blog', '/kontakt'];
const LEGAL_PAGES = ['/impressum', '/datenschutz'];

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts();
  const paths = [...MAIN_PAGES, ...posts.filter((post) => !post.data.draft).map(postPath), ...LEGAL_PAGES];
  const urls = paths.map((path) => `  <url><loc>${new URL(path, site).href}</loc></url>`);
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
