// Sätteri HAST plugin that turns plain Markdown blog articles into exactly the HTML
// that global.css expects, so authors only have to write simple Markdown:
//
//   > Quote                  → <blockquote class="article-quote">Quote</blockquote>
//   ## Quellen + paragraphs  → the paragraphs below get class="source"
//   [Text](https://…)        → external links open in a new tab (target="_blank" rel="noopener")

const OWN_HOSTS = new Set(['www.kristinavogel.com', 'kristinavogel.com']);
/** Heading text (lower case) that starts the sources section of an article. */
const SOURCES_HEADING = 'quellen';
const HEADINGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

/** @param {unknown} href */
function isExternal(href) {
  if (typeof href !== 'string' || !/^https?:\/\//i.test(href)) return false;
  try {
    return !OWN_HOSTS.has(new URL(href).hostname);
  } catch {
    return false;
  }
}

/** @param {any} node @param {string} className */
function withClass(node, className) {
  const existing = node.properties?.className ?? [];
  return [...(Array.isArray(existing) ? existing : [existing]), className];
}

/**
 * Factory: Sätteri calls it once per document, so the "inside sources" state is per article.
 * @type {import('satteri').HastPluginEntry}
 */
export const articleMarkup = () => {
  let inSources = false;

  return {
    name: 'article-markup',
    element: {
      filter: ['a', 'blockquote', 'p', ...HEADINGS],
      visit(node, ctx) {
        const parent = ctx.parent(node);

        if (node.tagName === 'a') {
          if (isExternal(node.properties?.href)) {
            ctx.setProperty(node, 'target', '_blank');
            ctx.setProperty(node, 'rel', ['noopener']);
          }
          return;
        }

        if (node.tagName === 'blockquote') {
          ctx.setProperty(node, 'className', withClass(node, 'article-quote'));
          return;
        }

        if (HEADINGS.includes(node.tagName)) {
          if (parent?.type === 'root') {
            inSources = node.tagName === 'h2' && ctx.textContent(node).trim().toLowerCase() === SOURCES_HEADING;
          }
          return;
        }

        // <p>
        if (parent?.type === 'root' && inSources) {
          ctx.setProperty(node, 'className', withClass(node, 'source'));
        } else if (parent?.type === 'element' && parent.tagName === 'blockquote') {
          // A quote with a single paragraph is unwrapped: <blockquote>text</blockquote>
          const elements = parent.children.filter((child) => child.type === 'element');
          if (elements.length === 1) ctx.replaceNode(node, [...node.children]);
        }
      },
    },
  };
};
