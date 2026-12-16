# Set settings{id:'store'}.theme for festival-theme UI tests: python set_theme.py <key>
import os, sys
from dotenv import load_dotenv
from pymongo import MongoClient
load_dotenv("/app/backend/.env")
db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
db.settings.update_one({"id": "store"}, {"$set": {"theme": sys.argv[1]}})
print(db.settings.find_one({"id": "store"}, {"_id": 0, "theme": 1}))
