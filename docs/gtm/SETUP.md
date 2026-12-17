# HuHuHu tracking setup (GTM-TL9F4QBQ)

The site already pushes GA4-standard events to the dataLayer (`frontend/src/lib/dl.js`). `huhuhu-container.json` is a ready GTM container that reads them.

## Events the site sends
view_item_list, select_item, view_item, add_to_cart, remove_from_cart, view_cart, add_to_wishlist, begin_checkout, add_shipping_info, add_payment_info, purchase (once per order, with hashed email/phone and new/returning), search, login, generate_lead (email signup), share (referral WhatsApp), apply_coupon.
The container adds: WhatsApp/phone/email/Instagram clicks, scroll depth 25/50/75/90.

## Steps (about 20 minutes)
1. **GA4**: analytics.google.com -> create a property (India, INR) -> Web stream huhuhu.in -> copy the Measurement ID (G-...).
2. **Meta Pixel**: Meta Events Manager -> create a pixel -> copy the ID. (Optional: Google Ads conversion ID + purchase label, Clarity project ID from clarity.microsoft.com.)
3. **GTM**: Admin -> Import Container -> `huhuhu-container.json` -> workspace "Existing" -> Merge, rename conflicting.
4. Open Variables and replace the 5 `Const - ...` values (GA4 ID, Pixel ID, Ads ID/label, Clarity ID). Leave a tag unused by pausing it if you skip that platform.
5. **Preview** (Tag Assistant) on huhuhu.in: add to bag, go to checkout, check each event fires; then **Submit/Publish**.
6. In GA4 -> Admin -> Events, mark **purchase**, **generate_lead**, **begin_checkout** as key events. Link GA4 to Google Ads and Search Console (Admin -> Product links).
7. Verify purchase in GA4 DebugView with a test order; the `transaction_id` is the order number, so refunds can be matched later.

## Notes
- GTM only loads after the page is idle, never on /admin, and not for browsers sending Do Not Track / GPC.
- The container is untested against a live GTM account (no access from here). GTM shows any import problem in the preview step; nothing goes live until you publish.
- If you run ads to India, add a consent banner before running ad pixels (DPDP Act). Consent Mode is not configured.
- Reviews are not a GTM job: use a reviews tool (e.g. Google Customer Reviews or Judge.me) and email buyers 7 days after delivery.
