import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withUser } from "../support/current-user";

// Сторінка «Department requests» (server component) з підміненим клієнтом Supabase. Джерело — матриця прав
// (requirements/product.md, «Бачити заявки»: схвалювач бачить власні й усі подані заявки свого відділу); окремого AC
// немає, тож назви тестів без AC ID. Які рядки віддає база, перевіряє RLS у tests/db (purchase_requests_select_visible).
const data: { approverOf: { department_id: string }[]; requests: Record<string, unknown>[] } = {
  approverOf: [],
  requests: [],
};
const filters: string[] = [];
let authorError = false;
// Ім'я автора, яке повертає request_author_names для r1 (null — у профілі немає ні імені, ні email).
let authorName: string | null = "Andrii Demo First";
// Таблиця, запит до якої має повернути помилку (membership чи count) — перевірка шляхів помилки завантаження.
let failTable: string | null = null;
let failHead = false;

function query(table: string) {
  const rows =
    table === "department_members"
      ? data.approverOf
      : table === "purchase_requests"
        ? data.requests
        : [
            { id: "d1", name: "Primary School" },
            { id: "d2", name: "Office" },
          ];
  // Як PostgREST: select(…, { head: true }) — лише кількість; .eq("status", …) — фільтр; .range(from, to) — зріз рядків;
  // count — кількість після фільтра.
  let matching = rows;
  let range: [number, number] | null = null;
  let head = false;
  const builder = {
    select: (_cols?: string, opts?: { head?: boolean }) => {
      if (opts?.head) head = true;
      return builder;
    },
    eq: (col: string, val: unknown) => {
      filters.push(`${table}.eq(${col},${String(val)})`);
      if (table === "purchase_requests" && col === "status") matching = matching.filter((r) => r.status === val);
      return builder;
    },
    neq: (col: string, val: unknown) => (filters.push(`${table}.neq(${col},${String(val)})`), builder),
    in: (col: string, vals: unknown[]) => (filters.push(`${table}.in(${col},${vals.join("|")})`), builder),
    order: (col: string, opts?: { ascending?: boolean }) => (
      filters.push(`${table}.order(${col},${opts?.ascending === false ? "desc" : "asc"})`), builder
    ),
    range: (from: number, to: number) => {
      filters.push(`${table}.range(${from},${to})`);
      range = [from, to];
      return builder;
    },
    then: (resolve: (v: unknown) => void) =>
      resolve(
        table === failTable && head === failHead
          ? { data: null, count: null, error: { message: "boom" } }
          : {
              data: head ? null : range ? matching.slice(range[0], range[1] + 1) : matching,
              count: matching.length,
              error: null,
            },
      ),
  };
  return builder;
}

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () =>
    withUser(
      { id: "u1", role: "approver", isActive: true },
      {
        from: query,
        rpc: async () =>
          authorError
            ? { data: null, error: { message: "boom" } }
            : { data: [{ request_id: "r1", author_name: authorName }], error: null },
      },
    ),
}));

const { default: DepartmentRequestsPage } = await import("@/app/(portal)/department-requests/page");

const render = async (params: Record<string, string> = {}) =>
  renderToStaticMarkup(await DepartmentRequestsPage({ searchParams: Promise.resolve(params) } as never));

const request = (id: string, status: string, department_id = "d1") => ({
  id,
  number: 1,
  department_id,
  purchase_type: "purchasing_department",
  status,
  created_at: "2026-11-30T10:00:00Z",
});

