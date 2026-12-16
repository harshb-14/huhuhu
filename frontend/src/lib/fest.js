// Storefront look per festival theme: decorations, dark header, sale wording and greetings.
export const FEST = {
  classic: { dark: false, fx: null, sale: "The drop is live", greet: "" },
  black_friday: { dark: true, fx: "stars", sale: "Black Friday Sale", greet: "Black Friday is live" },
  diwali: { dark: true, fx: "sparkle", sale: "Diwali Sale", greet: "Happy Diwali" },
  navratri: { dark: true, fx: "sparkle", sale: "Navratri Sale", greet: "Happy Navratri" },
  holi: { dark: false, fx: "colour", sale: "Holi Sale", greet: "Happy Holi" },
  independence: { dark: false, fx: "tricolor", sale: "Azadi Sale", greet: "Happy Independence Day" },
  christmas: { dark: true, fx: "snow", sale: "Christmas Sale", greet: "Merry Christmas" },
  eid: { dark: true, fx: "stars", sale: "Eid Sale", greet: "Eid Mubarak" },
  new_year: { dark: true, fx: "confetti", sale: "New Year Sale", greet: "Happy New Year" },
  valentine: { dark: false, fx: "hearts", sale: "Valentine's Week", greet: "Valentine's Week" },
};

export const festOf = (config) => {
  const key = config.theme?.key || "classic";
  const f = FEST[key] || FEST.classic;
  const c = config.campaign;
  const sale = c ? (/sale|week/i.test(c.name) ? c.name : `${c.name.replace(/\s*drop$/i, "")} Sale`) : f.sale;
  const up = config.upcoming;
  const drop = c || (up && (up.theme === key || key === "classic") ? up : null);  // only link a drop that matches this festival
  return { key, ...f, sale, drop, festive: key !== "classic" };
};

export const FX_COLOURS = {
  colour: ["#C2185B", "#f59e0b", "#16a34a", "#2563eb", "#7c3aed"],
  tricolor: ["#FF6F00", "#ffffff", "#138808"],
  confetti: ["#f5d27a", "#ffffff", "#DB1C22", "#f59e0b"],
};

// Price of one piece inside a full fit, matching the bag: the bigger of the festival or the look discount wins.
export const fitPiecePrice = (p, config, lookPct) => {
  const c = config.campaign;
  const fest = c?.discount_percent && c.discount_categories?.includes(p.category) ? Math.floor((p.price * c.discount_percent) / 100) : 0;
  return p.price - Math.max(fest, Math.floor((p.price * lookPct) / 100));
};

// Live festival price for a product (same rounding as the bag), or null when no sale applies.
export const saleOf = (p, config) => {
  const c = config.campaign;
  if (!c?.discount_percent || !c.discount_categories?.includes(p.category)) return null;
  const sale = p.price - Math.floor((p.price * c.discount_percent) / 100);
  const was = Math.max(p.price, p.mrp || 0);
  return { sale, was, pct: Math.round(((was - sale) / was) * 100), campaign: c };
};

// Themed gift cards offered with the festive gift wrap (the chosen line is printed on the card).
export const GIFT_CARDS = {
  christmas: ["Merry & Bright", "Ho Ho HuHuHu", "Sleigh the fit"],
  diwali: ["Happy Diwali", "Light it up", "Shine bright, fit tight"],
  holi: ["Happy Holi", "Bura na mano, fit hai", "Colour me cool"],
  navratri: ["Happy Navratri", "Nine nights, one fit", "Garba ready"],
  independence: ["Azadi in style", "Made in India, worn with pride", "Free to fit"],
  eid: ["Eid Mubarak", "Chand raat, fresh fit", "Blessed & dressed"],
  new_year: ["Happy New Year", "New year, new fit", "Main character 2027"],
  valentine: ["Be my fit", "You're my favourite fit", "Love, HuHuHu"],
  black_friday: ["Treat yourself", "Deal of the year", "Gifted with love"],
  classic: ["Made for you", "Every outfit tells a story", "With love, HuHuHu"],
};
