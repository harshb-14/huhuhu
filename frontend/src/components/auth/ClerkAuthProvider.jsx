import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClerkProvider } from "@clerk/react";
import Loader from "@/components/common/Loader";

// Applies to every Clerk screen (sign-in, the account popup, the user menu): brand red, rounded like the rest of the site.
const appearance = {
  variables: { colorPrimary: "var(--brand)", colorPrimaryForeground: "#ffffff", colorBackground: "#ffffff", colorText: "#18181b", fontFamily: "Archivo, sans-serif", borderRadius: "0.75rem" },
  elements: {
    formButtonPrimary: "!bg-none !shadow-none font-bold uppercase tracking-wider after:!hidden before:!hidden",
    // Header avatar: same 36px box as the other icon buttons, centred on the same line.
    userButtonBox: "flex items-center",
    userButtonTrigger: "flex h-9 w-9 items-center justify-center rounded-full p-0 focus-visible:!shadow-[0_0_0_2px_var(--brand)]",
    userButtonAvatarBox: "h-9 w-9",
    // The menu that opens from it.
    userButtonPopoverCard: "rounded-2xl border border-zinc-200 shadow-[0_20px_50px_-20px_rgba(0,0,0,.4)]",
    userPreviewMainIdentifier: "font-bold tracking-tight text-zinc-900",
    userButtonPopoverActionButton: "py-3 hover:bg-zinc-50",
    userButtonPopoverActionButtonText: "text-sm font-semibold text-zinc-800",
    userButtonPopoverActionButtonIcon: "text-zinc-500",
  },
};

const localization = {
  signIn: { start: { titleCombined: "Sign in to HuHuHu", subtitleCombined: "Phone number? We'll text you a 6-digit code. No password to remember.", title: "Enter your number", subtitle: "We'll text you a 6-digit code. No password to remember." } },
  signUp: { start: { titleCombined: "Create your account", subtitleCombined: "Just your number and your name. Takes 20 seconds.", title: "Join the gang", subtitle: "Just your number and your name. Takes 20 seconds." } },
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
      localization={localization}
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
