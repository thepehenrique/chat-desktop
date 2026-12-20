import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthService } from "./auth.service.js";
import type { SessionService } from "./session.service.js";

vi.mock("../config/environment.js", () => ({
  environment: { apiUrl: "https://api.example/api" },
}));

describe("AuthService sessions", () => {
  const session = {
    getRefreshToken: vi.fn(),
    setTokens: vi.fn(),
    clear: vi.fn(),
  };
  let service: AuthService;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    session.getRefreshToken.mockReturnValue("old-refresh");
    session.setTokens.mockResolvedValue(undefined);
    session.clear.mockResolvedValue(undefined);
    service = new AuthService(session as unknown as SessionService);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("shares a single rotation between simultaneous refresh requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          accessToken: "invalid.jwt.value",
          refreshToken: "new-refresh",
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);
    const changed = vi.fn();
    service.onTokensChanged = changed;
    await expect(
      Promise.all([service.refresh(), service.refresh()])
    ).resolves.toEqual([true, true]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(session.setTokens).toHaveBeenCalledOnce();
    expect(changed).toHaveBeenCalledOnce();
  });

  it("revokes the refresh token and clears local credentials on logout", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    await service.logout();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example/api/auth/logout",
      expect.objectContaining({
        body: JSON.stringify({ refreshToken: "old-refresh" }),
      })
    );
    expect(session.clear).toHaveBeenCalledOnce();
  });

  it("clears credentials and reports an expired session when refresh is rejected", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 401 }))
    );
    const expired = vi.fn();
    service.onSessionExpired = expired;
    await expect(service.refresh()).resolves.toBe(false);
    expect(session.clear).toHaveBeenCalledOnce();
    expect(expired).toHaveBeenCalledOnce();
  });

  it("retains credentials on a temporary server failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 503 }))
    );
    await expect(service.refresh()).rejects.toThrow();
    expect(session.clear).not.toHaveBeenCalled();
  });
});
