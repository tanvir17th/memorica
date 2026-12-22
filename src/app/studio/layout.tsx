/**
 * Root layout of the admin (its own root: the public pages use the Pages
 * Router and are not affected). Never indexed (SEC-107); every page is
 * rendered per request, behind the proxy's security headers.
 */
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./admin.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Memorica admin", template: "%s · Memorica admin" },
  robots: { index: false, follow: false, nocache: true },
  referrer: "same-origin",
};

export const viewport: Viewport = { themeColor: "#0c0907", width: "device-width", initialScale: 1 };

export default function StudioRoot({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="studio">
        <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500&family=Prata&display=swap" />
        {children}
      </body>
    </html>
  );
}
