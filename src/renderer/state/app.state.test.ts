import { describe, expect, it } from "vitest";
import { AppState } from "./app.state.js";

describe("AppState", () => {
  it("limpa toda a sessão, inclusive mensagens não lidas", () => {
    const state = new AppState();

    state.setAuthenticatedUser({
      id: 1,
      name: "Maria",
      email: "maria@example.com",
      isActive: true,
      role: "user",
    });
    state.incrementUnreadMessages(2);
    state.setCallStatus("calling");

    state.clear();

    expect(state.getAuthenticatedUser()).toBeNull();
    expect(state.getUnreadMessages(2)).toBe(0);
    expect(state.getCallStatus()).toBe("idle");
  });

  it("substitui a lista de usuários online", () => {
    const state = new AppState();

    state.setOnlineUsers([2, 3]);
    state.setOnlineUsers([4]);

    expect(state.getOnlineUsers()).toEqual([4]);
  });
});
