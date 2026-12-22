import type { ReactNode } from "react";

/** The centred card used by the signed-out pages. */
export function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="auth">
      <div className="card">
        <div className="logo">Memorica</div>
        <div className="eyebrow">Admin</div>
        <hr className="gold-rule" />
        <h1 style={{ fontSize: 22 }}>{title}</h1>
        {children}
      </div>
    </main>
  );
}
