"""First-run defaults for admin-editable content (site, FAQs, policies, blog). Only inserted when missing."""

SITE = {
    "tagline": "Beyond Trends. Every Outfit Tells a Story.",
    "about": "Printed hoodies, oversized tees & sweatpants designed in India for Gen Z who'd rather stand out than fit in.",
    "socials": {"instagram": "https://www.instagram.com/huhuhu.fashion/", "linkedin": "https://www.linkedin.com/company/huhuhu-fashion"},
    "nav": [{"label": "Trending", "to": "/shop?tag=trending"}, {"label": "Build Your Fit", "to": "/fit-builder"}, {"label": "Hoodies", "to": "/shop?category=hoodies"}, {"label": "T-Shirts", "to": "/shop?category=tees"}, {"label": "Sweatpants", "to": "/shop?category=sweatpants"}, {"label": "Memes", "to": "/collections/hinglish-humour"}],
    "marquee": ["KAL SE PAKKA", "KALESHI", "AURA FARMING", "HORN OK PLEASE", "RED FLAG CERTIFIED", "WORKS ON MY MACHINE"],
    "support_hours": "10am–8pm, Mon–Sat",
    "tiles": [
        {"title": "Hoodies", "sub": "Heavy, warm, back-print hero", "to": "/shop?category=hoodies", "image": "https://images.unsplash.com/photo-1623517621912-b03b457ddbbb?w=900&q=70"},
        {"title": "Oversized Tees", "sub": "Thick cotton, never see-through", "to": "/shop?category=tees", "image": "https://images.unsplash.com/photo-1589902860314-e910697dea18?w=900&q=70"},
        {"title": "Sweatpants", "sub": "Relaxed, heavy, made to match", "to": "/shop?category=sweatpants", "image": "https://images.unsplash.com/photo-1618453292507-4959ece6429e?w=900&q=70"},
    ],
}

FAQS = [
    {"q": "Which size should I order for the baggy look?", "a": "Your usual size. Our tees and hoodies are already cut oversized with dropped shoulders, and the sweatpants are relaxed and baggy. Want it cleaner? Go one size down. Still unsure? Tap 'Find my size' on any product, 3 taps and done."},
    {"q": "Will the tee go see-through or shrink after a few washes?", "a": "No. The cotton is thick, pre-washed so it doesn't shrink, and the print is screen-printed so it won't crack or peel. Wash inside-out in cold water and it stays new."},
    {"q": "When will my order reach me?", "a": "We pack within 24 hours. Metro cities get it in 2-4 days, the rest of India in 4-7 days. You get a tracking link by email the moment it ships."},
    {"q": "Is Cash on Delivery available?", "a": "Not right now. Every order is prepaid via UPI, cards, netbanking or wallets, secured by Razorpay. That keeps prices low and your parcel moving faster."},
    {"q": "Size not right? Can I exchange?", "a": "Yes. Tension-free exchange within 7 days of delivery, or a return for store credit or refund. Tags on, unwashed. Just reply to your order email."},
    {"q": "How do combo offers work?", "a": "Mix designs and sizes and the best combo price applies automatically in your bag. Live combos are shown on the home page and in your bag."},
    {"q": "How do I track my order?", "a": "Go to Track order and enter your order number and phone. Signed in? It's all in My Orders, with your GST invoice to download."},
    {"q": "Are your designs original?", "a": "100%. Every design is drawn in-house. No film dialogues, celebrity faces or licensed characters, just Indian internet culture made wearable."},
]

