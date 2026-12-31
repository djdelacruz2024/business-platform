"use client";

import { useActionState } from "react";

import { generateWebsite } from "./website-actions";

const buttonClass =
  "rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900";

/** The Generate / Regenerate button, with its pending and error states. */
export function GenerateWebsiteButton({ hasDraft }: { hasDraft: boolean }) {
  const [state, action, pending] = useActionState(generateWebsite, undefined);

  return (
    <form action={action} className="flex flex-col items-center gap-2">
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Writing your website…" : hasDraft ? "Regenerate website" : "Generate website"}
      </button>
      {pending && (
        <p role="status" className="text-xs text-zinc-500">
          This usually takes under a minute.
        </p>
      )}
      {state?.error && !pending && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  );
}
