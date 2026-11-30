import { ChevronRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { StatusBadge } from "@/components/portal/status-badge";
import { CLICKABLE_ROW, RowLink } from "@/components/portal/row-link";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatSubmitted } from "@/lib/purchase/date";
import { PURCHASE_TYPE_LABEL, type PurchaseType } from "@/lib/purchase/form";
import type { ListRequest } from "@/lib/purchase/list";
import { formatRequestNumber } from "@/lib/purchase/number";
import { cn } from "@/lib/utils";

// Спільні частини списків заявок «My requests» і «Department requests»: порожній стан і таблиця з рядками, що ведуть
// на сторінку заявки (увесь рядок клікабельний — RowLink, DESIGN.md «Table»).

export function EmptyList({ icon: Icon, testId, children }: { icon: LucideIcon; testId: string; children: ReactNode }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <p className="font-medium" data-testid={testId}>
          {children}
        </p>
      </CardContent>
    </Card>
  );
}

// authors — лише для списку, де видно чужі заявки: тоді з'являється стовпець «Author» (ім'я або «—»).
export function RequestTable({
  requests,
  departmentNames,
  hrefFor,
  testIds,
  authors,
}: {
  requests: readonly ListRequest[];
  departmentNames: ReadonlyMap<string, string>;
  hrefFor: (id: string) => string;
  testIds: { table: string; row: string; author?: string };
  authors?: ReadonlyMap<string, string | null>;
}) {
  return (
    <Card className="py-0">
      <Table data-testid={testIds.table}>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Request</TableHead>
            <TableHead>Submitted</TableHead>
            {authors ? <TableHead>Author</TableHead> : null}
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
            <TableRow key={r.id} data-testid={testIds.row} className={cn("group", CLICKABLE_ROW)}>
              <TableCell className="pl-4 font-mono tabular-nums">
                <RowLink href={hrefFor(r.id)} className="font-medium group-hover:text-accent-foreground">
                  {formatRequestNumber(r.number)}
                </RowLink>
              </TableCell>
              <TableCell className="tabular-nums">{formatSubmitted(r.created_at)}</TableCell>
              {authors ? <TableCell data-testid={testIds.author}>{authors.get(r.id) ?? "—"}</TableCell> : null}
              <TableCell>{departmentNames.get(r.department_id) ?? "—"}</TableCell>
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
  );
}
