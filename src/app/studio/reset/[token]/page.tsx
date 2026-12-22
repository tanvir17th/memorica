import { AuthFrame } from "@/components/studio/AuthFrame";
import { NewPasswordForm } from "@/components/studio/AuthForms";
import { db } from "@/db/client";
import { resetDetails } from "@/server/auth/flow";
import { csrfToken } from "@/server/csrf";
import { adminBase } from "@/server/env";

export const metadata = { title: "New password" };

export default async function ResetTokenPage({ params }: { params: Promise<{ token: string }> }) {
  const base = adminBase();
  const { token } = await params;
  const details = await resetDetails(db, token);
  return (
    <AuthFrame title="Choose a new password">
      {details ? (
        <NewPasswordForm base={base} csrf={csrfToken("anon")} token={token} mode="reset" email={details.email} />
      ) : (
        <>
          <div className="notice error" role="alert">This reset link is invalid, used or expired.</div>
          <a className="btn primary full" href={`${base}/reset`}>Ask for a new link</a>
        </>
      )}
    </AuthFrame>
  );
}
