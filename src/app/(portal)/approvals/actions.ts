"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/org/current-user";
import { messageFor } from "@/lib/org/messages";
import { decisionReturnPath } from "@/lib/purchase/decision-ok";
import { isTextLengthError, REASON_LIMIT, REASON_TOO_LONG, textLength } from "@/lib/purchase/form";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

export type DecisionState = { status: "idle" | "error"; message: string };

type RpcError = { code?: string; message?: string } | null;

// Позиції рядків з прапорців «Reject line» (name="rejectLine", value — позиція рядка). Неможливе значення — null:
// тоді рішення не надсилаємо (інакше підроблена форма перетворила б часткове схвалення на повне).
function rejectedPositions(formData: FormData): number[] | null {
  const values = formData.getAll("rejectLine").map((v) => Number(v));
  // Позиція — integer у базі: більше за 2 147 483 647 не буває (інакше база відповіла б загальною помилкою типу).
  if (values.some((n) => !Number.isInteger(n) || n < 1 || n > 2_147_483_647)) return null;
  return [...new Set(values)];
}

const CHANGED = "The request has changed. Refresh the page.";

const DECISIONS: readonly string[] = ["approve", "reject", "return"];

// Код повідомлення на сторінці «Awaiting decision» після рішення (approve — залежить від позначених рядків).
const OK_CODE: Partial<Record<"approve" | "reject" | "return", string>> = { reject: "REJECTED", return: "RETURNED" };

function errorMessage(error: RpcError): string {
  if (error?.message?.includes("NO_REASON")) return messageFor("NO_REASON");
  if (error?.message?.includes("ALL_LINES_REJECTED")) return messageFor("ALL_LINES_REJECTED");
  // Позначено рядок, якого в заявці вже немає, чи невідоме рішення — повтор тієї самої форми не допоможе.
  if (error?.message?.includes("INVALID_LINE") || error?.message?.includes("INVALID_DECISION")) return CHANGED;
  if (error?.message?.includes("NOT_PENDING")) return "This request has already been decided.";
  if (error?.code === "42501" || error?.message?.includes("FORBIDDEN")) return messageFor("FORBIDDEN");
  if (isTextLengthError(error)) return REASON_TOO_LONG;
  return "Could not save the decision. Try again.";
}

// Перевірки, які дія робить сама, — до будь-якого rpc (AGENTS.md); null — можна йти далі.
function entryRefusal(user: Awaited<ReturnType<typeof getCurrentUser>>, requestId: string, decision: string): string | null {
  if (!user || !isUuid(requestId)) return messageFor("FORBIDDEN");
  // Заявник не вирішує жодної заявки (AC-APR-04). approver і admin (адміністратор теж буває схвалювачем) — до бази:
  // відділ саме цієї заявки, авторство й статус перевіряє private.decide_purchase.
  if (user.role !== "approver" && user.role !== "admin") return messageFor("FORBIDDEN");
  // Дію можна викликати напряму з будь-яким рішенням — невідоме не надсилаємо (база теж відмовила б INVALID_DECISION).
  if (!DECISIONS.includes(decision)) return CHANGED;
  return null;
}

// Рішення схвалювача. Права (схвалювач відділу, не автор, статус «Очікує схвалення», причина для відхилення) перевіряє
// private.decide_purchase у базі: дію можна викликати напряму (AC-APR-03, 04, 05). Порожня причина — «Provide a reason»
// без звернення до бази (AC-APR-06); успіх — назад до списку з повідомленням («Awaiting decision» або, з поля
// returnTo=department, «Department requests»).
export async function decidePurchase(
  requestId: string,
  decision: "approve" | "reject" | "return",
  _prev: DecisionState,
  formData: FormData,
): Promise<DecisionState> {
  const refusal = entryRefusal(await getCurrentUser(), requestId, decision);
  if (refusal) return { status: "error", message: refusal };

  const reason = String(formData.get("reason") ?? "").trim();
  // Відхилення й повернення — лише з причиною (AC-APR-06, AC-DEC-06): без неї до бази не звертаємось.
  const needsReason = decision !== "approve";
  if (needsReason && !reason) return { status: "error", message: messageFor("NO_REASON") };
  if (needsReason && textLength(reason) > REASON_LIMIT) return { status: "error", message: REASON_TOO_LONG };

  // Позначені «Reject line» рядки (позиції) — лише для схвалення; усі позначені база відхиляє з ALL_LINES_REJECTED (AC-DEC-01).
  const rejected = decision === "approve" ? rejectedPositions(formData) : [];
  if (rejected === null) return { status: "error", message: CHANGED };

  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_purchase", {
    p_request_id: requestId,
    p_decision: decision,
    p_reason: needsReason ? reason : null,
    p_rejected_positions: rejected,
  });
  if (error) return { status: "error", message: errorMessage(error) };

  revalidatePath("/approvals");
  revalidatePath("/department-requests");
  revalidatePath("/requests");
  const ok = OK_CODE[decision] ?? (rejected.length > 0 ? "PARTIALLY_APPROVED" : "APPROVED");
  redirect(`${decisionReturnPath(formData.get("returnTo"))}?ok=${ok}`);
}
