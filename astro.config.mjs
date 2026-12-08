// @ts-check
import { defineConfig, envField } from 'astro/config';
import node from '@astrojs/node';
import { satteri } from '@astrojs/markdown-satteri';
import { articleMarkup } from './src/lib/article-markup.mjs';

const SITE = 'https://www.kristinavogel.com';

// The content editor (Keystatic at /keystatic) only exists in the local dev server.
// It is not part of the build and therefore never ends up in the Docker image.
const isDevServer = process.argv.includes('dev');

async function devIntegrations() {
  if (!isDevServer) return [];
  const [{ default: react }, { default: keystatic }] = await Promise.all([
    import('@astrojs/react'),
    import('@keystatic/astro'),
  ]);
  return [react(), keystatic()];
}

export default defineConfig({
  site: SITE,

  // Every page is prerendered at build time. Only the contact form endpoints
  // (src/pages/api/contact.ts, src/pages/contact/send.astro) run on the Node server.
  output: 'static',
  adapter: node({ mode: 'standalone' }),

  // Clean URLs as on the original site: /ueber-mich, /blog-new-work …
  trailingSlash: 'never',
  // No sessions needed – keeps the container free of session files on disk.
  session: false,
  build: { format: 'file' },
  // Lossless minification. The default ('jsx') drops line-break whitespace between elements,
  // which can glue inline elements together (e.g. two links on separate source lines).
  compressHTML: true,

  // Behind the Caddy proxy: trust X-Forwarded-Host/-Proto/-For only for our own domain.
  security: {
    allowedDomains: [
      { hostname: new URL(SITE).hostname, protocol: 'https' },
      { hostname: 'kristinavogel.com', protocol: 'https' },
    ],
  },

  // Read at runtime from the environment (.env or docker compose), not at build time.
  env: {
    schema: {
      SMTP_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      CONTACT_TO: envField.string({ context: 'server', access: 'secret', default: 'hello@kristinavogel.com' }),
      CONTACT_FROM: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },

  markdown: {
    processor: satteri({
      hastPlugins: [articleMarkup],
      // Keep the text exactly as written (no automatic curly quotes or dashes).
      features: { smartPunctuation: false },
    }),
  },

  integrations: await devIntegrations(),
});
