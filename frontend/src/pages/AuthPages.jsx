import { SignIn, SignUp } from "@clerk/react";
import { Link, useSearchParams } from "react-router-dom";
import Logo from "@/components/common/Logo";
import Seo from "@/components/common/Seo";

// Clerk renders the form itself; this only restyles it to sit flat inside our card.
const field = "h-11 rounded-xl border-zinc-200 shadow-none";
const authAppearance = {
  variables: { borderRadius: "0.75rem" },
  elements: {
    rootBox: "w-full",
    cardBox: "w-full shadow-none border-0 rounded-none bg-transparent",
    card: "w-full p-0 shadow-none border-0 bg-transparent gap-6",
    logoBox: "hidden",
    headerTitle: "text-2xl font-extrabold tracking-tight text-zinc-900",
    headerSubtitle: "text-zinc-500",
    socialButtonsBlockButton: `${field} hover:bg-zinc-50`,
    formFieldInput: field,
    formButtonPrimary: "h-11 rounded-xl bg-zinc-900 text-sm font-bold uppercase tracking-wider shadow-none hover:bg-[var(--brand)]",
    footer: "bg-transparent",
    footerActionLink: "font-bold text-[var(--brand)] hover:text-[var(--brand-dark)]",
  },
};

const PERKS = ["Early drop access", "Order tracking", "Member-only codes"];

function Shell({ children }) {
  return (
    <main className="min-h-screen grid place-items-center bg-zinc-100 p-4 sm:p-8">
      <div className="w-full max-w-[960px] grid grid-cols-1 md:grid-cols-[1.05fr_1fr] overflow-hidden rounded-3xl bg-white shadow-[0_24px_80px_-24px_rgba(0,0,0,.25)]">
        <aside className="relative hidden md:flex min-h-[600px] flex-col justify-between p-8 text-white">
          <img src="/auth-hero.webp" alt="" fetchPriority="high" decoding="async" className="absolute inset-0 h-full w-full object-cover object-top" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/40" />
          <Link to="/" className="relative w-fit"><Logo light eager className="h-12" /></Link>
          <div className="relative">
            <p className="chip flex items-center gap-3 text-white/90"><span className="h-px w-8 bg-[var(--brand)]" />Beyond trends</p>
            <h1 className="mt-3 font-display text-5xl uppercase leading-[.95]">Wear your<br /><span className="text-[var(--brand)]">story.</span></h1>
            <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/80">{PERKS.map((p) => <li key={p}>· {p}</li>)}</ul>
          </div>
        </aside>
        <section className="min-w-0 flex flex-col items-center justify-center gap-6 p-6 sm:p-10">
          <Link to="/" className="md:hidden"><Logo eager className="h-12" /></Link>
          {children}
        </section>
      </div>
    </main>
  );
}

export function SignInPage() {
  const redirect = useSearchParams()[0].get("redirect");
  return (
    <Shell>
      <Seo title="Sign in" noindex />
      <div data-testid="sign-in-page" className="w-full max-w-sm">
        <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp forceRedirectUrl={redirect || undefined} appearance={authAppearance} />
      </div>
    </Shell>
  );
}

export function SignUpPage() {
  return (
    <Shell>
      <Seo title="Create account" noindex />
      <div data-testid="sign-up-page" className="w-full max-w-sm">
        <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" appearance={authAppearance} />
      </div>
    </Shell>
  );
}
