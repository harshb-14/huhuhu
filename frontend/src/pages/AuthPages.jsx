import { SignIn, SignUp } from "@clerk/react";
import { Link, useSearchParams } from "react-router-dom";
import { RefreshCw, ShieldCheck, Truck } from "lucide-react";
import Logo from "@/components/common/Logo";
import Seo from "@/components/common/Seo";

// Clerk renders the form (and handles all auth logic); this only restyles it so it sits flat on the page.
const field = "h-12 rounded-xl border-zinc-200 shadow-none";
const authAppearance = {
  variables: { borderRadius: "0.75rem", fontSize: "1rem" },
  elements: {
    rootBox: "w-full",
    cardBox: "w-full max-w-none !overflow-visible shadow-none border-0 rounded-none bg-transparent",
    card: "w-full p-0 shadow-none border-0 bg-transparent gap-5",
    logoBox: "hidden",
    headerTitle: "font-display text-3xl uppercase leading-none tracking-tight text-zinc-900",
    headerSubtitle: "text-[15px] text-zinc-500",
    socialButtonsBlockButton: `${field} text-[15px] font-semibold hover:bg-zinc-50`,
    dividerText: "text-xs uppercase tracking-widest text-zinc-400",
    formFieldLabel: "text-xs font-bold uppercase tracking-wider text-zinc-500",
    formFieldInput: `${field} text-base`,
    phoneInputBox: "!h-[52px] overflow-hidden rounded-xl !shadow-[0_0_0_1px_#e4e4e7] focus-within:!shadow-[0_0_0_2px_#18181b] [&_button]:!h-[52px] [&_input]:!h-[52px] [&_input]:!min-h-[52px] [&_input]:!py-0 [&_input]:!leading-[52px] [&_input]:!text-[17px] [&_input]:!shadow-none",
    formButtonPrimary: "h-12 rounded-xl !bg-[var(--brand)] !bg-none !border-0 !shadow-none after:!hidden before:!hidden text-sm font-bold uppercase tracking-widest hover:!bg-[var(--brand-dark)] transition-colors",
    footer: "!mt-1 !bg-transparent !bg-none !border-0 !p-0 !shadow-none before:!hidden after:!hidden",
    footerAction: "!bg-transparent !border-0 !p-0 !m-0 !mt-4 justify-center",
    // Clerk's "Development mode" strip only exists on test-key instances; hide it locally, live keys never show it.
    footerItem: process.env.NODE_ENV === "production" ? "" : "hidden",
    footerPages: "!bg-transparent !border-0",
    footerActionText: "text-zinc-500",
    footerActionLink: "inline-block py-2 font-bold text-[var(--brand)] hover:text-[var(--brand-dark)]",
  },
};

const COPY = {
  in: { kicker: "Welcome back", title: ["Back in", "the gang."], sub: "Pick up where you left off." },
  up: { kicker: "New here?", title: ["Join the", "gang."], sub: "Get ₹100 off your first order with WELCOME100." },
  checkout: { kicker: "Almost there", title: ["Your bag", "is waiting."], sub: "One quick step with your phone number. Everything in your bag is saved." },
};

const TRUST = [[Truck, "Free shipping ₹999+"], [ShieldCheck, "Secure UPI payments"], [RefreshCw, "Easy exchange"]];

// Same height as the real form, so the card never sits empty (or jumps) while Clerk's script loads.
function FormSkeleton() {
  return (
    <div aria-hidden="true" role="presentation" className="animate-pulse space-y-5 pb-4" data-testid="auth-skeleton">
      <div className="space-y-3"><div className="mx-auto h-9 w-4/5 rounded-lg bg-zinc-100" /><div className="mx-auto h-4 w-full rounded bg-zinc-100" /><div className="mx-auto h-4 w-2/3 rounded bg-zinc-100" /></div>
      <div className="h-12 rounded-xl bg-zinc-100" />
      <div className="mx-auto h-3 w-full rounded bg-zinc-100" />
      <div className="space-y-2"><div className="h-3 w-24 rounded bg-zinc-100" /><div className="h-[52px] rounded-xl bg-zinc-100" /></div>
      <div className="h-12 rounded-xl bg-zinc-200" />
    </div>
  );
}

