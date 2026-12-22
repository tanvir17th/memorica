import { cookies } from "next/headers";
import { renderSVG } from "uqr";
import { AuthFrame } from "@/components/studio/AuthFrame";
import { CodeForm } from "@/components/studio/AuthForms";
import { db } from "@/db/client";
import { codeStep } from "@/server/auth/flow";
import { mfaCookieName } from "@/server/auth/session";
import { csrfToken } from "@/server/csrf";
import { adminBase } from "@/server/env";

export const metadata = { title: "Two-step sign-in" };

export default async function CodePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const base = adminBase();
  const q = await searchParams;
  const next = typeof q.next === "string" && q.next.startsWith(`${base}`) ? q.next : null;
  const token = (await cookies()).get(mfaCookieName())?.value ?? null;
  const step = token && /^[A-Za-z0-9_-]{20,100}$/.test(token) ? await codeStep(db, token) : null;
  if (!step) {
    return (
      <AuthFrame title="Two-step sign-in">
        <div className="notice" role="status">This sign-in has expired.</div>
        <a className="btn primary full" href={`${base}/login`}>Sign in again</a>
      </AuthFrame>
    );
  }
  const qrSvg = step.setup ? renderSVG(step.setup.uri, { border: 1 }) : null;
  return (
    <AuthFrame title={step.enrol ? "Set up two-step sign-in" : "Two-step sign-in"}>
      <CodeForm base={base} csrf={csrfToken("anon")} next={next} enrol={step.enrol} qrSvg={qrSvg} secret={step.setup?.secret ?? null} />
    </AuthFrame>
  );
}
