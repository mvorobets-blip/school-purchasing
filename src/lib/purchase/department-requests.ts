import type { ListRequest } from "@/lib/purchase/list";
import { pageCount, pageRange } from "@/lib/purchase/pagination";
import type { PurchaseStatus } from "@/lib/purchase/status";
import { createClient } from "@/lib/supabase/server";

// Дані сторінки «Department requests»: усі заявки відділів, які людина схвалює, у будь-якому статусі, зокрема власні
// (матриця прав requirements/product.md, «Бачити заявки»). RLS (purchase_requests_select_visible) і так віддає лише ці
// рядки; фільтр за відділами — щоб адміністратор-схвалювач бачив лише свої відділи, а не всю школу.

// Порядок вкладок: як іде заявка — на рішенні, потім результати рішення.
export const STATUS_TABS: readonly PurchaseStatus[] = ["pending", "approved", "partially_approved", "returned", "rejected"];

type DepartmentRequests =
  | { kind: "error" }
  | { kind: "not-approver" }
  | { kind: "out-of-range"; lastPage: number }
  | {
      kind: "ok";
      counts: Record<PurchaseStatus, number>;
      allCount: number;
      total: number; // рядків у вибраній вкладці — для пагінації
      requests: ListRequest[];
      departmentNames: Map<string, string>;
      authors: Map<string, string | null>;
    };

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Кількість для кожної вкладки (лише count, без рядків); «All» — їхня сума: інших статусів база не допускає
// (purchase_requests_status_check).
async function countByStatus(supabase: Supabase, departmentIds: string[]) {
  const results = await Promise.all(
    STATUS_TABS.map((s) =>
      supabase.from("purchase_requests").select("id", { count: "exact", head: true }).in("department_id", departmentIds).eq("status", s),
    ),
  );
  if (results.some((r) => r.error)) return null;
  return Object.fromEntries(STATUS_TABS.map((s, i) => [s, results[i].count ?? 0])) as Record<PurchaseStatus, number>;
}

// Рядки сторінки: нові спершу; id — другий ключ, щоб порядок між сторінками був сталим, коли дати однакові.
async function loadRows(supabase: Supabase, departmentIds: string[], status: PurchaseStatus | null, page: number) {
  const { from, to } = pageRange(page);
  let query = supabase
    .from("purchase_requests")
    .select("id, number, department_id, purchase_type, status, created_at")
    .in("department_id", departmentIds);
  if (status) query = query.eq("status", status);
  const [rows, departments] = await Promise.all([
    query.order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to),
    supabase.from("departments").select("id, name"),
  ]);
  if (rows.error || departments.error) return null;
  return { requests: rows.data, departmentNames: new Map(departments.data.map((d) => [d.id, d.name])) };
}

// Хто подав: лише ім'я й лише для заявок, які людина бачить (private.request_author_names), як на «Awaiting decision».
async function loadAuthors(supabase: Supabase, requests: ListRequest[]) {
  if (requests.length === 0) return new Map<string, string | null>();
  const { data, error } = await supabase.rpc("request_author_names", { p_request_ids: requests.map((r) => r.id) });
  if (error) return null;
  return new Map((data ?? []).map((a) => [a.request_id, a.author_name]));
}

export async function loadDepartmentRequests(userId: string, status: PurchaseStatus | null, page: number): Promise<DepartmentRequests> {
  const supabase = await createClient();
  const memberships = await supabase.from("department_members").select("department_id").eq("profile_id", userId).eq("is_approver", true);
  if (memberships.error) return { kind: "error" };
  const departmentIds = memberships.data.map((m) => m.department_id);
  if (departmentIds.length === 0) return { kind: "not-approver" };

  const counts = await countByStatus(supabase, departmentIds);
  if (!counts) return { kind: "error" };
  const allCount = STATUS_TABS.reduce((sum, s) => sum + counts[s], 0);
  const total = status ? counts[status] : allCount;
  // Номер сторінки за межами — на останню (як «My requests»): запит рядків за межами PostgREST відхиляє (416).
  if (page > pageCount(total)) return { kind: "out-of-range", lastPage: pageCount(total) };

  const rows = await loadRows(supabase, departmentIds, status, page);
  if (!rows) return { kind: "error" };
  const authors = await loadAuthors(supabase, rows.requests);
  if (!authors) return { kind: "error" };
  return { kind: "ok", counts, allCount, total, ...rows, authors };
}
