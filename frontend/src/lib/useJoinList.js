import { push } from "@/lib/dl";
import { useCallback } from "react";
import { pub } from "@/lib/api";
import { useStore } from "@/lib/store";

// One signup path for every email box: joins the list, then drops the welcome code straight into the bag.
export function useJoinList(source) {
  const { claimCode } = useStore();
  return useCallback(async (email) => {
    const r = await pub.post("/subscribe", { email: email.trim(), source });
    const code = r.data.code || "WELCOME100";
    claimCode(code);
    push("generate_lead", { lead_source: source, method: "email_signup" });
    return code;
  }, [claimCode, source]);
}
