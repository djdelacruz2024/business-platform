"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { apiRequest } from "@/lib/api";
import { getVerifiedSession } from "@/lib/supabase/session";

export type GenerateState = { error?: string } | undefined;

/** Asks the backend to write a new draft with AI. Takes a while: the model writes it live. */
export async function generateWebsite(): Promise<GenerateState> {
  const session = await getVerifiedSession();
  if (!session) redirect("/login");

  const result = await apiRequest(
    "POST",
    "/business/website/generate",
    session.accessToken,
    undefined,
    150_000,
  );
  if (!result.ok) {
    return {
      error:
        result.status === 0
          ? "Generating took too long or the backend couldn't be reached. Please try again."
          : result.error,
    };
  }

  refresh(); // Re-render the dashboard with the new draft.
  return undefined;
}
