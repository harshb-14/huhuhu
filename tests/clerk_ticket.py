# Mint a Clerk sign-in ticket for the preview owner test account (prints ticket only)
import os, requests
from dotenv import load_dotenv
load_dotenv("/app/backend/.env")
K = os.environ["CLERK_SECRET_KEY"]
H = {"Authorization": f"Bearer {K}", "User-Agent": "t1-test"}
u = requests.get("https://api.clerk.com/v1/users", params={"email_address": "admin+clerk_test@huhuhu.in"}, headers=H).json()[0]
t = requests.post("https://api.clerk.com/v1/sign_in_tokens", json={"user_id": u["id"], "expires_in_seconds": 600}, headers=H).json()
print(t["token"])
