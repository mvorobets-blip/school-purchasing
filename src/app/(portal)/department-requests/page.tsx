import { ChevronRight, ListChecks } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/portal/status-badge";
import { ForbiddenCard } from "@/components/portal/forbidden-card";
import { CLICKABLE_ROW, RowLink } from "@/components/portal/row-link";
import { Pagination } from "@/components/portal/pagination";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCurrentUser } from "@/lib/org/current-user";
import { formatSubmitted } from "@/lib/purchase/date";
import { decisionOkText } from "@/lib/purchase/decision-ok";
import { formatRequestNumber } from "@/lib/purchase/number";
import { PURCHASE_TYPE_LABEL, type PurchaseType } from "@/lib/purchase/form";
import { pageCount, pageFromParam, pageRange } from "@/lib/purchase/pagination";
import { isPurchaseStatus, STATUS_LABEL, type PurchaseStatus } from "@/lib/purchase/status";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

// «Заявки відділу»: усі подані заявки відділів, які людина схвалює, у будь-якому статусі, зокрема власні.
// Джерело — матриця прав у requirements/product.md, рядок «Бачити заявки» (approver: «власні й усі подані заявки
// свого відділу»); окремого AC немає. Хто не схвалює жодного відділу — «Not enough permissions» без даних.
// RLS (purchase_requests_select_visible) і так віддає лише ці рядки; фільтр за відділами тут — щоб адміністратор-схвалювач
// бачив лише свої відділи, а не всю школу.
// Вкладки-фільтри за статусом (?status=…, «All» — без фільтра) — наше рішення щодо вигляду, не вимога PM: лише звужують
// той самий список, з кількістю в кожній.

// Порядок вкладок: як іде заявка — на рішенні, потім результати рішення.
const STATUS_TABS: readonly PurchaseStatus[] = ["pending", "approved", "partially_approved", "returned", "rejected"];

// Адреса списку зі збереженим фільтром: «All» без ?status; вкладка веде на першу сторінку (без ?page), пагінація й
// перенаправлення — з ?page=N, як на інших списках.
const listHref = (status: PurchaseStatus | null, page?: number) => {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page !== undefined) params.set("page", String(page));
  const query = params.toString();
  return query ? `/department-requests?${query}` : "/department-requests";
};

