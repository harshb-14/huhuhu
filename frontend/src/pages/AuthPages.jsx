import { SignIn, SignUp } from "@clerk/react";
import { Link, useSearchParams } from "react-router-dom";
import Logo from "@/components/common/Logo";
import Seo from "@/components/common/Seo";

function Shell({ children }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      <div className="hidden lg:flex relative overflow-hidden bg-[var(--brand)] p-14 flex-col justify-between">
        <Link to="/" className="w-fit"><Logo light className="h-14" /></Link>
        <div>
          <p className="font-marker text-2xl text-black">huhuhu...</p>
          <p className="font-display text-7xl xl:text-8xl leading-[.9] text-white uppercase">Join the<br />gang. Tell<br />your story.</p>
          <p className="mt-6 text-white/80 max-w-sm">Members get early drop access, order tracking and the secret code stash.</p>
        </div>
        <p className="chip text-white/70">Free shipping over ₹999 · Secure UPI payments · Tension-free exchange</p>
      </div>
      <div className="flex flex-col items-center justify-center p-6 gap-6">
        <Link to="/" className="lg:hidden"><Logo className="h-14" /></Link>
        {children}
      </div>
    </div>
  );
}

export function SignInPage() {
  const [sp] = useSearchParams();
  const r = sp.get("redirect");
  return <Shell><Seo title="Sign in" noindex /><div data-testid="sign-in-page"><SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp forceRedirectUrl={r || undefined} /></div></Shell>;
}

export function SignUpPage() {
  return <Shell><Seo title="Create account" noindex /><div data-testid="sign-up-page"><SignUp routing="path" path="/sign-up" signInUrl="/sign-in" /></div></Shell>;
}
