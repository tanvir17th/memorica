import { Users } from "@/components/studio/Owner";
import { NotAllowed, Shell } from "@/components/studio/Shell";
import { db } from "@/db/client";
import { listUsers } from "@/server/auth/users";
import { requirePage } from "@/server/page-auth";

export const metadata = { title: "Admins" };

export default async function UsersPage() {
  const { session, base, csrf, allowed } = await requirePage("users.manage", "/users");
  if (!allowed) return <Shell session={session} base={base} csrf={csrf} active="users"><h1>Admins</h1><NotAllowed /></Shell>;
  const users = (await listUsers(db)).map((u) => ({ ...u, lastLoginAt: u.lastLoginAt?.toISOString() ?? null, createdAt: u.createdAt.toISOString() }));
  return (
    <Shell session={session} base={base} csrf={csrf} active="users">
      <h1>Admins</h1>
      <p className="muted small">Everyone signs in with a password and an authenticator app. There must always be at least one active Owner.</p>
      <Users base={base} csrf={csrf} me={session.user.id} initial={users} />
    </Shell>
  );
}
