# Marketing site

Next.js (App Router), TypeScript, Tailwind. No animation library. Not live: every page is `noindex`, the form sends nothing, and there are no legal pages yet.

```bash
npm ci
npm run dev        # http://localhost:3000
npm run build && npm start
```

## Renaming
The name is the placeholder `BRANDNAME`. Replace it in two files, `lib/brand.ts` and `public/demo-tool/brand.js`, then retake the screens (below), because they show the name.

## Hero
`/hero-options` shows three photos and one product-shot version. Pick one with `HERO` in `components/hero.tsx`, then delete that page.
Photos (Pexels licence): A spray 10873814, B bottle 34036480, C wrist 4154204, at `https://www.pexels.com/photo/<id>/`.

## Demo
`public/demo-tool/` is the real tool on a made-up retailer. Nothing in it comes from a real one.
- `tools/demo/generate.py` writes its data from a seed.
- `tools/demo/shots.mjs` retakes the screens in `public/img/shots/`.

Never put a real retailer's name or figures here: this repository is public.

## Before going live
1. Name, legal entity, then imprint, privacy, terms and sub-processors.
2. Connect the form (`components/contact.tsx`).
3. Founder's note on `/about` is a draft to rewrite.
4. Remove the two `noindex` settings (`app/layout.tsx`, `next.config.ts`) and `public/robots.txt`.

On Vercel, set the project's root directory to `site`.
