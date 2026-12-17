"""First drop (Dec 2026): 12 original LAUNCH designs from the HuHuHu design brief, priced for Indian Gen Z."""
from .seed_images import BASE as G
IMG = {
    "c1": G + "fbca07423c15125238269b2aa25a9e3d7da404569384a81371c171b935dd8ff1.jpeg",
    "c2": G + "1405942595079a964247cfa2d4c93f69c7ba3fe126f0a87f8b3d26e1fc16fe58.jpeg",
    "b1": G + "47bb968773328e30d6bb69bc21257b4d157241888a380bcb705f81064e262eb1.jpeg",
    "f1": G + "23ff00c4e336e63ca0a7e149997455272bb33eb7a8d8cd42353ae29f26f6852a.jpeg",
    "a3": G + "de5091bb61e9f6a4965a47a7f9387743dd786633abba92070c0e21ca24a32967.jpeg",
    "e2": G + "544a2c97f03d2d142a521bc7a0b2178a8591052a2fc1cfb114c8cd0b788e24d2.jpeg",
    "a1": G + "d4fa73964800f504d94613ea7220ca39af0b399d4f2cf4cec0d9c750fbbda984.jpeg",
    "a2": G + "dfaffd5fb052467b78bfd0ea6740fd56f78c27a6abce17194b005489fcc15813.jpeg",
    "b3": G + "e03a0f0ca9818ca3973b0366861cc298c27a1797d510df71bc40347607a324ae.jpeg",
    "b6": G + "f5082af4e4df92a3bbe32ff17cf856513dacf649d845a854c77596b6ea214c8e.jpeg",
    "d1r": G + "e7e7c7a81a2d0f057595ce87ac3dc98b11c47046adc054741e74194348048e21.jpeg",
    "d1b": G + "028efe31fdb4bd6f6445a4c3dc1193afac9e48aa7a524d760412cf81edf7a236.jpeg",
}
SIZES = ["S", "M", "L", "XL", "XXL"]
SEED_VERSION = 4
TEST_BATCH = (6, 12, 12, 7, 3)  # 40-piece test batch per design: reorder if ~half sells in 14 days

COLLECTIONS = [
    {"slug": "hinglish-humour", "title": "Hinglish & Internet Humour", "image": IMG["a2"], "sort": 1, "featured": True,
     "story": "Kal se pakka, kaleshi, aura farming. The words your group chat actually uses, printed big and loud."},
    {"slug": "desi-retro", "title": "Desi Retro & Heritage", "image": IMG["b1"], "sort": 2, "featured": True,
     "story": "Truck art, last benches and Devanagari brush strokes. Nostalgia you grew up with, cut oversized."},
    {"slug": "mascot-series", "title": "HuHuHu Mascot Series", "image": IMG["c1"], "sort": 3, "featured": True,
     "story": "The hooded guy with the sly eyes. One character, many moods. Collect every episode."},
    {"slug": "couples", "title": "Couple Sets", "image": IMG["d1r"], "sort": 4, "featured": True,
     "story": "Matching, not cringe. Red flag meets beige flag. Any 2 couple tees for ₹1,599 with free gift wrap."},
    {"slug": "coding-capsule", "title": "Coding Capsule", "image": IMG["e2"], "sort": 5, "featured": True,
     "story": "For the ones who push on Friday and pray on Saturday. Made by devs, for devs."},
    {"slug": "anime-originals", "title": "Anime-Inspired Originals", "image": IMG["f1"], "sort": 6, "featured": True,
     "story": "90s anime energy, 100% original. Neon Delhi, hooded heroes, zero licensed characters."},
]

BLACK = {"name": "Washed Black", "hex": "#1F1F1F"}
OFF = {"name": "Off-White", "hex": "#F2EFE9"}
RED = {"name": "Cherry Red", "hex": "#E30D1B"}
JET = {"name": "Jet Black", "hex": "#111111"}

TEE_FABRIC = "240 GSM combed cotton, bio-washed. Boxy oversized fit, ribbed neck that won't sag. Screen-printed to stay loud."
BACK_FABRIC = "240 GSM combed cotton, bio-washed. Boxy oversized fit, small chest logo, big back print (the back is the photo)."
HOODIE_FABRIC = "380 GSM French terry, 100% cotton. Oversized drop-shoulder fit, small chest logo + big back print, brushed fleece inside."


def _p(slug, name, cat, colls, price, img, color, tags, badge, story, fabric=None):
    return {
        "slug": slug, "name": name, "category": cat, "collections": colls,
        "price": price, "mrp": price, "images": [IMG[img]], "colors": [{**color, "image": ""}], "sizes": SIZES,
        "stock": {f"{color['name']}|{s}": TEST_BATCH[i] for i, s in enumerate(SIZES)},
        "tags": tags, "badge": badge, "rating": 0, "reviews_count": 0, "sold": 0, "story": story,
        "description": fabric or (HOODIE_FABRIC if cat == "hoodies" else TEE_FABRIC),
    }


