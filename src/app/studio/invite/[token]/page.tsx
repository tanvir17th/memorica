import { AuthFrame } from "@/components/studio/AuthFrame";
import { NewPasswordForm } from "@/components/studio/AuthForms";
import { db } from "@/db/client";
import { inviteDetails } from "@/server/auth/flow";
import { csrfToken } from "@/server/csrf";
import { adminBase } from "@/server/env";

export const metadata = { title: "Invitation" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const base = adminBase();
  const { token } = await params;
  const details = await inviteDetails(db, token);
  return (
    <AuthFrame title={details ? `Welcome, ${details.name}` : "Invitation"}>
      {details ? (
        <>
          <p className="small">You’ve been invited as {details.role === "owner" ? "an Owner" : "an Editor"}. Choose a password; at your first sign-in you’ll set up an authenticator app.</p>
          <NewPasswordForm base={base} csrf={csrfToken("anon")} token={token} mode="invite" email={details.email} />
        </>
      ) : (
        <div className="notice error" role="alert">This invitation is invalid, used or expired. Ask an Owner for a new one.</div>
      )}
    </AuthFrame>
  );
}
