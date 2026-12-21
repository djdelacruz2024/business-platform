"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { apiRequest } from "@/lib/api";
import { getVerifiedSession } from "@/lib/supabase/session";

export type BusinessFormState = { error?: string } | undefined;

async function saveBusiness(method: "POST" | "PATCH", formData: FormData): Promise<BusinessFormState> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name || name.length > 100) return { error: "Enter a name between 1 and 100 characters." };

  const session = await getVerifiedSession();
  if (!session) redirect("/login");

  const result = await apiRequest(method, "/business", session.accessToken, { name });
  if (!result.ok) {
    if (result.status === 422) return { error: "Enter a name between 1 and 100 characters." };
    return { error: result.error };
  }

  refresh(); // Re-render the dashboard with the saved business.
  return undefined;
}

export async function createBusiness(_prev: BusinessFormState, formData: FormData) {
  return saveBusiness("POST", formData);
}

export async function renameBusiness(_prev: BusinessFormState, formData: FormData) {
  return saveBusiness("PATCH", formData);
}
