import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/studio/AuthFrame";
import { LoginForm } from "@/components/studio/AuthForms";
import { csrfToken } from "@/server/csrf";
import { adminBase } from "@/server/env";
import { pageSession } from "@/server/page-auth";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const base = adminBase();
  const q = await searchParams;
  const next = typeof q.next === "string" && q.next.startsWith(`${base}`) ? q.next : null;
  if (await pageSession()) redirect(next ?? base);
  const expired = q.expired === "1";
  return (
    <AuthFrame title="Sign in">
      <LoginForm base={base} csrf={csrfToken("anon")} next={next}
        notice={expired ? <div className="notice" role="status">You were signed out after 30 minutes without activity. Unsaved text is kept on this device.</div> : null} />
    </AuthFrame>
  );
}
