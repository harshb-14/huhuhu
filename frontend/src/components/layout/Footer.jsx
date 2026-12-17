
import { Link } from "react-router-dom";
import Socials from "@/components/common/Socials";
import { useCachedGet } from "@/lib/api";
import { useStore } from "@/lib/store";
import Logo from "@/components/common/Logo";
import FooterSignup from "@/components/layout/FooterSignup";
import PaymentLogos from "@/components/common/PaymentLogos";
import WhoWeAre from "@/components/layout/WhoWeAre";
import InstagramStrip from "@/components/layout/InstagramStrip";

const Col = ({ title, children }) => (
  <div><p className="chip text-zinc-500 mb-4">{title}</p><div className="flex flex-col text-sm text-zinc-700 [&_a]:block [&_a]:py-2">{children}</div></div>
);

export default function Footer() {
  const { config } = useStore();
  const { site, policies } = config.content;
  const TAGLINE = site.tagline;
  const cols = useCachedGet("/collections", null, []);
  return (
    <footer className="border-t-2 border-zinc-900 bg-zinc-50 mt-20">
      <InstagramStrip />
      <div data-testid="footer-marquee" className="fest-skin overflow-hidden border-b border-zinc-200 py-5" aria-hidden>
        <div className="marquee marquee-slow flex gap-12 font-display uppercase text-6xl md:text-8xl leading-none whitespace-nowrap select-none">
          {[0, 1].map((k) => <span key={k} className="flex gap-12 text-zinc-200">{[TAGLINE, "Huhuhu"].filter(Boolean).map((t) => <span key={t} className="flex gap-12">{t}<span className="text-[var(--fest-gold)]">✦</span></span>)}</span>)}
        </div>
      </div>
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-14 grid grid-cols-2 md:grid-cols-5 gap-x-6 gap-y-10">
        <div className="col-span-2">
          <Logo className="h-16" />
          <p className="mt-4 font-bold">{TAGLINE}</p>
          <p className="mt-2 text-zinc-600 max-w-xs text-sm">{site.about}</p>
          <FooterSignup />
          <div className="mt-6">
            <p className="chip text-zinc-500 mb-2">Follow the story</p>
            <Socials testid="footer-socials" always />
          </div>
        </div>
        <Col title="Shop">
          {site.nav.map((l) => <Link key={l.to} to={l.to}>{l.label}</Link>)}
          <Link to="/blog" data-testid="footer-blog-link">Journal</Link>
        </Col>
        <Col title="Stories">{cols.map((c) => <Link key={c.slug} to={`/collections/${c.slug}`}>{c.title}</Link>)}</Col>
        <Col title="Help">
          <Link to="/about" data-testid="footer-about-link">About us</Link>
          <Link to="/support" data-testid="footer-raise-ticket">Raise a ticket</Link>
          <Link to="/track">Track your order</Link><Link to="/account">My orders & invoices</Link><Link to="/refer">Invite a friend, get ₹100</Link><Link to="/student">Student discount</Link>
          {policies.map((p) => <Link key={p.slug} to={`/policies/${p.slug}`}>{p.title}</Link>)}
          {config.support_email && <a href={`mailto:${config.support_email}`} className="break-all">{config.support_email}</a>}
        </Col>
      </div>
      <WhoWeAre />
      <div className="border-t border-zinc-200 py-5 px-4 md:px-8 max-w-[1400px] mx-auto flex flex-wrap justify-between gap-3 items-center">
        <span className="text-sm font-medium text-zinc-700 tracking-wide"><span className="mr-0.5">©</span> {new Date().getFullYear()} HuHuHu. Made in India, for India.</span>
        <span className="text-xs text-zinc-500">{[config.business?.legal_name, config.business?.gstin && `GSTIN ${config.business.gstin}`].filter(Boolean).join(" · ")}</span>
        <PaymentLogos size="sm" />
      </div>
    </footer>
  );
}
