import Image from "next/image";
import Link from "next/link";
import { requireAdminPage } from "@/lib/admin/auth";
import { adminBase } from "@/lib/admin/config";
import { signOut } from "../actions";
import { AdminNav } from "./admin-nav";

// Reads the session cookie on every request.
export const instant = false;

/** Signed-in shell. Each page re-checks the session too: layouts do not guard their pages. */
export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const { admin } = await requireAdminPage();
  const base = adminBase();

  return (
    <div className="md:flex">
      <aside className="border-b border-slate-200 bg-white md:sticky md:top-0 md:flex md:h-screen md:w-60 md:flex-col md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-5 py-4">
          <Link href={base} className="flex items-center gap-2">
            <Image src="/logo.svg" alt="Memorica" width={110} height={42} className="h-8 w-auto" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Studio</span>
          </Link>
        </div>
        <AdminNav base={base} />
        <div className="hidden border-t border-slate-200 px-5 py-4 md:mt-auto md:block">
          <p className="truncate text-sm font-medium text-slate-700">{admin.name}</p>
          <p className="mb-3 truncate text-xs text-slate-500">{admin.email}</p>
          <form action={signOut}>
            <button type="submit" className="text-sm font-medium text-brand-violet hover:underline">Sign out</button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-end gap-4 border-b border-slate-200 bg-white px-5 py-3 md:hidden">
          <span className="truncate text-sm text-slate-600">{admin.name}</span>
          <form action={signOut}>
            <button type="submit" className="text-sm font-medium text-brand-violet">Sign out</button>
          </form>
        </div>
        <main className="mx-auto max-w-5xl px-5 py-8 md:px-10 md:py-10">{children}</main>
      </div>
    </div>
  );
}
