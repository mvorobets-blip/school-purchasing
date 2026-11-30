// Пункт «ви тут» у бічній панелі. «Мої заявки» активні й на сторінці заявки, але не на «Новій закупівлі».
// Сторінка заявки, відкрита зі списку для рішення (?from=approvals), — «ви тут» на «Awaiting decision», а не «My requests»;
// відкрита з «Department requests» (?from=department) — на «Department requests».
export function isActive(pathname: string, href: string, from: string | null): boolean {
  if (href === "/") return pathname === "/";
  const requestPage = pathname.startsWith("/requests/") && pathname !== "/requests/new";
  const fromList = from === "approvals" || from === "department";
  if (href === "/requests") return pathname === "/requests" || (requestPage && !fromList);
  if (href === "/approvals") return pathname.startsWith("/approvals") || (requestPage && from === "approvals");
  if (href === "/department-requests") {
    return pathname.startsWith("/department-requests") || (requestPage && from === "department");
  }
  return pathname.startsWith(href);
}
