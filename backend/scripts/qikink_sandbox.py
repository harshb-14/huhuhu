"""Send one fake order to the Qikink SANDBOX through our real code path, then read its status back.
No database is touched. Run from backend/:  .venv/bin/python scripts/qikink_sandbox.py
"""
import asyncio
import os
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from dotenv import load_dotenv  # noqa: E402

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
from huhu.services import qikink  # noqa: E402

CFG = {"sku_prefix": "MVnHs", "color_codes": {"White": "Wh"}, "print_type_id": 17,
       "designs": [{"code": "HUHUHU1", "placement": "fr", "width_inches": 10, "height_inches": 12,
                    "design_link": "https://sdn-global-prod.qikink.com/hold/sample-design.png", "mockup_link": "https://sdn-global-prod.qikink.com/hold/sample-mockup.png"}]}


async def main():
    if os.environ.get("QIKINK_ENV", "sandbox") != "sandbox":
        sys.exit("Refusing to run: QIKINK_ENV is not sandbox.")
    order = {"order_number": f"HUTEST{random.randint(10**5, 10**6 - 1)}", "total": 599, "email": "test@huhuhu.in",
             "address": {"name": "Test Buyer", "phone": "9876543210", "line1": "12 MG Road", "line2": "", "city": "Pune", "state": "maharashtra", "pincode": "411001"},
             "items": [{"product_id": "p1", "name": "Test tee", "color": "White", "size": "S", "qty": 1, "price": 599}]}
    payload = qikink.build_payload(order, {"p1": CFG})
    print("sending", order["order_number"], "->", qikink.base_url())
    qid = await qikink.create_order(payload)
    print("created at Qikink: order_id", qid)
    print("status:", await qikink.fetch_order(qid, order["order_number"]))


asyncio.run(main())
