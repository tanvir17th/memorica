import type { ReactNode } from "react";

/** Centered divider + display heading + optional lead, as used across the legacy pages. */
export function SectionHeading({
  title,
  lead,
  as: Tag = "h2",
  size = "lg",
  className = "mb-14",
}: {
  title: ReactNode;
  lead?: ReactNode;
  as?: "h1" | "h2";
  size?: "lg" | "md";
  className?: string;
}) {
  return (
    <div className={`fade-up text-center ${className}`}>
      <div className="divider" />
      <Tag
        className={`font-display leading-tight text-brand-navy ${size === "lg" ? "mb-4 text-3xl md:text-5xl" : "mb-4 text-3xl md:text-4xl"}`}
      >
        {title}
      </Tag>
      {lead && <p className="mx-auto max-w-2xl text-gray-500">{lead}</p>}
    </div>
  );
}

/** Gradient page hero (events, services, gallery, journey, about, category pages). */
export function PageHero({
  title,
  subtitle,
  background,
  backgroundOpacity = 0.18,
  serifSubtitle = false,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  background?: ReactNode;
  backgroundOpacity?: number;
  serifSubtitle?: boolean;
}) {
  return (
    <header className="page-hero">
      {background && (
        <div className="absolute inset-0" style={{ opacity: backgroundOpacity }} aria-hidden="true">
          {background}
        </div>
      )}
      <div className="relative z-10 px-4 text-center text-white">
        <h1 className="animate-fade-up mb-3 font-display text-4xl md:text-6xl">{title}</h1>
        {subtitle && (
          <p className={`animate-fade-up mx-auto max-w-xl text-lg text-white/80 [animation-delay:.2s] ${serifSubtitle ? "font-display text-xl" : ""}`}>
            {subtitle}
          </p>
        )}
      </div>
    </header>
  );
}
