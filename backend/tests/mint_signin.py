"""Helper: print a Clerk sign-in ticket for the owner test account (browser tests)."""
import os
import requests
from dotenv import load_dotenv

load_dotenv("/app/backend/.env")
H = {"User-Agent": "huhu-tests/1.0", "Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}"}
u = requests.get("https://api.clerk.com/v1/users", params={"email_address": "admin+clerk_test@huhuhu.in"}, headers=H).json()[0]
print(requests.post("https://api.clerk.com/v1/sign_in_tokens", json={"user_id": u["id"], "expires_in_seconds": 600}, headers=H).json()["token"])
