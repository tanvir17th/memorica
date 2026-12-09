"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FocusEvent, type FormEvent } from "react";
import {
  fieldErrorsOf,
  inquirySchema,
  MEETING_PREFERENCES,
  type InquiryFieldErrors,
  type InquiryInput,
} from "@/lib/inquiry-schema";
import { submitInquiry } from "./actions";

type Field = keyof InquiryInput;

type Categories = { slug: string; name: string }[];

/** FR-2.3: pre-selects the event type from `?category=` (the "Book A Call" buttons on category pages). Render inside <Suspense>. */
export function PrefilledContactForm({ categories }: { categories: Categories }) {
  const requested = useSearchParams().get("category");
  const initialType = requested && categories.some((c) => c.slug === requested) ? requested : "";
  return <ContactForm key={initialType} categories={categories} initialType={initialType} />;
}

/** FR-7.1/7.2: validated on blur and on submit; errors announced and linked to their fields. */
export function ContactForm({ categories, initialType = "" }: { categories: Categories; initialType?: string }) {

  const [eventType, setEventType] = useState(initialType);
  const [errors, setErrors] = useState<InquiryFieldErrors>({});
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  // Spam signals (D-30): when the form appeared, and the page the visitor came from.
  const shownAt = useRef(0);
  const source = useRef<string | null>(null);
  useEffect(() => {
    shownAt.current = Date.now();
    try {
      const ref = document.referrer && new URL(document.referrer);
      source.current = ref && ref.origin === location.origin && ref.pathname !== location.pathname ? ref.pathname : location.pathname + location.search;
    } catch {
      source.current = location.pathname;
    }
  }, []);

  const read = (form: HTMLFormElement): InquiryInput => {
    const fd = new FormData(form);
    const s = (k: string) => String(fd.get(k) ?? "");
    return {
      fullName: s("fullName"),
      email: s("email"),
      phone: s("phone"),
      eventType: s("eventType"),
      eventTypeOther: s("eventTypeOther"),
      meetingPreference: s("meetingPreference") as InquiryInput["meetingPreference"],
      guestCount: s("guestCount"),
      targetDate: s("targetDate"),
      companyWebsite: s("companyWebsite"),
      message: s("message"),
      consent: (fd.get("consent") === "on") as true,
    };
  };

  /** Re-validate one field after the visitor leaves it (only once it has been flagged or touched). */
  const validateField = (name: Field, form: HTMLFormElement | null) => {
    if (!form) return;
    const result = inquirySchema.safeParse(read(form));
    const next = result.success ? {} : fieldErrorsOf(result.error);
    setErrors((prev) => ({ ...prev, [name]: next[name] }));
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setStatus(null);
    const data = read(form);
    const result = inquirySchema.safeParse(data);
    if (!result.success) {
      const fieldErrors = fieldErrorsOf(result.error);
      setErrors(fieldErrors);
      const first = Object.keys(fieldErrors)[0];
      form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setErrors({});
    const signals = {
      honeypot: String(new FormData(form).get("fax_number") ?? ""),
      elapsedMs: shownAt.current ? Date.now() - shownAt.current : 0,
      source: source.current,
    };
    startTransition(async () => {
      const res = await submitInquiry(data, signals);
      if (res.ok) {
        form.reset();
        setEventType("");
        shownAt.current = Date.now();
        setStatus({ ok: true, message: "Thank you! We've received your request and will be in touch within 24 hours." });
      } else {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        setStatus({ ok: false, message: res.message });
      }
    });
  };

  const fieldProps = (name: Field) => ({
    id: name,
    name,
    "aria-invalid": errors[name] ? (true as const) : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
    onBlur: (e: FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => validateField(name, e.currentTarget.form),
  });
  const errorFor = (name: Field) =>
    errors[name] ? (
      <p id={`${name}-error`} className="mt-1.5 text-sm text-red-600">
        {errors[name]}
      </p>
    ) : null;

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      // A flagged field is re-checked as the visitor types, so its error clears as soon as it is fixed.
      // Clearing it on blur instead would shift the layout mid-click (e.g. the consent box jumps away).
      onChange={(e) => {
        const name = (e.target as unknown as HTMLInputElement).name as Field;
        if (errors[name]) validateField(name, e.currentTarget);
      }} className="space-y-5" aria-describedby="form-status">
      <div id="form-status" role="status" aria-live="polite">
        {status && (
          <p className={`rounded-xl border p-4 text-center font-medium ${status.ok ? "border-green-300 bg-green-50 text-green-800" : "border-amber-300 bg-amber-50 text-amber-900"}`}>
            {status.message}
          </p>
        )}
      </div>

      <div>
        <label className="form-label" htmlFor="fullName">Your Name *</label>
        <input className="form-input" type="text" autoComplete="name" placeholder="e.g. John Smith" required {...fieldProps("fullName")} />
        {errorFor("fullName")}
      </div>
      <div>
        <label className="form-label" htmlFor="email">Email Address *</label>
        <input className="form-input" type="email" autoComplete="email" placeholder="your@email.com" required {...fieldProps("email")} />
        {errorFor("email")}
      </div>
      <div>
        <label className="form-label" htmlFor="phone">Phone Number</label>
        <input className="form-input" type="tel" autoComplete="tel" placeholder="+880 1XXX XXXXXX" {...fieldProps("phone")} />
        {errorFor("phone")}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="form-label" htmlFor="eventType">Event Type *</label>
          <select className="form-input cursor-pointer" required value={eventType} {...fieldProps("eventType")} onChange={(e) => setEventType(e.target.value)}>
            <option value="">Select type</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
            <option value="other">Other</option>
          </select>
          {errorFor("eventType")}
        </div>
        <div>
          <label className="form-label" htmlFor="meetingPreference">Meeting Preference</label>
          <select className="form-input cursor-pointer" defaultValue="" {...fieldProps("meetingPreference")}>
            <option value="">Select time</option>
            {MEETING_PREFERENCES.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </div>
      </div>
      {eventType === "other" && (
        <div>
          <label className="form-label" htmlFor="eventTypeOther">What kind of event? *</label>
          <input className="form-input" type="text" placeholder="e.g. Product photoshoot" {...fieldProps("eventTypeOther")} />
          {errorFor("eventTypeOther")}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="form-label" htmlFor="targetDate">Preferred Event Date *</label>
          <input className="form-input" type="date" required {...fieldProps("targetDate")} />
          {errorFor("targetDate")}
        </div>
        <div>
          <label className="form-label" htmlFor="guestCount">Estimated Guests</label>
          <input className="form-input" type="number" inputMode="numeric" min={1} placeholder="e.g. 150" {...fieldProps("guestCount")} />
          {errorFor("guestCount")}
        </div>
      </div>
      <div>
        <label className="form-label" htmlFor="companyWebsite">Company / Website (optional)</label>
        <input className="form-input" type="url" autoComplete="url" placeholder="https://your-website.com" {...fieldProps("companyWebsite")} />
        {errorFor("companyWebsite")}
      </div>
      <div>
        <label className="form-label" htmlFor="message">Event Description *</label>
        <textarea
          className="form-input min-h-[100px] resize-y"
          rows={4}
          required
          placeholder="Tell us about your event vision, special requirements, or any questions you have..."
          {...fieldProps("message")}
        />
        {errorFor("message")}
      </div>
      <div>
        <div className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 h-5 w-5 accent-brand-violet" required {...fieldProps("consent")} />
          <label htmlFor="consent" className="text-sm text-gray-600">
            I agree that Memorica may use these details to respond to my enquiry, as described in the{" "}
            <Link href="/privacy" className="text-brand-violet hover:underline">Privacy Policy</Link>.
          </label>
        </div>
        {errorFor("consent")}
      </div>
      {/* Honeypot (D-30): hidden from people and assistive tech; form-filling bots complete it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="fax_number">Fax number (leave empty)</label>
        <input id="fax_number" name="fax_number" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <button type="submit" className="submit-btn" disabled={pending}>
        {pending ? "Sending…" : "Send My Request →"}
      </button>
    </form>
  );
}
