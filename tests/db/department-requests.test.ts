// Тести бази (PGlite) для «Department requests»: під RLS схвалювач бачить усі заявки свого відділу в будь-якому статусі,
// зокрема власні, і жодної заявки чужого відділу; заявник того ж відділу — лише власні. Джерело — матриця прав
// (requirements/product.md, «Бачити заявки»); окремого AC немає, тож назви тестів без AC ID.
import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "./supabase-pglite";

let t: TestDb;
let ADMIN: string; // автор заявок обох відділів
let MEMBER_1: string; // лише заявник «Початкової школи» (role requester)
let MARIA: string; // схвалювач лише «Початкової школи»; також автор власної заявки там
const dept: Record<string, string> = {};
const LINES = JSON.stringify([
  { name: "Папір А4", purpose: "Для друку", quantity: 3, price: "20.00" },
  { name: "Ручки", purpose: "Для класу", quantity: 10, price: "5.00" },
]);

const submit = async (user: string, department: string) => {
  const [row] = await t.asUser<{ id: string }>(user, "select public.submit_purchase($1, 'purchasing_department', $2::jsonb) as id", [
    dept[department],
    LINES,
  ]);
  return row.id;
};
// Статус ставить справжнє рішення Марії (private.decide_purchase), а не пряме оновлення: обмеження причин тримає база.
const decide = (id: string, decision: string, reason: string | null, positions: number[] = []) =>
  t.asUser(MARIA, "select public.decide_purchase($1, $2, $3, $4::integer[])", [id, decision, reason, positions]);

// Ті самі два запити, що робить сторінка src/app/(portal)/department-requests/page.tsx, під RLS людини:
// 1) відділи, де вона схвалювач; 2) усі заявки цих відділів — без фільтра за статусом і автором.
const departmentList = async (user: string) => {
  const departments = await t.asUser<{ department_id: string }>(
    user,
    "select department_id from public.department_members where profile_id = $1 and is_approver = true",
    [user],
  );
  if (departments.length === 0) return [];
  const rows = await t.asUser<{ id: string }>(
    user,
    "select id from public.purchase_requests where department_id = any($1::uuid[])",
    [departments.map((d) => d.department_id)],
  );
  return rows.map((r) => r.id).sort();
};

const primary: Record<string, string> = {};
let mariaOwn: string;
let office: string;

beforeAll(async () => {
  t = await createTestDb();
  ADMIN = t.users["admin@example.test"];
  MEMBER_1 = t.users["member1@example.test"];
  MARIA = t.users["member2@example.test"];
  for (const d of await t.asService<{ id: string; name: string }>("select id, name from public.departments")) {
    dept[d.name] = d.id;
  }
  await t.asService(
    `insert into public.department_members (department_id, profile_id, is_approver) values ($1, $2, false), ($1, $3, true)`,
    [dept["Початкова школа"], MEMBER_1, MARIA],
  );
  // Заявки «Початкової школи» в кожному статусі.
  primary.pending = await submit(MEMBER_1, "Початкова школа");
  for (const status of ["approved", "partially_approved", "returned", "rejected"]) {
    primary[status] = await submit(ADMIN, "Початкова школа");
  }
  await decide(primary.approved, "approve", null);
  await decide(primary.partially_approved, "approve", null, [2]);
  await decide(primary.returned, "return", "Уточніть кількість");
  await decide(primary.rejected, "reject", "Немає бюджету");
  mariaOwn = await submit(MARIA, "Початкова школа");
  office = await submit(ADMIN, "Офіс");
}, 60_000);

describe("«Department requests» (база)", () => {
  it("підготовка: заявки «Початкової школи» справді в усіх п'яти статусах", async () => {
    const rows = await t.asService<{ id: string; status: string }>(
      "select id, status from public.purchase_requests where id = any($1::uuid[])",
      [Object.values(primary)],
    );
    expect(Object.fromEntries(rows.map((r) => [r.id, r.status]))).toEqual(
      Object.fromEntries(Object.entries(primary).map(([status, id]) => [id, status])),
    );
  });

  it("схвалювач бачить усі заявки свого відділу в будь-якому статусі, зокрема власну, і жодної заявки «Офісу»", async () => {
    const ids = await departmentList(MARIA);
    expect(ids).toEqual([...Object.values(primary), mariaOwn].sort());
    expect(ids).not.toContain(office);
  });

  it("навіть прямий запит схвалювача за заявкою чужого відділу нічого не повертає (RLS)", async () => {
    expect(await t.asUser(MARIA, "select id from public.purchase_requests where id = $1", [office])).toHaveLength(0);
  });

  it("заявник того ж відділу не схвалює його: список порожній, а RLS віддає лише власні заявки", async () => {
    expect(await departmentList(MEMBER_1)).toEqual([]);
    const visible = await t.asUser<{ id: string }>(MEMBER_1, "select id from public.purchase_requests", []);
    expect(visible.map((r) => r.id)).toEqual([primary.pending]);
  });

  it("схвалювач двох відділів бачить заявки обох відділів, але не третього; кожен відділ окремо — так само", async () => {
    const PETRO = t.users["pm-approver@example.test"];
    await t.asService(
      `insert into public.department_members (department_id, profile_id, is_approver) values ($1, $3, true), ($2, $3, true)`,
      [dept["Початкова школа"], dept["Вища школа"], PETRO],
    );
    const high = await submit(ADMIN, "Вища школа");
    const ids = await departmentList(PETRO);
    expect(ids).toEqual([...Object.values(primary), mariaOwn, high].sort());
    expect(ids).not.toContain(office);
    // Той самий результат, якщо запитати відділи по одному: RLS перевіряє кожен відділ окремо.
    const one = (d: string) =>
      t.asUser<{ id: string }>(PETRO, "select id from public.purchase_requests where department_id = $1", [dept[d]]);
    expect((await one("Вища школа")).map((r) => r.id)).toEqual([high]);
    expect(await one("Офіс")).toHaveLength(0);
  });

  it("ім'я автора (request_author_names) схвалювач отримує для заявок відділу в будь-якому статусі, для «Офісу» — ні", async () => {
    const ids = [primary.approved, primary.rejected, office];
    const rows = await t.asUser<{ request_id: string }>(MARIA, "select request_id from public.request_author_names($1::uuid[])", [ids]);
    expect(rows.map((r) => r.request_id).sort()).toEqual([primary.approved, primary.rejected].sort());
  });
});
