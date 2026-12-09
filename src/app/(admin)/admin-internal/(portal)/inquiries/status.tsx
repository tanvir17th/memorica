export const INQUIRY_STATUS = {
  new: { label: "New", className: "bg-sky-50 text-sky-800 ring-sky-200" },
  contacted: { label: "Contacted", className: "bg-violet-50 text-violet-800 ring-violet-200" },
  closed: { label: "Closed", className: "bg-slate-100 text-slate-700 ring-slate-200" },
  spam: { label: "Spam", className: "bg-red-50 text-red-700 ring-red-200" },
} as const;

export type InquiryStatus = keyof typeof INQUIRY_STATUS;

export function InquiryBadge({ status }: { status: InquiryStatus }) {
  const s = INQUIRY_STATUS[status];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${s.className}`}>{s.label}</span>;
}
