import { ListChecks } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ForbiddenCard } from "@/components/portal/forbidden-card";
import { Pagination } from "@/components/portal/pagination";
import { EmptyList, RequestTable } from "@/components/portal/request-list";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/org/current-user";
import { decisionOkText } from "@/lib/purchase/decision-ok";
import { loadDepartmentRequests, STATUS_TABS } from "@/lib/purchase/department-requests";
import { pageFromParam } from "@/lib/purchase/pagination";
import { isPurchaseStatus, STATUS_LABEL, type PurchaseStatus } from "@/lib/purchase/status";
import { cn } from "@/lib/utils";

// «Department requests»: усі заявки відділів, які людина схвалює, у будь-якому статусі, зокрема власні. Джерело —
// матриця прав у requirements/product.md, рядок «Бачити заявки»; окремого AC немає. Дані — loadDepartmentRequests.
// Вкладки-фільтри за статусом (?status=…, «All» — без фільтра) — наше рішення щодо вигляду, не вимога PM.

// Адреса списку зі збереженим фільтром: «All» без ?status; вкладка веде на першу сторінку (без ?page), пагінація й
// перенаправлення — з ?page=N, як на інших списках.
const listHref = (status: PurchaseStatus | null, page?: number) => {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page !== undefined) params.set("page", String(page));
  const query = params.toString();
  return query ? `/department-requests?${query}` : "/department-requests";
};

// Вкладки — посилання: активна — стан «ви тут» (bg-accent, aria-current), як пункт бічної панелі.
function StatusTabs({
  current,
  counts,
  allCount,
}: {
  current: PurchaseStatus | null;
  counts: Record<PurchaseStatus, number>;
  allCount: number;
}) {
  const tabs = [
    { key: null, label: "All", count: allCount },
    ...STATUS_TABS.map((s) => ({ key: s, label: STATUS_LABEL[s], count: counts[s] })),
  ];
  return (
    <nav aria-label="Filter by status" className="flex flex-wrap gap-1" data-testid="status-tabs">
      {tabs.map((tab) => (
        <Link
          key={tab.key ?? "all"}
          href={listHref(tab.key)}
          aria-current={tab.key === current ? "page" : undefined}
          data-testid="status-tab"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            tab.key === current && "bg-accent font-medium text-accent-foreground hover:bg-accent",
          )}
        >
          {tab.label}
          <span className="text-muted-foreground tabular-nums">{tab.count}</span>
        </Link>
      ))}
    </nav>
  );
}

const TITLE = <h1 className="text-2xl font-semibold">Department requests</h1>;

export default async function DepartmentRequestsPage({ searchParams }: PageProps<"/department-requests">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { ok, page: pageParam, status: statusParam } = await searchParams;
  const page = pageFromParam(pageParam);
  // Невідомий статус — як «All»: фільтр лише звужує список, тож зайве значення в адресі нічого не ламає.
  const status = typeof statusParam === "string" && isPurchaseStatus(statusParam) ? statusParam : null;

  const data = await loadDepartmentRequests(user.id, status, page);
  if (data.kind === "error") return <Alert variant="destructive">Could not load requests. Refresh the page.</Alert>;
  if (data.kind === "out-of-range") redirect(listHref(status, data.lastPage));
  if (data.kind === "not-approver") {
    return (
      <>
        {TITLE}
        <ForbiddenCard hint="Only approvers see requests of their departments." backHref="/" backLabel="Back to home" />
      </>
    );
  }
  const okText = decisionOkText(ok);

  return (
    <>
      {TITLE}
      {/* Після рішення на сторінці заявки, відкритої звідси (returnTo=department), — те саме повідомлення, що на
          «Awaiting decision». */}
      {okText ? (
        <Alert role="status" data-testid="decision-message">
          {okText}
        </Alert>
      ) : null}
      <StatusTabs current={status} counts={data.counts} allCount={data.allCount} />
      {data.requests.length === 0 ? (
        <EmptyList icon={ListChecks} testId="no-department-requests">
          {status ? `No requests with status “${STATUS_LABEL[status]}”` : "No requests in your departments yet"}
        </EmptyList>
      ) : (
        <RequestTable
          requests={data.requests}
          departmentNames={data.departmentNames}
          authors={data.authors}
          hrefFor={(id) => `/requests/${id}?from=department`}
          testIds={{ table: "department-requests", row: "department-request-row", author: "department-request-author" }}
        />
      )}
      <Pagination page={page} total={data.total} href={(p) => listHref(status, p)} />
    </>
  );
}
