"""Qikink unit tests (no network, no DB). Run: .venv/bin/python -m unittest tests.test_qikink"""
import asyncio
import json
import os
import unittest

import httpx

os.environ.update(QIKINK_ENV="sandbox", QIKINK_CLIENT_ID="cid", QIKINK_CLIENT_SECRET="sec")
from huhu.services import qikink  # noqa: E402
from huhu.services.qikink import QikinkError  # noqa: E402

CFG = {"sku_prefix": "MVnHs", "color_codes": {"White": "Wh"}, "print_type_id": 17,
       "designs": [{"code": "D1", "placement": "fr", "width_inches": 10, "height_inches": 12, "design_link": "https://x/d.png", "mockup_link": "https://x/m.png"}]}
ORDER = {"order_number": "HU12345678", "total": 999, "email": "a@b.in", "gift_wrap": True,
         "address": {"name": "Asha Rao Kumar", "phone": "9876543210", "line1": "12 MG Road", "line2": "", "city": "Pune", "state": "maharashtra", "pincode": "411001"},
         "items": [{"product_id": "p1", "name": "Tee", "color": "White", "size": "S", "qty": 2, "price": 499}]}


def run(coro):
    return asyncio.new_event_loop().run_until_complete(coro)


def mock(handler):
    qikink._transport = httpx.MockTransport(handler)
    qikink._token.update(value="", exp=0)


class Payload(unittest.TestCase):
    def test_happy_path(self):
        p = qikink.build_payload(ORDER, {"p1": CFG})
        line = p["line_items"][0]
        self.assertEqual((line["sku"], line["quantity"], line["print_type_id"], line["search_from_my_products"]), ("MVnHs-Wh-S", 2, 17, 0))
        self.assertEqual(line["designs"][0]["placement_sku"], "fr")
        sa = p["shipping_address"]
        self.assertEqual((sa["first_name"], sa["last_name"], sa["province"], sa["country_code"]), ("Asha", "Rao Kumar", "Maharashtra", "IN"))
        self.assertEqual(p["gateway"], "Prepaid")
        self.assertEqual(p["add_ons"][0]["gift_wrap"], 1)

    def test_missing_config_and_designs(self):
        with self.assertRaises(QikinkError):
            qikink.build_payload(ORDER, {})
        with self.assertRaises(QikinkError):
            qikink.build_payload(ORDER, {"p1": {**CFG, "designs": []}})
        with self.assertRaises(QikinkError):
            qikink.build_payload(ORDER, {"p1": {**CFG, "color_codes": {}}})

    def test_explicit_sku_and_my_products(self):
        p = qikink.build_payload(ORDER, {"p1": {"my_products": True, "skus": {"White|S": "ABC-1"}}})
        self.assertEqual(p["line_items"][0], {"search_from_my_products": 1, "quantity": 2, "sku": "ABC-1", "price": 499})

    def test_order_number_and_email_rules(self):
        with self.assertRaises(QikinkError):
            qikink.build_payload({**ORDER, "order_number": "HU-123"}, {"p1": CFG})
        with self.assertRaises(QikinkError):
            qikink.build_payload({**ORDER, "email": None}, {"p1": CFG})

    def test_states_and_address(self):
        self.assertEqual(qikink.normalize_state("Orissa"), "Odisha")
        self.assertEqual(qikink.normalize_state("tamilnadu"), "Tamil Nadu")
        self.assertEqual(qikink.normalize_state("J&K"), "J&K")  # unknown: passed through, not guessed
        a, b = qikink.split_address("x" * 50 + " " + "y" * 60, "Landmark")
        self.assertLessEqual(len(a), 90)
        self.assertTrue(b.endswith("Landmark") and "y" in b)

    def test_status_mapping(self):
        self.assertEqual(qikink.map_status("In-Transit")[0], "shipped")
        self.assertEqual(qikink.map_status("Delivered")[0], "delivered")
        self.assertEqual(qikink.map_status("On Hold"), ("processing", "On hold at Qikink: check the order and your Qikink wallet balance"))
        stage, note = qikink.map_status("Lost")
        self.assertIsNone(stage)
        self.assertTrue(note)
        self.assertEqual(qikink.map_status("nonsense"), (None, None))


class Http(unittest.TestCase):
    def test_token_cached_and_retried_on_401(self):
        calls = {"token": 0, "order": 0}

        def h(req):
            if req.url.path == "/api/token":
                calls["token"] += 1
                return httpx.Response(200, json={"Accesstoken": f"t{calls['token']}", "expires_in": 3600})
            calls["order"] += 1
            if req.headers["Accesstoken"] == "t1":
                return httpx.Response(401, json={"error": "expired"})
            return httpx.Response(200, json={"order_id": 7})

        mock(h)
        self.assertEqual(run(qikink.create_order({})), 7)
        self.assertEqual(calls, {"token": 2, "order": 2})
        self.assertEqual(run(qikink.create_order({})), 7)
        self.assertEqual(calls["token"], 2)  # cached after the refresh

    def test_errors(self):
        def h(req):
            if req.url.path == "/api/token":
                return httpx.Response(200, json={"Accesstoken": "t", "expires_in": 3600})
            return httpx.Response(self.code, json={"error": "nope"})

        mock(h)
        for code, retry in ((400, False), (429, True), (503, True)):
            self.code = code
            with self.assertRaises(QikinkError) as cm:
                run(qikink.create_order({}))
            self.assertEqual(cm.exception.retryable, retry)

    def test_bad_login_and_fetch_parsing(self):
        mock(lambda req: httpx.Response(401, json={"error": "bad"}))
        with self.assertRaises(QikinkError):
            run(qikink.fetch_order(1))

        def h(req):
            if req.url.path == "/api/token":
                return httpx.Response(200, json={"Accesstoken": "t", "expires_in": 3600})
            self.assertEqual(req.url.params["id"], "5")
            return httpx.Response(200, json=[{"status": "Picked Up", "shipping": {"awb": "A1", "courier_provider_name": "Delhivery", "tracking_link": "https://t/A1"}}])

        mock(h)
        info = run(qikink.fetch_order(5))  # no order number: legacy by-id path
        self.assertEqual((info["awb"], info["courier"], info["qikink_status"]), ("A1", "Delhivery", "Picked Up"))

    def test_lookup_by_order_number_uses_list_and_matches_exactly(self):
        def h(req):
            if req.url.path == "/api/token":
                return httpx.Response(200, json={"Accesstoken": "t", "expires_in": 3600})
            self.assertEqual(req.url.path, "/api/order/list")
            return httpx.Response(200, json={"success": True, "data": [
                {"number": "HU12345678X", "status": "Live", "shipping": {}},
                {"number": "1001_HU12345678", "status": "Delivered", "shipping": {"awb": "Z9", "courier_provider_name": "Xpress", "tracking_link": "https://t/Z9"}}]})

        mock(h)
        info = run(qikink.fetch_order(1, "HU12345678"))
        self.assertEqual((info["qikink_status"], info["awb"]), ("Delivered", "Z9"))
        mock(lambda req: httpx.Response(200, json={"order_id": 1}) if req.url.path == "/api/token" else httpx.Response(200, json={"data": []}))
        qikink._token.update(value="", exp=0)


if __name__ == "__main__":
    unittest.main()
