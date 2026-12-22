"use client";
import { useState } from "react";
import { api } from "./api";

export function SignOutButton({ base, csrf }: { base: string; csrf: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button className="btn small" disabled={busy} onClick={async () => {
      setBusy(true);
      await api(base, csrf, "POST", "auth/logout");
      location.href = `${base}/login`;
    }}>Sign out</button>
  );
}
