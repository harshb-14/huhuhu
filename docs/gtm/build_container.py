"""Builds huhuhu-container.json, an importable Google Tag Manager container for the events pushed by frontend/src/lib/dl.js.
Run: python3 build_container.py   Then GTM -> Admin -> Import Container -> choose the file -> Merge (rename conflicts)."""
import json, itertools
nid = itertools.count(1)
A, C = "0", "0"
def T(v, k="value"): return {"type": "TEMPLATE", "key": k, "value": v}
def B(k, v): return {"type": "BOOLEAN", "key": k, "value": "true" if v else "false"}

variables, triggers, tags = [], [], []
def const(name, value):
    variables.append({"accountId": A, "containerId": C, "variableId": str(next(nid)), "name": name, "type": "c", "parameter": [T(value)]})
    return "{{%s}}" % name
def dlv(name, path):
    variables.append({"accountId": A, "containerId": C, "variableId": str(next(nid)), "name": name, "type": "v",
                      "parameter": [{"type": "INTEGER", "key": "dataLayerVersion", "value": "2"}, B("setDefaultValue", False), T(path, "name")]})
    return "{{%s}}" % name
def js(name, code):
    variables.append({"accountId": A, "containerId": C, "variableId": str(next(nid)), "name": name, "type": "jsm", "parameter": [T(code, "javascript")]})
    return "{{%s}}" % name

GA4 = const("Const - GA4 Measurement ID", "G-XXXXXXXXXX")            # <- replace
PIXEL = const("Const - Meta Pixel ID", "000000000000000")            # <- replace
ADS_ID = const("Const - Google Ads Conversion ID", "000000000")      # <- replace (digits only, no AW-)
ADS_LABEL = const("Const - Google Ads Purchase Label", "XXXXXXXXXXXXXXXXXXX")  # <- replace
CLARITY = const("Const - Clarity Project ID", "xxxxxxxxxx")          # <- replace
V_VALUE = dlv("DLV - ecommerce.value", "ecommerce.value")
V_TXN = dlv("DLV - ecommerce.transaction_id", "ecommerce.transaction_id")
V_TERM = dlv("DLV - search_term", "search_term")
V_COUPON = dlv("DLV - coupon", "coupon")
V_LEAD = dlv("DLV - lead_source", "lead_source")
V_EMAIL = dlv("DLV - user_data email hash", "user_data.sha256_email_address")
V_PHONE = dlv("DLV - user_data phone hash", "user_data.sha256_phone_number")
V_ITEMS = dlv("DLV - ecommerce.items", "ecommerce.items")
IDS = js("JS - content_ids", "function(){var i={{DLV - ecommerce.items}}||[];return i.map(function(x){return x.item_id});}")
CONTENTS = js("JS - contents", "function(){var i={{DLV - ecommerce.items}}||[];return i.map(function(x){return {id:x.item_id,quantity:x.quantity||1,item_price:x.price}});}")
NUMITEMS = js("JS - num_items", "function(){var i={{DLV - ecommerce.items}}||[];return i.reduce(function(a,x){return a+(x.quantity||1)},0);}")

builtins = ["PAGE_URL", "PAGE_HOSTNAME", "PAGE_PATH", "REFERRER", "EVENT", "CLICK_URL", "CLICK_TEXT", "SCROLL_DEPTH_THRESHOLD"]
NAMES = {"PAGE_URL": "Page URL", "PAGE_HOSTNAME": "Page Hostname", "PAGE_PATH": "Page Path", "REFERRER": "Referrer", "EVENT": "Event", "CLICK_URL": "Click URL", "CLICK_TEXT": "Click Text", "SCROLL_DEPTH_THRESHOLD": "Scroll Depth Threshold"}

def ce(event):
    tid = str(next(nid))
    triggers.append({"accountId": A, "containerId": C, "triggerId": tid, "name": f"CE - {event}", "type": "CUSTOM_EVENT",
        "customEventFilter": [{"type": "EQUALS", "parameter": [T("{{_event}}", "arg0"), T(event, "arg1")]}]})
    return tid
def link_trigger(name, needle):
    tid = str(next(nid))
    triggers.append({"accountId": A, "containerId": C, "triggerId": tid, "name": name, "type": "LINK_CLICK",
        "parameter": [B("waitForTags", False), B("checkValidation", False), T("", "uniqueTriggerId")],
        "filter": [{"type": "CONTAINS", "parameter": [T("{{Click URL}}", "arg0"), T(needle, "arg1")]}]})
    return tid
def tag(name, typ, params, trig, extra=None):
    d = {"accountId": A, "containerId": C, "tagId": str(next(nid)), "name": name, "type": typ, "parameter": params, "firingTriggerId": trig, "tagFiringOption": "ONCE_PER_EVENT"}
    d.update(extra or {}); tags.append(d)

ALL = "2147479553"
tag("GA4 - Google tag", "googtag", [T(GA4, "tagId")], [ALL])

def settings(**kv):
    return {"type": "LIST", "key": "eventSettingsTable", "list": [{"type": "MAP", "map": [T(k, "parameter"), T(v, "parameterValue")]} for k, v in kv.items()]}
def ga4(event, ecommerce=False, **params):
    p = [T(event, "eventName"), T(GA4, "measurementIdOverride"), B("sendEcommerceData", ecommerce)]
    if ecommerce: p.append(T("dataLayer", "getEcommerceDataFrom"))
    if params: p.append(settings(**params))
    tag(f"GA4 - {event}", "gaawe", p, [ce(event)])

