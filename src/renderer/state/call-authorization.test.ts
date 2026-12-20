import { describe, expect, it } from "vitest";
import { canAcceptOffer, isCallPeer } from "./call-authorization.js";

describe("call authorization", () => {
  it("requires explicit acceptance and the selected caller before processing an offer", () => {
    expect(canAcceptOffer("incoming", 2, 2, null)).toBe(false);
    expect(canAcceptOffer("connected", 2, 3, 2)).toBe(false);
    expect(canAcceptOffer("connected", 2, 2, null)).toBe(false);
    expect(canAcceptOffer("connected", 2, 2, 2)).toBe(true);
  });
  it("rejects signals from another user or an invalid call state", () => {
    expect(isCallPeer("calling", 2, 3, ["calling"])).toBe(false);
    expect(isCallPeer("idle", 2, 2, ["calling"])).toBe(false);
    expect(isCallPeer("calling", 2, 2, ["calling"])).toBe(true);
  });
});