export default async function DepartmentRequestsPage({ searchParams }: PageProps<"/department-requests">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { ok, page: pageParam, status: statusParam } = await searchParams;
  const page = pageFromParam(pageParam);
  // Невідомий статус — як «All»: фільтр лише звужує список, тож зайве значення в адресі нічого не ламає.
  const status = typeof statusParam === "string" && isPurchaseStatus(statusParam) ? statusParam : null;
  const loadError = <Alert variant="destructive">Could not load requests. Refresh the page.</Alert>;

  const supabase = await createClient();
  const membershipsRes = await supabase
    .from("department_members")
    .select("department_id")
    .eq("profile_id", user.id)
    .eq("is_approver", true);
  if (membershipsRes.error) return loadError;
  const departmentIds = membershipsRes.data.map((m) => m.department_id);

  if (departmentIds.length === 0) {
    return (
      <>
        <h1 className="text-2xl font-semibold">Department requests</h1>
        <ForbiddenCard hint="Only approvers see requests of their departments." backHref="/" backLabel="Back to home" />
      </>
    );
  }

  // Кількість для кожної вкладки (лише count, без рядків); «All» — їхня сума: інших статусів база не допускає
  // (purchase_requests_status_check). Сторінки по 50 (?page=N): номер за межами — на останню сторінку (як «My requests»).
  const countResults = await Promise.all(
    STATUS_TABS.map((s) =>
      supabase
        .from("purchase_requests")
        .select("id", { count: "exact", head: true })
        .in("department_id", departmentIds)
        .eq("status", s),
    ),
  );
  if (countResults.some((r) => r.error)) return loadError;
  const counts = Object.fromEntries(STATUS_TABS.map((s, i) => [s, countResults[i].count ?? 0])) as Record<PurchaseStatus, number>;
  const allCount = STATUS_TABS.reduce((sum, s) => sum + counts[s], 0);
  const total = status ? counts[status] : allCount;
  if (page > pageCount(total)) redirect(listHref(status, pageCount(total)));

  // Нові спершу; id — другий ключ, щоб порядок між сторінками був сталим, коли дати однакові.
  const { from, to } = pageRange(page);
  let rowsQuery = supabase
    .from("purchase_requests")
    .select("id, number, department_id, purchase_type, status, created_at")
    .in("department_id", departmentIds);
  if (status) rowsQuery = rowsQuery.eq("status", status);
  const [requestsRes, deptsRes] = await Promise.all([
    rowsQuery
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to),
    supabase.from("departments").select("id, name"),
  ]);
  if (requestsRes.error || deptsRes.error) return loadError;
  const names = new Map(deptsRes.data.map((d) => [d.id, d.name]));
  const requests = requestsRes.data;

  // Хто подав: лише ім'я й лише для заявок, які людина бачить (private.request_author_names), як на «Awaiting decision».
  const authorsRes = requests.length
    ? await supabase.rpc("request_author_names", { p_request_ids: requests.map((r) => r.id) })
    : null;
  if (authorsRes?.error) return loadError;
  const authorOf = new Map((authorsRes?.data ?? []).map((a) => [a.request_id, a.author_name]));
  const okText = decisionOkText(ok);

  return (
    <>
      <h1 className="text-2xl font-semibold">Department requests</h1>

      {/* Після рішення на сторінці заявки, відкритої звідси (returnTo=department), — те саме повідомлення, що на
          «Awaiting decision». */}
      {okText ? (
        <Alert role="status" data-testid="decision-message">
          {okText}
        </Alert>
      ) : null}

      {/* Вкладки — посилання (?status=…): активна — стан «ви тут» (bg-accent, aria-current), як пункт бічної панелі. */}
      <nav aria-label="Filter by status" className="flex flex-wrap gap-1" data-testid="status-tabs">
        {[
          { key: null, label: "All", count: allCount },
          ...STATUS_TABS.map((s) => ({ key: s, label: STATUS_LABEL[s], count: counts[s] })),
        ].map((tab) => {
          const current = tab.key === status;
          return (
            <Link
              key={tab.key ?? "all"}
              href={listHref(tab.key)}
              aria-current={current ? "page" : undefined}
              data-testid="status-tab"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                current && "bg-accent font-medium text-accent-foreground hover:bg-accent",
              )}
            >
              {tab.label}
              <span className="text-muted-foreground tabular-nums">{tab.count}</span>
            </Link>
          );
        })}
      </nav>

      {requests.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <ListChecks className="size-5" aria-hidden="true" />
            </span>
            <p className="font-medium" data-testid="no-department-requests">
              {status ? `No requests with status “${STATUS_LABEL[status]}”` : "No requests in your departments yet"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0">
          <Table data-testid="department-requests">
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Request</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>Author</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Purchase type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-10 pr-4">
                  <span className="sr-only">Open</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((r) => (
                <TableRow key={r.id} data-testid="department-request-row" className={cn("group", CLICKABLE_ROW)}>
                  <TableCell className="pl-4 font-mono tabular-nums">
                    <RowLink href={`/requests/${r.id}?from=department`} className="font-medium group-hover:text-accent-foreground">
                      {formatRequestNumber(r.number)}
                    </RowLink>
                  </TableCell>
                  <TableCell className="tabular-nums">{formatSubmitted(r.created_at)}</TableCell>
                  <TableCell data-testid="department-request-author">{authorOf.get(r.id) ?? "—"}</TableCell>
                  <TableCell>{names.get(r.department_id) ?? "—"}</TableCell>
                  <TableCell>{PURCHASE_TYPE_LABEL[r.purchase_type as PurchaseType] ?? r.purchase_type}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} />
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    <ChevronRight className="ml-auto size-4 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <Pagination page={page} total={total} href={(p) => listHref(status, p)} />
    </>
  );
}