// Only same-site paths: this value comes from the URL, so never let it point elsewhere.
const safePath = (p) => (p && p.startsWith("/") && !p.startsWith("//") ? p : null);

// Photo on top (phones) or on the left (desktop); the form sits on a white sheet that overlaps it.
function Shell({ mode, children }) {
  const { kicker, title, sub } = COPY[mode];
  return (
    <main className="flex min-h-dvh flex-col bg-zinc-950 lg:grid lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative h-[38svh] min-h-[280px] overflow-hidden text-white lg:h-auto lg:min-h-dvh">
        <img src="/auth-hero.webp" alt="" fetchPriority="high" decoding="async" className="absolute inset-0 h-full w-full object-cover object-[50%_30%]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/40" />
        <Link to="/" className="absolute left-5 top-5 lg:left-10 lg:top-10"><Logo light eager className="h-10 lg:h-14" /></Link>
        <div className="absolute inset-x-5 bottom-10 lg:inset-x-10 lg:bottom-12">
          <p className="chip flex items-center gap-3 text-white/90"><span className="h-px w-8 bg-[var(--brand)]" />{kicker}</p>
          <p className="mt-2 font-display text-5xl uppercase leading-[.92] lg:text-7xl">{title[0]} <span className="text-[var(--brand)]">{title[1]}</span></p>
          <p className="mt-3 max-w-sm text-sm text-white/80 lg:text-base">{sub}</p>
        </div>
      </aside>
      <section className="relative -mt-6 flex flex-1 flex-col justify-center rounded-t-[28px] bg-white px-6 pb-10 pt-8 lg:mt-0 lg:rounded-none lg:bg-[#f5f2ee] lg:px-12 lg:py-16">
        <div className="mx-auto w-full max-w-[26rem] lg:rounded-3xl lg:bg-white lg:p-9 lg:shadow-[0_30px_80px_-40px_rgba(0,0,0,.45)] lg:ring-1 lg:ring-black/5">
          {children}
        </div>
        <ul className="mx-auto mt-8 grid w-full max-w-[26rem] grid-cols-3 gap-2 text-center">
          {TRUST.map(([Icon, label]) => (
            <li key={label} className="flex flex-col items-center gap-1.5 text-[11px] font-semibold uppercase leading-tight tracking-wide text-zinc-500">
              <Icon size={18} strokeWidth={1.75} className="text-zinc-900" />{label}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export function SignInPage() {
  const redirect = safePath(useSearchParams()[0].get("redirect"));
  const toSignUp = redirect ? `/sign-up?redirect=${encodeURIComponent(redirect)}` : "/sign-up";
  return (
    <Shell mode={redirect === "/checkout" ? "checkout" : "in"}>
      <Seo title="Sign in" noindex />
      <div data-testid="sign-in-page">
        <SignIn fallback={<FormSkeleton />} routing="path" path="/sign-in" signUpUrl={toSignUp} withSignUp forceRedirectUrl={redirect || undefined} appearance={authAppearance} />
      </div>
    </Shell>
  );
}

export function SignUpPage() {
  const redirect = safePath(useSearchParams()[0].get("redirect"));
  return (
    <Shell mode={redirect === "/checkout" ? "checkout" : "up"}>
      <Seo title="Create account" noindex />
      <div data-testid="sign-up-page">
        <SignUp fallback={<FormSkeleton />} routing="path" path="/sign-up" signInUrl="/sign-in" forceRedirectUrl={redirect || undefined} appearance={authAppearance} />
      </div>
    </Shell>
  );
}
