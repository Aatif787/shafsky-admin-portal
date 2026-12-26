import { apiFetch } from "./client";
import type { PasswordResult } from "./auth";

export interface StaffAccount {
  id: string;
  email: string;
  name: string | null;
  role: string;
  isActive: boolean;
}

/** Every staff account except super admins. The server allows super admins only. */
export async function getStaffAccounts() {
  return apiFetch<StaffAccount[]>("/api/admin/staff-accounts");
}

export async function setStaffPassword(
  accountId: string,
  yourPassword: string,
  newPassword: string
): Promise<PasswordResult> {
  const { error, status } = await apiFetch(`/api/admin/staff-accounts/${accountId}/password`, {
    method: "POST",
    body: JSON.stringify({ your_password: yourPassword, new_password: newPassword }),
  });
  if (!error) return { ok: true };
  if (status === 429) return { ok: false, error: "Too many tries. Wait one minute and try again." };
  if (status === 0)
    return { ok: false, error: "The server could not be reached. Check the internet and try again." };
  return { ok: false, error };
}
