import type { Metadata } from "next";

/** Never indexed, never followed, never cached, never leaks its URL as a Referer (FR-10.3, D-16). */
export const metadata: Metadata = {
  title: { template: "%s · Memorica Studio", default: "Memorica Studio" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-slate-50 text-slate-800">{children}</div>;
}
