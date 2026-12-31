"use client";

import { useActionState, useId } from "react";

import { createBusiness, saveBusinessDetails } from "./business-actions";
import { BUSINESS_FIELDS, type Business, type Field } from "./business-fields";

const inputClass =
  "rounded-md border border-zinc-300 px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900";
const buttonClass =
  "rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900";

/** For an owner who hasn't set up their business yet: just the name. */
export function CreateBusinessForm() {
  const [state, action, pending] = useActionState(createBusiness, undefined);

  return (
    <form action={action} className="flex w-full max-w-sm flex-col gap-2 text-left">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Business name
        <input
          name="name"
          required
          maxLength={100}
          placeholder="e.g. Sunrise Hair Studio"
          className={inputClass}
        />
      </label>
      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Saving…" : "Create business"}
      </button>
    </form>
  );
}

/** The business's name and details, edited and saved together. */
export function BusinessDetailsForm({ business }: { business: Business }) {
  const [state, action, pending] = useActionState(saveBusinessDetails, undefined);

  return (
    <form action={action} className="flex w-full max-w-sm flex-col gap-3 text-left">
      {BUSINESS_FIELDS.map((field) => (
        <FieldInput
          key={field.name}
          field={field}
          // After a refused save, keep what was typed; otherwise show what's saved.
          value={state?.values?.[field.name] ?? business[field.name] ?? ""}
          error={state?.fieldErrors?.[field.name]}
        />
      ))}
      <p className="text-xs text-zinc-500">
        Phone and contact email will be shown publicly on your website.
      </p>
      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      {state?.saved && !pending && (
        <p role="status" className="text-sm text-green-700 dark:text-green-400">
          Saved.
        </p>
      )}
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Saving…" : "Save details"}
      </button>
    </form>
  );
}

function FieldInput({ field, value, error }: { field: Field; value: string; error?: string }) {
  // Unique per copy: Next.js keeps earlier pages (and their IDs) hidden in the document.
  const errorId = useId();
  const props = {
    name: field.name,
    defaultValue: value,
    maxLength: field.maxLength,
    required: field.required,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
    className: inputClass,
  };

  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {field.label}
      {field.multiline ? (
        <textarea rows={3} {...props} />
      ) : (
        <input type="text" inputMode={field.inputMode} {...props} />
      )}
      {error && (
        <span id={errorId} className="text-sm font-normal text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </label>
  );
}
