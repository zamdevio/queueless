import { describe, expect, it } from "vitest";
import { DEMO_BRANCH as cfg, getBranch } from "./branches";
import { isBranchId, isPin, isRequestId, isTicketToken, parseOperatorAction } from "./validate";

describe("[S4] input validation", () => {
  it("[S4] accepts well-formed operator actions only", () => {
    expect(parseOperatorAction(cfg, { type: "call_next", counterId: 1 }).ok).toBe(true);
    expect(parseOperatorAction(cfg, { type: "complete", counterId: 1, number: "A001" }).ok).toBe(true);
    expect(parseOperatorAction(cfg, { type: "skip", counterId: 1, number: "A001" }).ok).toBe(true);
    expect(parseOperatorAction(cfg, { type: "set_fallback", on: true }).ok).toBe(true);
    expect(parseOperatorAction(cfg, { type: "call_next", counterId: 99 }).ok).toBe(false);
    expect(parseOperatorAction(cfg, { type: "call_next", counterId: "1" }).ok).toBe(false);
    expect(parseOperatorAction(cfg, { type: "complete", counterId: 1, number: "<script>" }).ok).toBe(false);
    expect(parseOperatorAction(cfg, { type: "set_open", counterId: 1, open: "yes" }).ok).toBe(false);
    expect(parseOperatorAction(cfg, { type: "drop_table" }).ok).toBe(false);
    expect(parseOperatorAction(cfg, null).ok).toBe(false);
  });
  it("[S4] validates ids, PINs and tokens", () => {
    expect(isBranchId("dsc-demo")).toBe(true);
    expect(isBranchId("../etc")).toBe(false);
    expect(getBranch("__proto__")).toBeUndefined();
    expect(isPin("123456")).toBe(true);
    expect(isPin("12ab")).toBe(false);
    expect(isRequestId("a".repeat(8))).toBe(true);
    expect(isRequestId("short")).toBe(false);
    expect(isTicketToken("A".repeat(43))).toBe(true);
    expect(isTicketToken("A".repeat(42))).toBe(false);
  });
});
