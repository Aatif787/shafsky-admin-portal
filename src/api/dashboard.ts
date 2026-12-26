import { apiFetch } from "./client";
import type { AuditLogRecord } from "../types/dashboard";

export async function fetchIncomeToday(): Promise<number | null> {
  const { data } = await apiFetch<{ dailyRevenueINR?: number }>("/api/admin/dashboard");
  return data ? Number(data.dailyRevenueINR ?? 0) : null;
}

export async function fetchAuditLogs(): Promise<AuditLogRecord[]> {
  const { data } = await apiFetch<AuditLogRecord[]>("/api/admin/audit-logs?limit=8");
  return Array.isArray(data) ? data : [];
}
