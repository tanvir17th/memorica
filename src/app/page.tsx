/** Phase 1 placeholder — replaced by the ported home page in Phase 2. */
export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-brand-lavender px-6 text-center">
      <h1 className="font-display text-5xl text-brand-navy">Memorica</h1>
      <p className="max-w-md text-gray-500">
        Phase 1 scaffold is running. The public pages are ported in Phase 2 — the original
        site lives in <code className="rounded bg-brand-lilac px-1.5 py-0.5 text-brand-violet">legacy/</code>.
      </p>
    </main>
  );
}
