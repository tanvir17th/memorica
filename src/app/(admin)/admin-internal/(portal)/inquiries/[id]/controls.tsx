"use client";

import { useState, useTransition } from "react";
import { Card, FormMessage } from "@/components/admin/ui";
import { useFormAction } from "@/components/admin/use-form-action";
import { deleteInquiry, resendNotification, setInquiryStatus, updateInquiry, type InquiryFormState } from "../actions";
import { INQUIRY_STATUS, type InquiryStatus } from "../status";

export function InquiryControls({ id, status, notes, mailto, name }: { id: string; status: InquiryStatus; notes: string | null; mailto: string; name: string }) {
  const { state, pending, onSubmit } = useFormAction<InquiryFormState>(updateInquiry.bind(null, id), {});
  const [busy, start] = useTransition();
  const disabled = pending || busy;

  return (
    <>
      <Card title="Reply">
        <div className="flex flex-col gap-2">
          <a href={mailto} className="admin-btn" onClick={() => status === "new" && start(() => setInquiryStatus(id, "contacted"))}>Reply by email</a>
          <p className="text-xs text-slate-500">Opens your email app. A new inquiry is marked as contacted.</p>
        </div>
      </Card>

      <Card title="Status & notes">
        <form onSubmit={onSubmit} className="space-y-4">
          <FormMessage state={state} />
          <div>
            <label htmlFor="status" className="mb-1.5 block text-sm font-medium text-slate-700">Status</label>
            <select id="status" name="status" key={status} defaultValue={status} className="admin-input">
              {(Object.keys(INQUIRY_STATUS) as InquiryStatus[]).map((s) => <option key={s} value={s}>{INQUIRY_STATUS[s].label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="adminNotes" className="mb-1.5 block text-sm font-medium text-slate-700">Private notes</label>
            <textarea id="adminNotes" name="adminNotes" rows={5} maxLength={5000} defaultValue={notes ?? ""} placeholder="e.g. Called on Sunday, sending a quote" className="admin-input" />
            {state.fieldErrors?.adminNotes && <p className="mt-1.5 text-sm text-red-600">{state.fieldErrors.adminNotes}</p>}
          </div>
          <button type="submit" disabled={disabled} className="admin-btn w-full">{pending ? "Saving…" : "Save"}</button>
        </form>
      </Card>

      <Card title="More">
        <div className="flex flex-col items-start gap-3 text-sm">
          {status === "spam" ? (
            <button type="button" disabled={disabled} onClick={() => start(() => setInquiryStatus(id, "new"))} className="font-medium text-brand-violet hover:underline">Not spam: move to inbox</button>
          ) : (
            <button type="button" disabled={disabled} onClick={() => start(() => setInquiryStatus(id, "spam"))} className="font-medium text-slate-600 hover:underline">Mark as spam</button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => confirm(`Delete the inquiry from ${name} permanently? Use this when someone asks for their data to be removed.`) && start(() => deleteInquiry(id))}
            className="font-medium text-red-600 hover:underline"
          >
            Delete permanently
          </button>
        </div>
      </Card>
    </>
  );
}

export function NotificationStatus({ id, sentAt, error, configured }: { id: string; sentAt: string | null; error: string | null; configured: boolean }) {
  const [result, setResult] = useState<{ error?: string; success?: string }>({});
  const [busy, start] = useTransition();
  return (
    <Card title="Email notification">
      <FormMessage state={result} />
      {sentAt ? (
        <p className="text-sm text-slate-600">Sent {sentAt}.</p>
      ) : !configured ? (
        <p className="text-sm text-slate-600">Email is not set up, so no notification was sent.</p>
      ) : (
        <>
          <p className="text-sm text-amber-800">{error ? `Not sent: ${error}` : "Not sent yet."}</p>
          <button type="button" disabled={busy} onClick={() => start(async () => setResult(await resendNotification(id)))} className="admin-btn-secondary mt-3 min-h-9 w-full text-sm">
            {busy ? "Sending…" : "Send email again"}
          </button>
        </>
      )}
    </Card>
  );
}
