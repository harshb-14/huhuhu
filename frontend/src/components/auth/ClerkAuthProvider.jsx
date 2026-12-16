import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClerkProvider } from "@clerk/react";
import Loader from "@/components/common/Loader";

const appearance = {
  variables: { colorPrimary: "#18181b", colorPrimaryForeground: "#ffffff", colorBackground: "#ffffff", fontFamily: "Archivo, sans-serif", borderRadius: "2px" },
};

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const CACHE = "hu_clerk_cfg";
const cached = () => { try { return JSON.parse(localStorage.getItem(CACHE)); } catch { return null; } };

export default function ClerkAuthProvider({ children }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState(cached);  // repeat visits start instantly; the fetch below refreshes it
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async (attempt = 0) => {
      try {
        const cfg = await (await fetch(`${BACKEND_URL}/api/clerk/config`)).json();
        if (cfg.enabled) {
          try { localStorage.setItem(CACHE, JSON.stringify(cfg)); } catch { /* storage full */ }
          return cancelled || setConfig((old) => (old && old.publishable_key === cfg.publishable_key && old.proxy_url === cfg.proxy_url ? old : cfg));
        }
      } catch {}
      if (cancelled) return;
      if (attempt >= 20) return setUnavailable(true);
      setTimeout(() => load(attempt + 1), 1500);
    };
    load();
    return () => { cancelled = true; };
  }, []);

  if (unavailable) return <p style={{ padding: 24 }}>Sign-in is unavailable right now. Refresh the page to try again.</p>;
  if (!config) return <Loader full />;  // same blinking mascot as the boot screen, never a blank page
  return (
    <ClerkProvider
      publishableKey={config.publishable_key}
      proxyUrl={config.proxy_url || undefined}
      appearance={appearance}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  );
}
