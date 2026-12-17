from typing import Annotated, Dict, List, Literal, Optional
from pydantic import EmailStr, BaseModel, Field, field_validator


class Color(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    hex: str = Field(pattern=r"^#[0-9A-Fa-f]{6}$")
    image: str = Field("", max_length=500)


class ProductIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    slug: Optional[str] = None
    category: str = Field(min_length=2, max_length=40)
    collections: List[str] = []
    price: int = Field(gt=0)
    mrp: int = Field(gt=0)
    images: List[str] = Field(min_length=1)
    boys: List[str] = Field(default_factory=list, max_length=4, description="On-model shots, boys (2 required for new products)")
    girls: List[str] = Field(default_factory=list, max_length=4, description="On-model shots, girls (2 required for new products)")
    video: str = Field("", pattern=r"^(https://.+)?$", max_length=500)
    colors: List[Color] = Field(min_length=1)
    sizes: List[str] = Field(min_length=1)
    stock: Dict[str, int] = {}
    tags: List[str] = []
    badge: str = ""
    story: str = ""
    description: str = ""
    active: bool = True


class QikinkDesign(BaseModel):
    code: str = Field(min_length=1, max_length=40)
    placement: Literal["fr", "bk", "lp", "rp", "rs", "ls"] = "fr"
    width_inches: float = Field(0, ge=0, le=16)
    height_inches: float = Field(0, ge=0, le=20)
    design_link: str = Field("", pattern=r"^(https://.+)?$", max_length=500)
    mockup_link: str = Field(pattern=r"^https://.+", max_length=500)


class QikinkCfg(BaseModel):
    """How one product is made at Qikink. SKU = sku_prefix-colour_code-size unless `skus` overrides a colour/size."""
    sku_prefix: str = Field("", max_length=40)
    color_codes: Dict[str, str] = {}
    skus: Dict[str, str] = {}
    my_products: bool = False
    print_type_id: int = 1
    designs: List[QikinkDesign] = Field(default_factory=list, max_length=6)


class CollectionIn(BaseModel):
    title: str = Field(min_length=2, max_length=80)
    slug: Optional[str] = None
    story: str = ""
    seo_intro: str = Field("", max_length=700)
    image: str = ""
    sort: int = 0
    featured: bool = True
    active: bool = True


class SettingsIn(BaseModel):
    theme: str
    gtm_id: str = Field("", pattern=r"^(GTM-[A-Z0-9]{4,10})?$")
    announcements: List[str] = []
    hero_title: str = ""
    hero_subtitle: str = ""
    hero_image: str = ""
    whatsapp_number: str = Field("", pattern=r"^(\d{10,13})?$")
    support_email: str = ""
    gstin: str = ""
    business_address: str = ""
    legal_name: str = Field("", max_length=120)
    grievance_name: str = Field("", max_length=80)
    grievance_email: str = Field("", max_length=120)
    grievance_phone: str = Field("", max_length=20)
    free_ship_at: int = Field(999, ge=0)
    shipping_fee: int = Field(79, ge=0)
    festive_wrap_price: int = Field(79, ge=0, le=999)  # festival gift wrap + themed card, used while a campaign is live
    look_discount_percent: int = Field(10, ge=0, le=30)  # % off when every piece of a Full Fit / blog / Instagram look is in the bag


class CartItem(BaseModel):
    product_id: str
    color: str
    size: str
    qty: int = Field(ge=1, le=10)


class Address(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    phone: str = Field(pattern=r"^[6-9]\d{9}$")
    email: str = Field("", max_length=120)
    line1: str = Field(min_length=3, max_length=200)
    line2: str = Field("", max_length=200)
    city: str = Field(min_length=2, max_length=60)
    state: str = Field(min_length=2, max_length=60)
    pincode: str = Field(pattern=r"^[1-9]\d{5}$")


class OrderIn(BaseModel):
    items: List[CartItem] = Field(min_length=1, max_length=30)
    address: Address
    coupon: Optional[str] = None
    payment_method: str = Field("razorpay", pattern=r"^razorpay$")
    gift_wrap: bool = False
    gift_note: str = Field("", max_length=150)
    gift_card: str = Field("", max_length=60)
    email_ref: str = Field("", max_length=20, pattern=r"^[A-Za-z0-9_-]*$")
    marketing: bool = False
    ref: str = Field("", max_length=20, pattern=r"^[A-Za-z0-9 _-]*$")


class QuoteIn(BaseModel):
    items: List[CartItem] = Field(max_length=30)
    coupon: Optional[str] = Field(None, max_length=40)
    gift_wrap: bool = False
    ref: str = Field("", max_length=20, pattern=r"^[A-Za-z0-9 _-]*$")


class CartSyncIn(QuoteIn):
    phone: str = Field("", pattern=r"^([6-9]\d{9})?$")
    email: str = Field("", max_length=120)
    name: str = Field("", max_length=80)
    wishlist: List[Annotated[str, Field(max_length=60)]] = Field([], max_length=60)
    sizes: Dict[Annotated[str, Field(max_length=20)], Annotated[str, Field(max_length=10)]] = Field({}, max_length=6)


class ComboIn(BaseModel):
    id: str = Field(min_length=2, max_length=40, pattern=r"^[a-z0-9-]+$")
    title: str = Field(min_length=3, max_length=80)
    category: str = Field(pattern=r"^(tees|hoodies|sweatpants)$")
    collection: str = Field("", max_length=60)
    perk: str = Field("", pattern=r"^(gift_wrap)?$")
    qty: int = Field(ge=2, le=10)
    price: int = Field(gt=0)
    active: bool = True


class UgcIn(BaseModel):
    image: str = Field(min_length=8, max_length=500)
    post_url: str = Field("", pattern=r"^(https://(www\.)?instagram\.com/.+)?$", max_length=300)
    handle: str = Field(min_length=2, max_length=40)
    caption: str = Field("", max_length=200)
    product_slugs: List[str] = Field(default_factory=list, max_length=8)  # shown in this order when the post is tapped

    @field_validator("product_slugs", mode="before")
    @classmethod
    def _dedupe(cls, v):
        return list(dict.fromkeys(s.strip() for s in v if isinstance(s, str) and s.strip())) if isinstance(v, list) else v
    sort: int = 0
    active: bool = True


class CampaignIn(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    slug: Optional[str] = None
    template: str = ""
    theme: str = "classic"
    starts_at: str
    ends_at: str
    headline: str = Field("", max_length=80)
    subheadline: str = Field("", max_length=160)
    hero_image: str = ""
    announcements: List[str] = []
    discount_percent: int = Field(0, ge=0, le=70)
    discount_categories: List[str] = ["tees", "hoodies"]
    featured_slugs: List[str] = []
    early_access: bool = True
    active: bool = True


class EarlyAccessIn(BaseModel):
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=120)
    phone: str = Field("", pattern=r"^([6-9]\d{9})?$")


class EventIn(BaseModel):
    session: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    type: str = Field(pattern=r"^(page_view|view_item|add_to_cart|begin_checkout|purchase)$")
    path: str = Field("", max_length=200)
    product_id: Optional[str] = Field(None, max_length=64)
    value: int = Field(0, ge=0, le=10_000_000)
    source: str = Field("direct", max_length=40, pattern=r"^[A-Za-z0-9_.\-]+$")
    device: str = Field("desktop", pattern=r"^(mobile|tablet|desktop)$")


class StockAlertIn(BaseModel):
    product_id: str = Field(min_length=8, max_length=64)
    color: str = Field(min_length=1, max_length=40)
    size: str = Field(min_length=1, max_length=10)
    email: EmailStr


class BatchIn(BaseModel):
    size: int = Field(40, ge=5, le=5000)


class PresenceIn(BaseModel):
    session: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    product_id: Optional[str] = Field(None, max_length=64)


class VerifyIn(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class CouponCheck(BaseModel):
    code: str = Field(max_length=40)
    subtotal: int = Field(ge=0)


class CouponIn(BaseModel):
    code: str = Field(min_length=3, max_length=30, pattern=r"^[A-Za-z0-9_-]+$")
    type: str = Field(pattern=r"^(percent|flat)$")
    value: int = Field(gt=0)
    min_subtotal: int = Field(0, ge=0)
    active: bool = True
    description: str = ""


class SubscribeIn(BaseModel):
    email: EmailStr
    source: str = Field("footer", pattern=r"^(footer|home|popup|checkout)$")


class UnsubscribeIn(BaseModel):
    token: str = Field(min_length=10, max_length=64)


class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    text: str = Field(min_length=2, max_length=600)


class StatusIn(BaseModel):
    status: str = Field(pattern=r"^(placed|processing|shipped|out_for_delivery|delivered|cancelled)$")
    awb: Optional[str] = None
    courier: Optional[str] = None


class RoleIn(BaseModel):
    role: str


class InviteIn(BaseModel):
    email: EmailStr
    role: str = Field(pattern=r"^(owner|admin|staff)$")


class StockIn(BaseModel):
    stock: Dict[str, int]