POLICIES = [
    {"slug": "shipping", "title": "Shipping policy", "items": [
        {"q": "Where do you deliver?", "a": "Across India, to every serviceable pin code of our courier partners."},
        {"q": "How fast?", "a": "Orders are packed within 24 hours (Mon–Sat). Metros: 2–4 working days. Rest of India: 4–7 working days. Remote areas can take a little longer."},
        {"q": "Shipping charges", "a": "Free delivery above the free-shipping amount shown in your bag. Below that, a flat fee shown before you pay."},
        {"q": "Tracking", "a": "You get a tracking link by email as soon as your parcel ships, plus emails when it's out for delivery and delivered."},
        {"q": "Payment", "a": "All orders are prepaid (UPI, cards, netbanking, wallets) through Razorpay. Cash on Delivery isn't available right now."},
    ]},
    {"slug": "returns", "title": "Tension-free exchange & returns", "items": [
        {"q": "Tension-free exchange", "a": "Size not right? Request an exchange within 7 days of delivery. We pick up the old one and ship the new size."},
        {"q": "Returns", "a": "Return within 7 days of delivery for store credit, or a refund to your original payment method (5–7 working days after we receive it)."},
        {"q": "Condition", "a": "Unused, unwashed, with tags and original packaging. Gift-wrapped and sale items can be exchanged for size only."},
        {"q": "Damaged or wrong item?", "a": "Write to us within 48 hours of delivery with an unboxing photo or video. We replace it free."},
        {"q": "How to start", "a": "Reply to your order email or write to our support email with your order number. We'll arrange the pickup."},
    ]},
    {"slug": "privacy", "title": "Privacy policy", "items": [
        {"q": "What we collect", "a": "Your name, email, phone and address to deliver orders; anonymous browsing events (pages, products viewed, add to bag) to improve the store."},
        {"q": "Payments", "a": "Card and UPI details are handled by Razorpay. We never see or store them."},
        {"q": "Who we share with", "a": "Only partners needed to serve you: courier, email provider and payment gateway. We never sell your data."},
        {"q": "Marketing", "a": "Order emails are always sent. Offers, drop alerts and bag reminders only go to you if you opt in, and every one has a one-tap unsubscribe link."},
        {"q": "Your rights", "a": "Ask us to view, correct or delete your data any time by emailing support. This follows India's Digital Personal Data Protection Act, 2023."},
    ]},
    {"slug": "terms", "title": "Terms of use", "items": [
        {"q": "Orders", "a": "An order is confirmed once payment succeeds and you receive a confirmation email. We may cancel and fully refund an order if an item goes out of stock or a pricing error occurs."},
        {"q": "Prices", "a": "All prices are in INR and include GST. Combo and coupon rules are shown in the bag before you pay."},
        {"q": "Designs", "a": "All artwork is original and owned by HuHuHu. Please don't reproduce it for commercial use."},
        {"q": "Reviews", "a": "Reviews come from signed-in shoppers. We remove spam or abusive content."},
        {"q": "Disputes", "a": "These terms follow Indian law; courts at our registered city have jurisdiction."},
    ]},
    {"slug": "contact", "title": "Contact us", "items": [
        {"q": "Email", "a": "Write to our support email (below and in the footer). We reply within 24 hours."},
        {"q": "WhatsApp", "a": "Tap the chat button on any page during support hours."},
        {"q": "Grievance officer", "a": "As per the Consumer Protection (E-Commerce) Rules, 2020, complaints are acknowledged within 48 hours and resolved within 30 days."},
    ]},
]

_SRC = "\n\n*Sources: Bain & Company with Flipkart, \"How India Shops Online 2025\"; Fynd Festive Report 2025.*"

