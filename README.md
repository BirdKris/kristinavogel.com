# kristinavogel.com

Website of Kristina Vogel, built with [Astro 7](https://astro.build).

- All pages are prerendered to static HTML at build time.
- A small Node server (`@astrojs/node`) serves them and handles the contact form.
- Production runs as a single Docker container behind Caddy, updated by Watchtower.
- Blog articles are Markdown files in the repository. There is no database.

## Quick start

Requires Node 26 (see `.nvmrc`).

```sh
npm ci
npm run dev        # http://127.0.0.1:4321
```

| Command           | What it does                                                            |
| ----------------- | ----------------------------------------------------------------------- |
| `npm run dev`     | Dev server with live reload and the blog editor at `/keystatic`         |
| `npm run build`   | Type check (`astro check`) and production build into `dist/`            |
| `npm run preview` | Runs the production build locally; reads `.env` if present              |
| `npm start`       | Runs the production build; this is what the container does              |

If the dev server runs in the background, `npx astro dev status`, `npx astro dev logs` and `npx astro dev stop` control it. To run the preview while the dev server is running, give it another port: `PORT=4322 npm run preview`.

## Adding a blog article

Each article is a folder in `src/content/blog/`. The folder name becomes the URL:

```
src/content/blog/new-work/
├── index.md     → https://www.kristinavogel.com/blog-new-work
└── cover.jpg    cover image (any name; JPG, PNG or WebP)
```

The site creates the WebP versions and sizes of the cover image itself, so upload the original. About 1600 px wide is plenty.

### With the editor (recommended)

1. Run `npm run dev` and open <http://127.0.0.1:4321/keystatic>.
2. Choose **Blog → Add**. Fill in the fields, upload the cover image and write the text.
3. Click **Create** or **Save**. Keystatic writes the files into `src/content/blog/<url>/`, and the article shows up immediately at `http://127.0.0.1:4321/blog-<url>`.
4. Commit the new folder and publish it (see [Publishing](#publishing)).

The editor exists only in the local dev server. It is not part of the build and never reaches the server.

### By hand

Create the folder, put the cover image in it and write `index.md`:

```md
---
title: Wie viel Sinn muss Arbeit haben?
description: One or two sentences for search engines and link previews.
excerpt: Optional teaser for the blog overview (default: description).
date: 2026-12-04
category: Gespräch · Interview   # optional
cover: cover.jpg
coverAlt: Description of the cover image for screen readers
tags:
  - New Work
  - Sinn
draft: false
---

The article text in Markdown …

> A quotation becomes a highlighted quote block.

## Quellen

Every paragraph after the heading "Quellen" is styled as a source reference.
```

### Writing rules

- **Headings:** use `##` and `###` for headings in the text. The page title (`#`) comes from `title`.
- **Sources:** put sources under a `## Quellen` heading. Every paragraph after it gets the small source style.
- **Links:** links to other websites open in a new tab automatically.
- **Gender star:** write `\*` instead of `*`, e.g. `Lehrer\*innen`. A bare `*` starts italic text in Markdown.
- **Order:** the blog overview and the sitemap sort articles by `date`, newest first.
- **Drafts:** articles with `draft: true` appear only in the dev server, marked "Entwurf". They are left out of the build and the sitemap.
- **URLs:** don't rename an article's folder after publishing. That changes its URL and breaks existing links.

## Contact form

The form on `/kontakt` is sent to the Node server and from there by email over SMTP.

- **With JavaScript:** `src/scripts/main.js` posts the form to `/api/contact` and shows the result below the form.
- **Without JavaScript:** the browser posts to `/contact/send` and gets a result page.

The logic for both paths lives in `src/lib/contact.ts`.

### Configuration

Set these environment variables in `.env` (copy `.env.example`):

| Variable       | Required | Meaning                                                                                       |
| -------------- | -------- | --------------------------------------------------------------------------------------------- |
| `SMTP_URL`     | yes      | e.g. `smtps://user%40example.com:password@smtp.example.com:465` (465 = TLS, 587 = STARTTLS)   |
| `CONTACT_TO`   | no       | Recipient. Default: `hello@kristinavogel.com`                                                 |
| `CONTACT_FROM` | no       | Sender address. Default: the SMTP user name if it is an email address, otherwise `CONTACT_TO` |

- **Special characters in the URL:** user name and password must be URL-encoded (`@` → `%40`, `:` → `%3A`, `/` → `%2F`). To encode a value, run `node -p 'encodeURIComponent("p@ss:word")'`.
- **Replies:** each message has the visitor's address as Reply-To, so you can answer directly.
- **Without `SMTP_URL`:** the dev server prints messages to the terminal instead of sending them. In production the form answers with an error message, and the server log says `SMTP_URL is not set`.

### Spam protection

- **Honeypot field:** a hidden field that only bots fill in. Such messages are silently discarded.
- **Rate limit:** at most 5 messages per IP address in 15 minutes.
- **Origin check:** Astro rejects form posts from other websites.

## Publishing

### Branches (GitFlow)

- `main`: what runs on the server. Every push builds the Docker image `:latest`.
- `develop`: integration branch. Every push builds the image `:develop`.
- `feature/<name>`: new work. Branch off `develop` and merge back into `develop`.
- `release/<version>`, `hotfix/<version>`: see below.

A typical blog article:

```sh
git switch develop && git pull
git switch -c feature/blog-<url>
# write the article, check it in the dev server
git add src/content/blog/<url> && git commit -m "Add blog article: <title>"
git switch develop && git merge --no-ff feature/blog-<url>
```

To make a release:

```sh
git switch -c release/1.1.0 develop
# bump "version" in package.json, final checks
git switch main && git merge --no-ff release/1.1.0
git tag -a v1.1.0 -m "Release 1.1.0"
git switch develop && git merge --no-ff release/1.1.0
git branch -d release/1.1.0
git push origin main develop --follow-tags
```

A hotfix works the same way, but it branches off `main` (`hotfix/1.1.1`) and is merged into both `main` and `develop`.

### Docker image

`.github/workflows/docker.yml` builds the image for `linux/amd64` and `linux/arm64` and pushes it to the GitHub Container Registry:

| Trigger           | Image tags                                   |
| ----------------- | -------------------------------------------- |
| push to `main`    | `ghcr.io/birdkris/kristinavogel.com:latest`  |
| push to `develop` | `ghcr.io/birdkris/kristinavogel.com:develop` |
| tag `v1.2.3`      | `…:1.2.3`, `…:1.2`                           |
| pull request      | built only, not pushed                       |

To build it yourself: `docker build -t kristinavogel.com .`

### Server

The server runs [caddy-docker-proxy](https://github.com/lucaslorentz/caddy-docker-proxy) and Watchtower for all its sites. The website joins them through the labels in `docker-compose.yml`, so there is no Caddyfile to edit.

The container listens on port 4321, runs as an unprivileged user and stores nothing.

1. **Container:** copy `docker-compose.yml` to a folder of its own on the server, e.g. `~/kristinavogel.com/`. Put a `.env` with the variables from [Configuration](#configuration) next to it.
2. **DNS:** point `kristinavogel.com` and `www.kristinavogel.com` to the server (A record, and AAAA if the server has IPv6). `www` must no longer be a CNAME to another host.
3. **Start:** run `docker compose up -d` in that folder. Caddy reads the labels, gets the TLS certificates and serves the site.
4. **Updates:** Watchtower picks up every new `:latest` image within 5 minutes. A new image is built after each merge into `main` and takes about 3 minutes.

Start the container only after the DNS change. Before that, Caddy can't get the certificates and keeps retrying.

| Label                                         | Effect                                                                  |
| --------------------------------------------- | ----------------------------------------------------------------------- |
| `caddy_0=www.kristinavogel.com`               | Caddy serves this domain and gets its certificate                       |
| `caddy_0.reverse_proxy={{upstreams 4321}}`    | Forwards requests to the container on port 4321                         |
| `caddy_0.encode=zstd gzip`                    | Compresses responses                                                    |
| `caddy_1=kristinavogel.com`, `caddy_1.redir`  | Redirects `kristinavogel.com` to `https://www.kristinavogel.com`        |
| `caddy_ingress_network`                       | The Docker network over which Caddy reaches the container               |
| `com.centurylinklabs.watchtower.enable=true`  | Watchtower runs with `--label-enable` and updates only labelled containers |

Optional settings in the `.env` next to `docker-compose.yml`:

- `CADDY_NETWORK`: name of the proxy's Docker network, if it isn't `caddy`.
- `APP_IMAGE`: another image, e.g. `ghcr.io/birdkris/kristinavogel.com:develop` to try out the `develop` branch.

The image on ghcr.io is public, so the server and Watchtower don't need a login to pull it.

Astro trusts the proxy headers (`X-Forwarded-Proto/-Host/-For`) only for `www.kristinavogel.com` and `kristinavogel.com`. The setting is `security.allowedDomains` in `astro.config.mjs`. Add any new domain there.

## Project structure

```
src/
├── components/        Header, footer, contact form, images …
├── content/blog/      Blog articles (one folder per article)
├── content.config.ts  Schema of the article frontmatter
├── layouts/           Page frame (head, header, footer)
├── lib/               Blog helpers, contact form backend, Markdown plugin
├── pages/             One file per URL (German file names = German URLs)
├── scripts/main.js    Menu, contact form, "Mein Weg" animation
└── styles/global.css  All styles
public/                Fonts, images, favicon, robots.txt (copied as is)
keystatic.config.ts    Blog editor (dev server only)
docker-compose.yml     Container setup for the server (Caddy labels, Watchtower)
```

## Open points

- **Datenschutzerklärung:** optionally, mention that the server keeps the IP address of form senders in memory for up to 15 minutes (spam protection).
- **Data processing agreements:** sign an Auftragsverarbeitungsvertrag with Contabo (hosting) and Open-Xchange (e-mail), the processors named in the Datenschutzerklärung.
