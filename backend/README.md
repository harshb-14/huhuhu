# HuHuHu backend (FastAPI + MongoDB)

The API for the store and admin. Every route is under `/api`. All config comes from environment variables; nothing is hard-coded.

## Run locally
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in the values
uvicorn server:app --reload --port 8001
```
On first start the server creates indexes and inserts starter data once: products, collections, coupons, festival campaigns, site content (menu, FAQs, policies, home tiles) and 6 blog posts. It never overwrites anything you edit in the admin.

## Layout
```
server.py              app setup, middleware, first-run seeding
clerk_auth.py          Clerk session verification (+ optional proxy)
huhu/auth.py           roles: owner > admin > staff > member, team invites
huhu/models.py         request validation (pydantic)
huhu/routers/          store, orders, carts (+ crons), engage, cms (content + blog),
                       admin, admin_growth, admin_insights, admin_emails
huhu/services/         payments (Razorpay), shiprocket, media (Cloudinary), invoice (PDF),
                       email + templates + notify, campaigns
huhu/seed.py, media_seed.py, content_seed.py   first-run data only
```

## Deploy on Render (Web Service)
1. **Database: MongoDB Atlas (free M0).** Create a cluster, add a database user, allow network access `0.0.0.0/0`, and copy the `mongodb+srv://...` link into `MONGO_URL`.
2. In Render, create a **Web Service** from your GitHub repo:
   - Root directory: `backend`
   - Build command: `pip install -r requirements.txt`
   - Start command: `uvicorn server:app --host 0.0.0.0 --port $PORT --proxy-headers`
   - Health check path: `/api/`
3. Add every variable from `.env.example` in **Environment**:

| Variable | What it is |
|---|---|
| `MONGO_URL`, `DB_NAME` | Atlas connection link and database name |
| `CORS_ORIGINS` | Your store domains, comma separated (e.g. `https://huhuhu.in,https://www.huhuhu.in`) |
| `SITE_URL` | Your store's public address. Used in emails, sitemap, robots and llms.txt |
| `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | From your own Clerk app (see below). `CLERK_PROXY=0` |
| `ADMIN_EMAIL` | The owner's email(s). They become **owner** on first verified sign-in |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Razorpay dashboard → API keys / Webhooks (`/api/payments/razorpay/webhook`) |
| `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_PICKUP_LOCATION` | Shiprocket API user and pickup name |
| `CLOUDINARY_*` | Product photos (admin uploads) and private ticket photos |
| `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `EMAIL_REPLY_TO` | Order emails via Resend (free 3,000/month). `EMAIL_FROM` must be on a domain verified in Resend. Replies go to `EMAIL_REPLY_TO` |
| `WEBHOOK_CRON_SECRET` | Any long random string; protects the cron endpoints |
| `ENABLE_DOCS` | Leave unset in production; set to `1` only to expose `/api/docs` |

4. **Scheduled jobs** run from GitHub Actions ([.github/workflows/cron.yml](../.github/workflows/cron.yml)), which is free. In the GitHub repo add secrets `BACKEND_URL` (your API address, no trailing slash) and `WEBHOOK_CRON_SECRET` (same value as on Render).
5. **Move the photos off the old host (once).** With the production env loaded: `python scripts/migrate_images.py --dry-run`, then without the flag. It uploads every old image to Cloudinary and rewrites the URLs in the database.

The free Render instance sleeps after 15 minutes idle; the 10-minute job above keeps it mostly awake. A paid instance (about $7/month) removes cold starts entirely.

## Sign-in (Clerk) when self-hosting
1. Create an app at clerk.com. Turn on **Email** and **Google**.
2. For **phone sign-in**, turn on *Phone number* under User & Authentication (SMS to India may need a paid Clerk plan). Customers who signed up with Google add their phone under *Manage account*; after that, Google or phone opens the **same account**.
3. Add your domain in Clerk (Domains), copy the live keys into Render, and set `CLERK_PROXY=0`.

## Roles
- **owner**: everything, including adding/removing admins and other owners.
- **admin**: everything except managing admins/owners.
- **staff**: orders and stock only.
Add people in Admin → Team & users with their email. If they haven't signed up yet, the role is applied on their first verified sign-in.
