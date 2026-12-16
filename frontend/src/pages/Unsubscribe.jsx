import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { pub, errMsg } from "@/lib/api";
import Seo from "@/components/common/Seo";

export default function Unsubscribe() {
  const [sp] = useSearchParams();
  const token = sp.get("token") || "";
  const [state, setState] = useState(token ? "working" : "missing");
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!token) return;
    pub.post("/unsubscribe", { token }).then(() => setState("done")).catch((e) => { setErr(errMsg(e)); setState("error"); });
  }, [token]);
  const msg = {
    working: ["One sec...", "Updating your email preferences."],
    done: ["You're unsubscribed", "No more offers or drop emails. You'll still get emails about orders you place."],
    error: ["That didn't work", err],
    missing: ["Link looks incomplete", "Open the unsubscribe link from your email again, or write to us and we'll remove you."],
  }[state];
  return (
    <div data-testid="unsubscribe-page" className="max-w-xl mx-auto px-4 py-24 text-center">
      <Seo title="Email preferences" description="Manage HuHuHu email preferences." />
      <h1 data-testid="unsubscribe-title" className="font-display text-4xl sm:text-5xl uppercase">{msg[0]}</h1>
      <p data-testid="unsubscribe-message" className="text-zinc-600 mt-4">{msg[1]}</p>
      <Link to="/shop" data-testid="unsubscribe-shop-link" className="btn-red inline-flex h-12 px-8 items-center mt-8 text-xs">Back to the store</Link>
    </div>
  );
}
