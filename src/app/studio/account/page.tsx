import { ChangePasswordForm } from "@/components/studio/AuthForms";
import { Shell } from "@/components/studio/Shell";
import { requirePage } from "@/server/page-auth";

export const metadata = { title: "Your account" };

export default async function AccountPage() {
  const { session, base, csrf } = await requirePage("account.self", "/account");
  return (
    <Shell session={session} base={base} csrf={csrf} active="account">
      <h1>Your account</h1>
      <div className="card">
        <p><strong>{session.user.name}</strong> · {session.user.email} · {session.user.role === "owner" ? "Owner" : "Editor"}</p>
        <p className="small muted">You are signed out after 30 minutes without activity, and after 12 hours in any case.</p>
      </div>
      <div className="card">
        <h2>Change password</h2>
        <ChangePasswordForm base={base} csrf={csrf} email={session.user.email} />
      </div>
    </Shell>
  );
}
