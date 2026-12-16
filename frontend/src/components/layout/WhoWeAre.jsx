import { Link } from "react-router-dom";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const PARTS = [
  [null, "HuHuHu started with one simple idea: clothes should say something. Every design we drop carries a story, from the memes your group chat runs on to the places, festivals and inside jokes that make growing up in India what it is. That is what we mean by Beyond Trends. Every Outfit Tells a Story."],
  ["The fit comes first", "We make heavyweight hoodies, oversized tees and sweatpants that are cut to be worn together. Build a full fit in the Fit Builder, see it on a real person, and add the whole look to your bag in one go."],
  ["Designed in India, for India", "Every graphic is designed in India. We ship across the country, take secure UPI and card payments, and keep exchanges simple, so the only thing you think about is what to wear next."],
  ["Talk to us", "Something not right with an order? Raise a ticket from the Help menu and a real person from our team will get back to you. For everything else, follow the story on Instagram and LinkedIn."],
];

export default function WhoWeAre() {
  return (
    <div className="max-w-[1400px] mx-auto px-4 md:px-8 pb-10">
      <Accordion type="single" collapsible data-testid="footer-who-we-are" className="border border-zinc-300 bg-white px-5">
        <AccordionItem value="who" className="border-0">
          <AccordionTrigger data-testid="footer-who-we-are-toggle" className="font-bold text-[var(--brand)] hover:no-underline">Know the Story Behind HuHuHu</AccordionTrigger>
          <AccordionContent data-testid="footer-who-we-are-content" className="text-sm text-zinc-600 leading-relaxed max-w-4xl space-y-4">
            {PARTS.map(([h, t]) => <div key={t.slice(0, 12)}>{h && <p className="font-bold text-zinc-900 mb-1">{h}</p>}<p>{t}</p></div>)}
            <Link to="/about" data-testid="footer-who-we-are-more" className="inline-block font-bold text-[var(--brand)] underline underline-offset-4">Read our full story</Link>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