for e in ["view_item_list", "select_item", "view_item", "add_to_cart", "remove_from_cart", "view_cart", "add_to_wishlist", "begin_checkout", "add_shipping_info", "add_payment_info", "purchase"]:
    ga4(e, True)
ga4("search", search_term=V_TERM)
ga4("login", method="phone")
ga4("generate_lead", lead_source=V_LEAD)
ga4("share", method="whatsapp", content_type="referral")
ga4("apply_coupon", coupon=V_COUPON)

# Engagement signals GA4's built-in "enhanced measurement" does not cover
for name, needle, kind in [("Click - WhatsApp", "wa.me", "whatsapp"), ("Click - Phone", "tel:", "phone"), ("Click - Email", "mailto:", "email"), ("Click - Instagram", "instagram.com", "instagram")]:
    tid = link_trigger(name, needle)
    tag(f"GA4 - contact_click ({kind})", "gaawe", [T("contact_click", "eventName"), T(GA4, "measurementIdOverride"), B("sendEcommerceData", False), settings(link_type=kind, link_url="{{Click URL}}")], [tid])
sc = str(next(nid))
triggers.append({"accountId": A, "containerId": C, "triggerId": sc, "name": "Scroll depth 25/50/75/90", "type": "SCROLL_DEPTH",
    "parameter": [B("verticalThresholdOn", True), T("PERCENT", "verticalThresholdUnits"), T("25,50,75,90", "verticalThresholdsPercent"), T("WINDOW_LOAD", "triggerStartOption")]})
tag("GA4 - scroll_depth", "gaawe", [T("scroll_depth", "eventName"), T(GA4, "measurementIdOverride"), B("sendEcommerceData", False), settings(percent_scrolled="{{Scroll Depth Threshold}}")], [sc])

# Meta Pixel (Facebook / Instagram ads)
hist = str(next(nid))
triggers.append({"accountId": A, "containerId": C, "triggerId": hist, "name": "History change (SPA page view)", "type": "HISTORY_CHANGE"})
def html(name, code, trig):
    tag(name, "html", [T(code, "html"), B("supportDocumentWrite", False)], trig)
html("Meta - Base code + PageView", "<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','%s');fbq('track','PageView');</script>" % PIXEL, [ALL])
html("Meta - PageView (route change)", "<script>fbq('track','PageView');</script>", [hist])
def meta(event, ev_name, extra="", dedupe=""):
    html(f"Meta - {ev_name}", f"<script>fbq('track','{ev_name}',{{{extra}}}{dedupe});</script>", [ce(event)])
cur = "currency:'INR'"
meta("view_item", "ViewContent", f"content_type:'product',content_ids:{IDS},contents:{CONTENTS},value:{V_VALUE},{cur}")
meta("add_to_cart", "AddToCart", f"content_type:'product',content_ids:{IDS},contents:{CONTENTS},value:{V_VALUE},{cur}")
meta("add_to_wishlist", "AddToWishlist", f"content_ids:{IDS},value:{V_VALUE},{cur}")
meta("begin_checkout", "InitiateCheckout", f"content_ids:{IDS},contents:{CONTENTS},num_items:{NUMITEMS},value:{V_VALUE},{cur}")
meta("add_payment_info", "AddPaymentInfo", f"content_ids:{IDS},value:{V_VALUE},{cur}")
meta("search", "Search", f"search_string:'{V_TERM}'")
meta("generate_lead", "Lead", "")
# Purchase: eventID = order number so a future server-side (Conversions API) event dedupes against it; hashed email/phone improve match quality.
ev = str(next(nid)); pe = ce("purchase")
html("Meta - Purchase", f"<script>(function(){{var em='{V_EMAIL}',ph='{V_PHONE}';var m={{}};if(em)m.em=em;if(ph)m.ph=ph;if(em||ph)fbq('init','{PIXEL}',m);fbq('track','Purchase',{{content_type:'product',content_ids:{IDS},contents:{CONTENTS},num_items:{NUMITEMS},value:{V_VALUE},currency:'INR'}},{{eventID:'{V_TXN}'}});}})();</script>", [pe])

# Google Ads: conversion linker + purchase conversion (remarketing audiences come from GA4 linked to Ads)
tag("Google Ads - Conversion Linker", "gclidw", [B("enableCrossDomain", False)], [ALL])
tag("Google Ads - Purchase conversion", "awct", [T(ADS_ID, "conversionId"), T(ADS_LABEL, "conversionLabel"), T(V_VALUE, "conversionValue"), T(V_TXN, "orderId"), T("INR", "currencyCode"), B("enableProductReporting", False)], [pe])

# Microsoft Clarity: free heatmaps + session recordings, the quickest way to see where shoppers get stuck
html("Clarity", "<script>(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,'clarity','script','%s');</script>" % CLARITY, [ALL])

out = {"exportFormatVersion": 2, "exportTime": "2026-12-18 00:00:00", "containerVersion": {
    "path": "accounts/0/containers/0/versions/0", "accountId": A, "containerId": C, "containerVersionId": "0", "name": "HuHuHu full tracking setup",
    "container": {"path": "accounts/0/containers/0", "accountId": A, "containerId": C, "name": "HuHuHu", "publicId": "GTM-TL9F4QBQ", "usageContext": ["WEB"]},
    "tag": tags, "trigger": triggers, "variable": variables,
    "builtInVariable": [{"accountId": A, "containerId": C, "type": b, "name": NAMES[b]} for b in builtins]}}
json.dump(out, open("huhuhu-container.json", "w"), indent=1)
print(len(tags), "tags", len(triggers), "triggers", len(variables), "variables")
