"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/admin/ui";
import { createEvent, type EventFormState } from "./actions";

export function NewEventForm({ categories }: { categories: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<EventFormState, FormData>(createEvent, {});
  return (
    <form action={action} className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-4 font-semibold text-slate-800">New event</h2>
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
        <div>
          <label htmlFor="new-title" className="mb-1.5 block text-sm font-medium text-slate-700">Title</label>
          <input id="new-title" name="title" required maxLength={255} placeholder="e.g. Rahman–Khan Wedding" className="admin-input" />
        </div>
        <div>
          <label htmlFor="new-category" className="mb-1.5 block text-sm font-medium text-slate-700">Category</label>
          <select id="new-category" name="categoryId" required className="admin-input">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <button type="submit" disabled={pending} className="admin-btn">{pending ? "Creating…" : "Create draft"}</button>
      </div>
    </form>
  );
}
