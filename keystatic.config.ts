// Content editor for the blog – only available in the local dev server:
//   npm run dev → http://127.0.0.1:4321/keystatic
// It reads and writes the Markdown files in src/content/blog/ directly (no database).
// The field names must match the schema in src/content.config.ts.
import { collection, config, fields } from '@keystatic/core';

export default config({
  storage: { kind: 'local' },
  ui: {
    brand: { name: 'Kristina Vogel' },
  },
  collections: {
    blog: collection({
      label: 'Blog',
      slugField: 'title',
      // One folder per article: src/content/blog/<slug>/index.md (+ cover image)
      path: 'src/content/blog/*/',
      format: { contentField: 'content' },
      entryLayout: 'content',
      columns: ['title', 'date'],
      schema: {
        title: fields.slug({
          name: { label: 'Title', validation: { isRequired: true } },
          slug: {
            label: 'URL',
            description: 'The article is published at https://www.kristinavogel.com/blog-<URL>',
          },
        }),
        description: fields.text({
          label: 'Description',
          description: 'Meta description for search engines and social media (about 120–160 characters).',
          multiline: true,
          validation: { isRequired: true },
        }),
        excerpt: fields.text({
          label: 'Excerpt',
          description: 'Short text on the blog overview. Leave empty to use the description.',
          multiline: true,
        }),
        date: fields.date({
          label: 'Date',
          defaultValue: { kind: 'today' },
          validation: { isRequired: true },
        }),
        category: fields.text({
          label: 'Category',
          description: 'Optional label in front of the date, e.g. "Gespräch · Interview".',
        }),
        cover: fields.image({
          label: 'Cover image',
          description: 'JPG or PNG, ideally 1600 × 1200 px (landscape). WebP is generated automatically.',
          validation: { isRequired: true },
        }),
        coverAlt: fields.text({
          label: 'Cover image description',
          description: 'What can be seen in the image? Used by screen readers and search engines.',
          validation: { isRequired: true },
        }),
        tags: fields.array(fields.text({ label: 'Tag' }), {
          label: 'Tags',
          itemLabel: (props) => props.value,
        }),
        draft: fields.checkbox({
          label: 'Draft',
          description: 'Drafts are only visible in the dev server and are not published.',
          defaultValue: false,
        }),
        content: fields.markdoc({
          label: 'Content',
          extension: 'md',
          options: {
            heading: [2, 3],
            image: false,
            table: false,
            code: false,
            codeBlock: false,
            strikethrough: false,
            divider: false,
          },
        }),
      },
    }),
  },
});
