"use client";

import { useActionState, useTransition, type FormEvent } from "react";

/**
 * useActionState without React 19's automatic form reset. `<form action>` resets every
 * uncontrolled field after each submission, which loses unsaved edits when validation fails
 * and desyncs controlled selects (a reset category <select> silently submitted the first
 * option). Here the form is submitted manually, including the clicked button's name/value.
 */
export function useFormAction<S extends object>(action: (prev: S, formData: FormData) => Promise<S>, initial: S) {
  const [state, dispatch, pending] = useActionState<S, FormData>(action, initial as Awaited<S>);
  const [, startTransition] = useTransition();
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(formData));
  };
  return { state, pending, onSubmit };
}