describe("сторінка «Department requests»", () => {
  beforeEach(() => {
    data.approverOf = [];
    data.requests = [];
    filters.length = 0;
    authorError = false;
    authorName = "Andrii Demo First";
    failTable = null;
    failHead = false;
  });

  it("помилка запиту відділів схвалювача — помилка завантаження, а не «Not enough permissions»", async () => {
    failTable = "department_members";
    const html = await render();
    expect(html).toContain("Could not load requests. Refresh the page.");
    expect(html).not.toContain("Not enough permissions");
  });

  it("помилка підрахунку заявок — помилка завантаження без таблиці", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = [request("r1", "pending")];
    failTable = "purchase_requests";
    failHead = true;
    const html = await render();
    expect(html).toContain("Could not load requests. Refresh the page.");
    expect(html).not.toContain('data-testid="department-requests"');
  });

  it("нові спершу: порядок created_at desc, потім id desc — сталий між сторінками", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = [request("r1", "approved")];
    await render();
    const order = filters.filter((f) => f.startsWith("purchase_requests.order"));
    expect(order).toEqual(["purchase_requests.order(created_at,desc)", "purchase_requests.order(id,desc)"]);
  });

  it("після рішення (?ok=APPROVED) — повідомлення «Request approved.»", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = [request("r1", "approved")];
    const html = await render({ ok: "APPROVED" });
    expect(html).toMatch(/data-testid="decision-message"[^>]*>Request approved\.</);
  });

  it("хто не схвалює жодного відділу, бачить «Not enough permissions» і жодної заявки", async () => {
    const html = await render();
    expect(html).toContain("Not enough permissions");
    expect(html).not.toContain('data-testid="department-requests"');
    expect(filters.some((f) => f.startsWith("purchase_requests."))).toBe(false);
  });

  it("запитує лише відділи, де людина схвалювач, — без фільтра за автором; статус лише в підрахунках вкладок", async () => {
    data.approverOf = [{ department_id: "d1" }, { department_id: "d2" }];
    await render();
    expect(filters).toContain("department_members.eq(profile_id,u1)");
    expect(filters).toContain("department_members.eq(is_approver,true)");
    expect(filters).toContain("purchase_requests.in(department_id,d1|d2)");
    // Без ?status кожен статус фільтрують рівно один раз — підрахунок своєї вкладки; запит рядків — без фільтра.
    expect(filters.filter((f) => f.startsWith("purchase_requests.eq(status")).sort()).toEqual(
      ["approved", "partially_approved", "pending", "rejected", "returned"].map((st) => `purchase_requests.eq(status,${st})`),
    );
    expect(filters.some((f) => f.includes("author_id"))).toBe(false);
  });

  it("показує заявки в усіх статусах з текстом статусу, автором і відділом", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = [
      request("r1", "pending"),
      request("r2", "approved"),
      request("r3", "partially_approved"),
      request("r4", "returned"),
      request("r5", "rejected"),
    ];
    const html = await render();
    const statuses = [...html.matchAll(/data-testid="purchase-status"[^>]*>([^<]+)</g)].map((m) => m[1]);
    expect(statuses).toEqual(["Awaiting approval", "Approved", "Partially approved", "Returned for revision", "Rejected"]);
    expect(html).toMatch(/data-testid="department-request-author"[^>]*>Andrii Demo First</);
    expect(html).toContain("Primary School");
  });

  it("автор без імені (author_name null) — «—» у стовпці «Author»", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = [request("r1", "approved")];
    authorName = null;
    const html = await render();
    expect(html).toMatch(/data-testid="department-request-author"[^>]*>—</);
  });

  it("рядок веде на сторінку заявки з ?from=department", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = [request("r1", "approved")];
    const html = await render();
    expect(html).toContain('href="/requests/r1?from=department"');
  });

  it("порожній список — повідомлення без таблиці", async () => {
    data.approverOf = [{ department_id: "d1" }];
    const html = await render();
    expect(html).toContain('data-testid="no-department-requests"');
    expect(html).not.toContain('data-testid="department-requests"');
  });

  it("помилка запиту авторів — помилка завантаження, а не «—» у стовпці «Author»", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = [request("r1", "pending")];
    authorError = true;
    const html = await render();
    expect(html).toContain("Could not load requests. Refresh the page.");
    expect(html).not.toContain('data-testid="department-requests"');
  });

  it("понад 50 заявок — сторінка 2 бере .range(50, 99) і посилання пагінації на /department-requests", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = Array.from({ length: 60 }, (_, i) => request(`r${i}`, "approved"));
    const html = await render({ page: "2" });
    expect(filters).toContain("purchase_requests.range(50,99)");
    expect(html.match(/data-testid="department-request-row"/g)).toHaveLength(10);
    expect(html).toContain('href="/department-requests?page=1"');
  });

  it("номер сторінки за межами — перенаправлення на останню", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = [request("r1", "approved")];
    await expect(render({ page: "5" })).rejects.toThrow("REDIRECT /department-requests?page=1");
  });

  const mixed = () => [
    request("r1", "pending"),
    request("r2", "approved"),
    request("r3", "approved"),
    request("r4", "partially_approved"),
    request("r5", "returned"),
    request("r6", "rejected"),
  ];
  const tabs = (html: string) =>
    [...html.matchAll(/<a[^>]*data-testid="status-tab"[^>]*>(.*?)<\/a>/g)].map((m) => ({
      text: m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
      current: m[0].includes('aria-current="page"'),
      href: /href="([^"]+)"/.exec(m[0])?.[1],
    }));

  it("вкладки за статусом: «All» і п'ять статусів із кількістю; без ?status активна «All»", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = mixed();
    const html = await render();
    expect(tabs(html)).toEqual([
      { text: "All 6", current: true, href: "/department-requests" },
      { text: "Awaiting approval 1", current: false, href: "/department-requests?status=pending" },
      { text: "Approved 2", current: false, href: "/department-requests?status=approved" },
      { text: "Partially approved 1", current: false, href: "/department-requests?status=partially_approved" },
      { text: "Returned for revision 1", current: false, href: "/department-requests?status=returned" },
      { text: "Rejected 1", current: false, href: "/department-requests?status=rejected" },
    ]);
    expect(html.match(/data-testid="department-request-row"/g)).toHaveLength(6);
  });

  it("?status=approved — у списку лише схвалені, активна вкладка «Approved», рядки запитано з фільтром", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = mixed();
    const html = await render({ status: "approved" });
    expect(tabs(html).filter((t) => t.current).map((t) => t.text)).toEqual(["Approved 2"]);
    const statuses = [...html.matchAll(/data-testid="purchase-status"[^>]*>([^<]+)</g)].map((m) => m[1]);
    expect(statuses).toEqual(["Approved", "Approved"]);
    expect(filters.filter((f) => f === "purchase_requests.eq(status,approved)").length).toBeGreaterThanOrEqual(2);
  });

  it("невідомий ?status — як «All», без помилки", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = mixed();
    const html = await render({ status: "draft" });
    expect(tabs(html)[0]).toMatchObject({ text: "All 6", current: true });
    expect(html.match(/data-testid="department-request-row"/g)).toHaveLength(6);
  });

  it("порожня вкладка — повідомлення з назвою статусу, вкладки лишаються", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = [request("r1", "approved")];
    const html = await render({ status: "rejected" });
    expect(html).toMatch(/data-testid="no-department-requests"[^>]*>No requests with status “Rejected”</);
    expect(tabs(html)).toHaveLength(6);
  });

  it("пагінація й перенаправлення зберігають ?status", async () => {
    data.approverOf = [{ department_id: "d1" }];
    data.requests = Array.from({ length: 60 }, (_, i) => request(`r${i}`, "approved"));
    const html = await render({ status: "approved", page: "2" });
    expect(html).toContain('href="/department-requests?status=approved&amp;page=1"');
    await expect(render({ status: "approved", page: "9" })).rejects.toThrow(
      "REDIRECT /department-requests?status=approved&page=2",
    );
  });
});