PRODUCTS = [
    _p("peeking-hoodie-guy-hoodie", "Peeking Hoodie Guy Hoodie", "hoodies", ["mascot-series"], 1799, "c1", JET, ["launch", "trending", "new"], "SIGNATURE",
       "The HuHuHu guy peeking over your shoulder, peace sign up. Whoever walks behind you gets the message: you're up to something."),
    _p("kal-se-pakka-tee", "Kal Se Pakka Tee", "tees", ["hinglish-humour"], 749, "a1", BLACK, ["launch", "meme", "trending", "new"], "₹749 DROP",
       "कल से पक्का. Gym, diet, padhai: everything starts tomorrow. The national promise of every Indian, worn today."),
    _p("last-bench-gang-tee", "Last Bench Gang Tee", "tees", ["desi-retro"], 849, "b6", BLACK, ["launch", "meme", "new"], "BACK PRINT",
       "Carved hearts, desk cricket and tic-tac-toe in the margin. The last bench was never about marks. It was about the gang.", BACK_FABRIC),
    _p("kaleshi-tee", "Kaleshi Tee", "tees", ["hinglish-humour"], 849, "a2", OFF, ["launch", "meme", "new"], "NEW",
       "कलेशी. Two hands, one kulhad, zero chill. For the friend who turns every chai break into a full debate."),
    _p("chill-maar-tee", "Chill Maar Tee", "tees", ["desi-retro"], 849, "b3", RED, ["launch", "new"], "DEVANAGARI",
       "चिल मार. Brush-painted calm for loud days. Exams, deadlines, family WhatsApp: chill maar, sab ho jayega."),
    _p("horn-ok-please-hoodie", "Horn OK Please Truck Art Hoodie", "hoodies", ["desi-retro", "mascot-series"], 1799, "b1", JET, ["launch", "trending", "new"], "TRUCK ART",
       "Marigolds, mirror-work and the HuHuHu guy riding the back of a highway truck. Indian roads' loudest art form, on your back."),
    _p("new-delhi-2099-hoodie", "New Delhi 2099 Hoodie", "hoodies", ["anime-originals"], 1799, "f1", JET, ["launch", "trending", "new"], "ANIME ORIGINAL",
       "Flying autos, neon Devanagari and India Gate glowing red. The capital, eighty years later, drawn like a 90s anime opening."),
    _p("aura-farming-dept-tee", "Aura Farming Dept. Tee", "tees", ["hinglish-humour"], 999, "a3", OFF, ["launch", "trending", "new"], "BACK PRINT",
       "AURA FARMING DEPT. / EST. 2026. Official crest for the ones who walk in late and still win the room.", BACK_FABRIC),
    _p("red-flag-tee", "Red Flag Certified Tee", "tees", ["couples"], 849, "d1r", BLACK, ["launch", "new", "couple"], "COUPLE SET",
       "Certified red flag. Pair it with the Beige Flag tee: any 2 couple tees for ₹1,599 with free gift wrap."),
    _p("beige-flag-tee", "Beige Flag Certified Tee", "tees", ["couples"], 849, "d1b", OFF, ["launch", "new", "couple"], "COUPLE SET",
       "Certified beige flag: harmless, a little weird, fully committed. Pair it with the Red Flag tee for ₹1,599."),
    _p("github-graph-huhuhu-tee", "GitHub Graph HUHUHU Tee", "tees", ["coding-capsule"], 749, "e2", JET, ["launch", "meme", "new"], "₹749 DROP",
       "Your contribution graph finally spells something. Green squares, HUHUHU, and a streak you'll never break."),
    _p("hoodie-guy-debugging-tee", "Hoodie Guy Debugging Tee", "tees", ["mascot-series", "coding-capsule"], 849, "c2", OFF, ["launch", "new"], "MASCOT",
       "One red bug, one cold coffee, forty sticky notes. The HuHuHu guy at 3am, still saying it works on his machine."),
]

COUPONS = [
    {"code": "WELCOME100", "type": "flat", "value": 100, "min_subtotal": 999, "active": True, "description": "₹100 off your first order above ₹999"},
    {"code": "HUHU100", "type": "flat", "value": 100, "min_subtotal": 1499, "active": True, "description": "₹100 off on ₹1,499+"},
    {"code": "FRIEND100", "type": "flat", "value": 100, "min_subtotal": 999, "active": True, "public": False, "requires": "referral", "first_order_only": True,
     "description": "₹100 off your first order, from a friend's invite"},
    {"code": "STUDENT10", "type": "percent", "value": 10, "min_subtotal": 799, "max_discount": 150, "not_with_sale": True, "active": True, "public": False, "requires": "student",
     "description": "10% off (up to ₹150) for verified college students, on orders ₹799+"},
    {"code": "COMEBACK10", "type": "percent", "value": 10, "min_subtotal": 0, "active": True, "public": False, "description": "10% off, your bag missed you"},
]
RETIRED_COUPONS = ["HUHU20", "FIRSTDROP", "GENZ10"]  # brief: no deep discounts at launch

