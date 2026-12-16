# HuHuHu storefront + admin (React)

## Run locally
```bash
cd frontend
yarn install
cp .env.example .env   # REACT_APP_BACKEND_URL=http://localhost:8001
yarn start
```

## Deploy on Vercel
1. Import the GitHub repo in Vercel and set **Root directory** to `frontend`.
2. Framework preset: *Create React App*. Build command `yarn build`, output `build`.
3. Environment variable: `REACT_APP_BACKEND_URL=https://YOUR-RENDER-SERVICE.onrender.com`.
4. In `vercel.json`, replace `api.huhuhu.in` with your API address (2 places). This serves `/sitemap.xml`, `/robots.txt` and `/llms.txt` from your live data on your own domain.
5. Add your domain (e.g. `huhuhu.in`) in Vercel → Domains, then put it in the backend's `CORS_ORIGINS` and `SITE_URL`.
6. Submit `https://huhuhu.in/sitemap.xml` in Google Search Console.

## What's editable in the admin (no code changes)
Products, photos, stock, collections, combos, coupons, festival campaigns and themes, Instagram feed, the main menu, socials (Instagram, LinkedIn), footer text, home tiles, scrolling meme words, FAQs, policy pages, blog posts, GTM ID, shipping fee and free-shipping amount, team roles.

## Notes
- `craco.config.js` only sets the `@` import alias; it needs no other setup.
- Mobile-first layout tested at 375–430 px (iPhone 11 → 16 Pro Max), tablets and desktop. Safe-area insets are respected on notched iPhones.
