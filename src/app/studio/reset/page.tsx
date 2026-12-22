import { AuthFrame } from "@/components/studio/AuthFrame";
import { ResetRequestForm } from "@/components/studio/AuthForms";
import { csrfToken } from "@/server/csrf";
import { adminBase } from "@/server/env";

export const metadata = { title: "Reset password" };

export default function ResetPage() {
  const base = adminBase();
  return (
    <AuthFrame title="Reset your password">
      <ResetRequestForm base={base} csrf={csrfToken("anon")} />
      <p className="small" style={{ marginTop: 16 }}><a href={`${base}/login`}>Back to sign-in</a></p>
    </AuthFrame>
  );
}