COMBOS = [
    {"id": "couple-pair", "title": "Couple Pair: Any 2 for ₹1,599", "category": "tees", "collection": "couples", "qty": 2, "price": 1599, "perk": "gift_wrap", "active": True},
    {"id": "tees-2", "title": "Any 2 Tees for ₹1,599", "category": "tees", "collection": "", "qty": 2, "price": 1599, "perk": "", "active": True},
    {"id": "hoodies-2", "title": "Any 2 Hoodies for ₹3,199", "category": "hoodies", "collection": "", "qty": 2, "price": 3199, "perk": "", "active": True},
    {"id": "sweatpants-2", "title": "Any 2 Sweatpants for ₹2,699", "category": "sweatpants", "collection": "", "qty": 2, "price": 2699, "perk": "", "active": True},
]

ANNOUNCEMENTS = ["FIRST DROP IS LIVE. 40 PIECES PER DESIGN", "ANY 2 TEES FOR ₹1,599", "ANY 2 SWEATPANTS FOR ₹2,699", "₹100 OFF YOUR FIRST ORDER: WELCOME100", "FREE DELIVERY ABOVE ₹999", "TENSION-FREE EXCHANGE"]

THEMES = {
    "classic": {"label": "Classic HuHuHu", "brand": "#DB1C22", "brand_dark": "#B3151A", "badge": ""},
    "diwali": {"label": "Diwali", "brand": "#D9480F", "brand_dark": "#B23A0B", "badge": "DIWALI DROP"},
    "holi": {"label": "Holi", "brand": "#C2185B", "brand_dark": "#9C1449", "badge": "HOLI DROP"},
    "navratri": {"label": "Navratri", "brand": "#E65100", "brand_dark": "#BF4300", "badge": "NAVRATRI DROP"},
    "independence": {"label": "Independence Day", "brand": "#FF6F00", "brand_dark": "#CC5900", "badge": "AZADI DROP"},
    "christmas": {"label": "Christmas", "brand": "#1B7A3E", "brand_dark": "#145C2E", "badge": "XMAS DROP"},
    "eid": {"label": "Eid", "brand": "#0F7B6C", "brand_dark": "#0B5E53", "badge": "EID DROP"},
    "black_friday": {"label": "Black Friday", "brand": "#DB1C22", "brand_dark": "#B3151A", "accent": "#DB1C22", "badge": "BLACK FRIDAY"},
    "new_year": {"label": "New Year", "brand": "#A16207", "brand_dark": "#854D0E", "badge": "NEW YEAR DROP"},
    "valentine": {"label": "Valentine's", "brand": "#E11D48", "brand_dark": "#BE123C", "badge": "VALENTINE'S WEEK"},
}

DEFAULT_SETTINGS = {
    "combos": COMBOS,
    "id": "store", "theme": "classic",
    "announcements": ANNOUNCEMENTS, "gift_wrap_price": 49,
    "hero_title": "Beyond Trends.", "hero_subtitle": "Every Outfit Tells a Story.",
    "hero_image": IMG["c1"], "whatsapp_number": "", "support_email": "", "gstin": "",
    "business_address": "", "free_ship_at": 999, "shipping_fee": 79,
}


UGC_SAMPLES = [
    (IMG["c1"], "peeking-hoodie-guy-hoodie"), (IMG["a1"], "kal-se-pakka-tee"),
    (IMG["f1"], "new-delhi-2099-hoodie"), (IMG["d1r"], "red-flag-tee"),
]


# v4: copy a 19-year-old understands (no "GSM"), brief-safe prices with 40%+ margin on combos too
EASY_COPY = {
    "tees": "Thick cotton that doesn't go see-through or lose shape after 20 washes. Relaxed, drop-shoulder fit: take your usual size for the baggy look, one size down for a cleaner fit. Print is screen-printed, so it won't crack or peel.",
    "hoodies": "Heavy, warm and soft inside, like a blanket you can wear to class. Oversized drop-shoulder fit, roomy hood, kangaroo pocket. Big back print that won't crack or peel.",
}
PRICE_FIX = {"kal-se-pakka-tee": 799, "github-graph-huhuhu-tee": 799}
ORIGINALS = {"slug": "huhuhu-originals", "title": "HuHuHu Originals", "sort": 0, "featured": True, "active": True,
             "story": "The house of the sly-eyed hoodie guy. Minimal, a little funky, 100% HuHuHu. If you know, you know."}
ORIGINALS_SLUGS = ["peeking-hoodie-guy-hoodie", "horn-ok-please-hoodie", "hoodie-guy-debugging-tee"]
