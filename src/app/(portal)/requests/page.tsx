import { ListChecks, Plus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyList, RequestTable } from "@/components/portal/request-list";
import { Pagination } from "@/components/portal/pagination";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/org/current-user";
import { messageFor } from "@/lib/org/messages";
import { pageCount, pageFromParam, pageRange } from "@/lib/purchase/pagination";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

// «Мої заявки»: лише власні заявки зі статусами (AC-FRM-10), «Purchase submitted» після подання (AC-FRM-11),
// порожній стан «You have not submitted any requests yet» (AC-FRM-14). Умова author_id + RLS: чужих рядків база не віддає.
export default async function MyRequestsPage({ searchParams }: PageProps<"/requests">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { ok, page: pageParam } = await searchParams;
  const page = pageFromParam(pageParam);
  const loadError = <Alert variant="destructive">Could not load requests. Refresh the page.</Alert>;

  const supabase = await createClient();
  // Сторінки по 50 (?page=N). Спершу точна кількість (лише count, без рядків): запит рядків за межами діапазону
  // PostgREST відхиляє (416), тож номер за межами — одразу перенаправлення на останню сторінку.
  const countRes = await supabase
    .from("purchase_requests")
    .select("id", { count: "exact", head: true })
    .eq("author_id", user.id);
  if (countRes.error) return loadError;
  const total = countRes.count ?? 0;
  if (page > pageCount(total)) redirect(`/requests?page=${pageCount(total)}`);

  // Нові спершу; id — другий ключ, щоб порядок між сторінками був сталим, коли дати однакові.
  const { from, to } = pageRange(page);
  const [requestsRes, deptsRes] = await Promise.all([
    supabase
      .from("purchase_requests")
      .select("id, number, department_id, purchase_type, status, created_at")
      .eq("author_id", user.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to),
    supabase.from("departments").select("id, name"),
  ]);
  if (requestsRes.error || deptsRes.error) return loadError;
  const names = new Map(deptsRes.data.map((d) => [d.id, d.name]));
  const requests = requestsRes.data;

  return (
    <>
      <div className="flex flex-wrap items-end gap-4">
        <h1 className="flex-1 text-2xl font-semibold">My requests</h1>
        <Link href="/requests/new" className={cn(buttonVariants())}>
          <Plus aria-hidden="true" />
          New purchase
        </Link>
      </div>

      {ok === "SUBMITTED" ? (
        <Alert role="status" data-testid="purchase-message">
          {messageFor("SUBMITTED")}
        </Alert>
      ) : null}

      {requests.length === 0 ? (
        <EmptyList icon={ListChecks} testId="no-requests">
          {messageFor("NO_REQUESTS")}
        </EmptyList>
      ) : (
        <RequestTable
          requests={requests}
          departmentNames={names}
          hrefFor={(id) => `/requests/${id}`}
          testIds={{ table: "my-requests", row: "request-row" }}
        />
      )}
      <Pagination page={page} total={total} href={(p) => `/requests?page=${p}`} />
    </>
  );
}
