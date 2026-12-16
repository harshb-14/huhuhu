import { Fragment } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import Seo from "@/components/common/Seo";
import { useStore } from "@/lib/store";

// Seller and Grievance Officer details (Consumer Protection (E-Commerce) Rules, 2020), managed in Admin > Theme & Store.
function Business({ b, email }) {
  const rows = [["Seller", b.legal_name], ["Registered address", b.business_address], ["GSTIN", b.gstin], ["Grievance Officer", b.grievance_name],
    ["Grievance email", b.grievance_email || email], ["Grievance phone", b.grievance_phone]].filter((r) => r[1]);
  if (!rows.length) return null;
  return (
    <dl data-testid="business-details" className="mt-8 border-2 border-black p-5 grid sm:grid-cols-[180px_1fr] gap-x-4 gap-y-2 text-sm">
      {rows.map(([k, v]) => <Fragment key={k}><dt className="chip text-zinc-500">{k}</dt><dd className="break-words">{v}</dd></Fragment>)}
    </dl>
  );
}

export default function Policy() {
  const { slug } = useParams();
  const { config } = useStore();
  const all = config.content.policies;
  if (!all.length) return <div className="h-96" />;
  const page = all.find((p) => p.slug === slug);
  if (!page) return <Navigate to={`/policies/${all[0].slug}`} replace />;
  const { title, items } = page;
  return (
    <div data-testid={`policy-${slug}`} className="max-w-[900px] mx-auto px-4 md:px-8 py-14">
      <Seo title={title} description={`${title} for HuHuHu orders across India: how it works, timelines and how to reach us. Read the full policy before you shop.`} />
      <div className="flex flex-wrap gap-2 mb-10">
        {all.map((p) => <Link key={p.slug} to={`/policies/${p.slug}`} data-testid={`policy-tab-${p.slug}`} className={`chip px-3 py-2 border ${p.slug === slug ? "bg-black text-white border-black" : "border-zinc-300 hover:border-black"}`}>{p.title}</Link>)}
      </div>
      <h1 className="font-display text-4xl sm:text-5xl md:text-6xl uppercase break-words">{title}</h1>
      <div className="mt-10 divide-y divide-zinc-200 border-y border-zinc-200">
        {items.map(({ q, a }) => <section key={q} className="py-6"><h2 className="font-bold text-lg">{q}</h2><p className="text-zinc-600 mt-2 leading-relaxed">{a}</p></section>)}
      </div>
      {slug === "contact" && config.support_email && <p className="mt-6">Email: <a className="underline" href={`mailto:${config.support_email}`}>{config.support_email}</a></p>}
      {["contact", "grievance", "terms"].includes(slug) && <Business b={config.business || {}} email={config.support_email} />}
      <Link to="/support" data-testid="policy-raise-ticket" className="btn-red inline-flex h-12 px-6 text-xs items-center mt-8">Raise a ticket · resolved in 48 hours</Link>
    </div>
  );
}