POSTS = [
    {"slug": "oversized-tee-size-guide", "title": "Oversized tee size guide: get the baggy look without drowning in it",
     "excerpt": "Your usual size, one down for a cleaner fit. Here's how to read shoulder drop, length and sleeve so the fit looks intentional.",
     "tags": ["size guide", "oversized"], "body": """Oversized is a cut, not a bigger size. Our tees already have dropped shoulders and a wider body, so **order your usual size** for the classic baggy look.

## Quick rules
- **Shoulder seam** should sit 3–6 cm below your actual shoulder. Much lower and it looks borrowed.
- **Length** should end around the hip bone. Past mid-thigh is a dress.
- **Sleeves** land at or just above the elbow.
- **Between sizes?** Go down for a cleaner fit, up only if you want a deliberately slouchy layer.

## Measure once, shop forever
Lay your best-fitting tee flat and measure chest (armpit to armpit) and length (shoulder to hem). Compare with the size chart on any product page, or tap **Find my size** for a 3-question answer.

## Why it matters
Most fashion returns in India are about fit, and slow deliveries make it worse. Getting the size right the first time means you wear it this weekend, not after an exchange."""},
    {"slug": "why-thick-cotton-matters", "title": "Thick cotton vs thin cotton: why your tee goes see-through (and ours won't)",
     "excerpt": "What makes a tee feel premium, hold its shape and keep the print sharp after 30 washes.",
     "tags": ["fabric", "care"], "body": """A cheap tee feels fine on day one. By wash five it's see-through, the collar waves and the print cracks.

## What we use
- **Heavy, combed cotton** that you can feel. It drapes instead of clinging.
- **Pre-washed fabric**, so it doesn't shrink after the first wash.
- **Screen printing** that sits in the fabric rather than on top, so it won't peel.
- **Ribbed collar** that keeps its shape.

## Make it last
1. Wash inside-out in cold water.
2. Skip the dryer; dry in shade.
3. Iron inside-out, never directly on the print.

Do this and the tee stays wearable for years."""},
    {"slug": "style-graphic-hoodie-5-ways", "title": "5 ways to style a graphic hoodie: college, cafe, concert, flight, date",
     "excerpt": "One hoodie, five outfits. Simple combinations that work in Indian weather and on your feed.",
     "tags": ["styling", "hoodies"], "body": """A good graphic hoodie does the talking, so keep everything else simple.

1. **College:** hoodie + straight-fit jeans + white sneakers. Sleeves pushed up.
2. **Cafe:** hoodie over a plain tee, cargo pants, a cap. Let the hem of the tee peek out.
3. **Concert:** black hoodie, black cargos, chunky shoes. The print becomes the statement.
4. **Flight:** hoodie + joggers + slides. Comfortable and photo-ready at arrivals.
5. **Date:** hoodie under an open overshirt, clean denim, minimal jewellery.

**Tip:** pick one colour from the print and repeat it in your shoes or cap. That's what makes an outfit look planned."""},
    {"slug": "couple-outfits-guide", "title": "Couple outfits that aren't cringe: how to match without being twins",
     "excerpt": "Match the story, not the exact tee. Pairing rules that look good in photos and in real life.",
     "tags": ["couples", "gifting"], "body": """Matching outfits work best when they **complete each other** instead of copying.

## Three rules
- **Pair, don't clone:** two designs that answer each other (like Red Flag and Beige Flag) beat identical tees.
- **Share one colour:** both outfits pull from the same shade.
- **Different fits:** one oversized tee, one hoodie or a regular fit keeps it natural.

## When to wear
Anniversaries, Valentine's week, trips and concerts. Couple sets come gift-wrapped, with a handwritten note if you add one at checkout."""},
    {"slug": "desi-meme-culture-tees", "title": "From group chat to wardrobe: the story behind desi meme tees",
     "excerpt": "Why Indian internet humour works on a tee, and how we keep every design original.",
     "tags": ["brand", "designs"], "body": """Indian Gen Z grew up in group chats where "kal se pakka" means never and "chill maar" settles every argument. Those phrases are a shared language, and wearing one is an inside joke you're willing to share with strangers.

## How we design
- Every graphic is drawn in-house.
- **No film dialogues, celebrity faces or licensed characters.** Original artwork only.
- Small batches first, so we can watch what you actually wear and make more of it.

## Why it fits how you shop
Bain's 2025 report found Gen Z is about 40% of India's online shoppers, discovers most brands on social media and spends more on new, insurgent brands than older shoppers. A tee that starts a conversation is the most natural thing to discover in a reel.""" + _SRC},
    {"slug": "gift-guide-under-1599", "title": "Christmas & New Year gift guide under ₹1,599",
     "excerpt": "Gift-wrapped picks for friends, siblings and partners, with combos that stretch your budget.",
     "tags": ["gifting", "festive"], "body": """Festive season is when most Indians shop online, and gifts that feel personal win.

## Picks
- **For the meme lord:** any meme tee, gift-wrapped with a handwritten note.
- **For the coder:** a Developer & AI tee that their whole team will understand.
- **For couples:** a matching pair at the couple-combo price.
- **For the always-cold friend:** a heavyweight hoodie.

## Make it easy
- Combos apply automatically in your bag.
- Add gift wrap at checkout and type a short note; we hand-write it.
- Order early: deliveries to smaller cities take 4–7 days, and late parcels are the top reason gifts go wrong.""" + _SRC},
]
