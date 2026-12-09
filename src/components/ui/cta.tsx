import Link from "next/link";
import { Icon } from "@/components/ui/icon";

/** "Book A Call" — pink→violet gradient button used on events/services; pre-selects the category (FR-2.3). */
export function BookCallButton({ category, label = "Book A Call" }: { category?: string; label?: string }) {
  return (
    <Link
      href={category ? `/contact?category=${category}` : "/contact"}
      className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-pink-500 to-violet-500 px-6 py-2.5 font-medium text-white transition-all hover:scale-105 hover:from-pink-600 hover:to-violet-600"
    >
      {label} <Icon name="arrow-up-right" size={18} />
    </Link>
  );
}

/** Solid violet pill button with an arrow ("Explore All Services", "View Gallery" …). */
export function PillLink({ href, children, variant = "violet" }: { href: string; children: React.ReactNode; variant?: "violet" | "white" }) {
  const styles =
    variant === "violet"
      ? "bg-brand-violet text-white hover:bg-brand-violet-dark"
      : "bg-white text-brand-navy hover:bg-purple-50 font-semibold";
  return (
    <Link href={href} className={`inline-flex items-center gap-2 rounded-full px-8 py-2.5 font-medium transition-colors ${styles}`}>
      {children}
      <Icon name="arrow-right" size={18} />
    </Link>
  );
}

/** Gradient call-to-action panel closing most pages. */
export function CtaPanel({ title, text, href = "/contact", label, rounded = true }: { title: string; text: string; href?: string; label: string; rounded?: boolean }) {
  return (
    <div className={`fade-up bg-gradient-to-r from-brand-navy via-brand-plum to-brand-violet px-8 py-16 text-center ${rounded ? "rounded-3xl" : ""}`}>
      <h2 className="mb-4 font-display text-3xl text-white md:text-4xl">{title}</h2>
      <p className="mx-auto mb-8 max-w-xl text-white/80">{text}</p>
      <Link href={href} className="inline-block rounded-xl bg-white px-8 py-3 font-semibold text-brand-violet shadow-lg transition-all hover:scale-105 hover:bg-purple-50">
        {label}
      </Link>
    </div>
  );
}
