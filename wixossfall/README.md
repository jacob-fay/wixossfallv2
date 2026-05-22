# WIXOSS Fall v2

React + TypeScript app for browsing WIXOSS cards with shareable card URLs and URL-persisted search filters.

## Features

- Shareable card detail pages via `/card/:slug`
- Search/filter/sort/pagination state persisted in URL query params
- Main-page hover tooltip showing card text
- Image source abstraction:
  - default: external URL from card data
  - optional: Cloudflare-hosted URL pattern via env config
- Pre-generated frontend dataset from `Wixoss TCG.xml`

## Scripts

- `npm run dev` - start local dev server
- `npm run lint` - run ESLint
- `npm run build` - typecheck + production build

## Card data generation

`xmlToJson.py` converts `Wixoss TCG.xml` into `public/cards.json`.

Run:

```bash
python3 xmlToJson.py
```

Generated card records include stable `id`, `slug`, search fields, and image metadata.

## Image source configuration

Optional environment variables:

- `VITE_IMAGE_SOURCE=external|cloudflare` (default: `external`)
- `VITE_CLOUDFLARE_IMAGE_BASE=https://your-cloudflare-base-url`

When `VITE_IMAGE_SOURCE=cloudflare`, image URLs are resolved as:

`{VITE_CLOUDFLARE_IMAGE_BASE}/{image.fileName}`

## Cloudflare Pages routing

`public/_redirects` contains SPA fallback:

```txt
/* /index.html 200
```

This enables direct refresh/navigation for routes like `/card/:slug`.
