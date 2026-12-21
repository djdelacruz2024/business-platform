"use client";

import { useActionState } from "react";

import { createBusiness, renameBusiness } from "./business-actions";

export function BusinessForm({ mode, currentName }: { mode: "create" | "rename"; currentName?: string }) {
  const [state, action, pending] = useActionState(
    mode === "create" ? createBusiness : renameBusiness,
    undefined,
  );

  return (
    <form action={action} className="flex w-full max-w-sm flex-col gap-2 text-left">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {mode === "create" ? "Business name" : "Rename your business"}
        <input
          name="name"
          defaultValue={currentName}
          required
          maxLength={100}
          placeholder={mode === "create" ? "e.g. Sunrise Hair Studio" : undefined}
          className="rounded-md border border-zinc-300 px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>
      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {pending ? "Saving…" : mode === "create" ? "Create business" : "Save name"}
      </button>
    </form>
  );
}
