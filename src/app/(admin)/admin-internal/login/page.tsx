import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { adminBase } from "@/lib/admin/config";
import { getSession } from "@/lib/admin/session";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };
// Reads the session cookie on every request.
export const instant = false;

export default async function SignInPage() {
  if (await getSession()) redirect(adminBase());

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Image src="/logo.svg" alt="Memorica" width={148} height={56} className="mb-4 h-12 w-auto" priority />
          <h1 className="text-xl font-semibold text-brand-navy">Sign in to Memorica Studio</h1>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <SignInForm />
        </div>
      </div>
    </main>
  );
}
