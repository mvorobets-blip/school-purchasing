import { describe, expect, it } from "vitest";
import { isActive } from "@/components/portal/sidebar-active";

// Пункт «ви тут» у бічній панелі: сторінка заявки підсвічує той список, з якого її відкрили (?from=…).
describe("бічна панель: активний пункт", () => {
  it("сторінка «Department requests» підсвічує лише «Department requests»", () => {
    expect(isActive("/department-requests", "/department-requests", null)).toBe(true);
    expect(isActive("/department-requests", "/requests", null)).toBe(false);
    expect(isActive("/department-requests", "/approvals", null)).toBe(false);
  });

  it("заявка, відкрита з «Department requests», підсвічує «Department requests», а не «My requests»", () => {
    expect(isActive("/requests/r1", "/department-requests", "department")).toBe(true);
    expect(isActive("/requests/r1", "/requests", "department")).toBe(false);
    expect(isActive("/requests/r1", "/approvals", "department")).toBe(false);
  });

  it("без ?from заявка підсвічує «My requests», з ?from=approvals — «Awaiting decision»", () => {
    expect(isActive("/requests/r1", "/requests", null)).toBe(true);
    expect(isActive("/requests/r1", "/department-requests", null)).toBe(false);
    expect(isActive("/requests/r1", "/approvals", "approvals")).toBe(true);
    expect(isActive("/requests/r1", "/requests", "approvals")).toBe(false);
  });

  it("«New purchase» не підсвічує жодного списку за будь-якого ?from", () => {
    for (const from of [null, "approvals", "department"]) {
      expect(isActive("/requests/new", "/requests", from)).toBe(false);
      expect(isActive("/requests/new", "/approvals", from)).toBe(false);
      expect(isActive("/requests/new", "/department-requests", from)).toBe(false);
    }
  });

  it("«Awaiting decision» не підсвічує «Department requests» і навпаки", () => {
    expect(isActive("/approvals", "/department-requests", null)).toBe(false);
    expect(isActive("/department-requests", "/approvals", null)).toBe(false);
  });
});
