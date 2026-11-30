// Повідомлення після рішення схвалювача (?ok=…) — спільні для «Awaiting decision» і «Department requests».
export const DECISION_OK_TEXT: Record<string, string> = {
  APPROVED: "Request approved.",
  PARTIALLY_APPROVED: "Request partially approved.",
  REJECTED: "Request rejected.",
  RETURNED: "Request returned for revision.",
};

export const decisionOkText = (ok: unknown): string | null =>
  typeof ok === "string" && Object.hasOwn(DECISION_OK_TEXT, ok) ? DECISION_OK_TEXT[ok] : null;

// Куди повернутись після рішення: зі сторінки заявки, відкритої з «Department requests», — туди; інакше — до
// «Awaiting decision». Лише цей фіксований перелік: значення з форми ніколи не стає адресою напряму.
export type DecisionReturn = "approvals" | "department";
export const decisionReturnPath = (from: unknown): string =>
  from === "department" ? "/department-requests" : "/approvals";
