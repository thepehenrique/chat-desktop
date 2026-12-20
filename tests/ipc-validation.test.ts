import { describe, expect, it } from "vitest";
import {
  requirePassword,
  requireString,
  requireUserId,
} from "../src/main/ipc/validation.js";

describe("validação de entradas IPC", () => {
  it("normaliza textos e rejeita valores vazios", () => {
    expect(requireString("  mensagem  ", "Mensagem")).toBe("mensagem");
    expect(() => requireString("   ", "Mensagem")).toThrow(
      "Mensagem é obrigatório."
    );
  });

  it("preserva espaços da senha", () => {
    expect(requirePassword(" senha segura ")).toBe(" senha segura ");
  });

  it("aceita somente identificadores inteiros positivos", () => {
    expect(requireUserId(42)).toBe(42);
    expect(() => requireUserId(0)).toThrow();
    expect(() => requireUserId(1.5)).toThrow();
    expect(() => requireUserId("42")).toThrow();
  });
});

describe("validação WebRTC", () => {
  it("aceita apenas ofertas e respostas válidas e limitadas", async () => {
    const { requireSessionDescription } =
      await import("../src/main/ipc/validation.js");
    expect(
      requireSessionDescription({ type: "offer", sdp: "v=0" }, "offer")
    ).toEqual({ type: "offer", sdp: "v=0" });
    expect(() =>
      requireSessionDescription({ type: "answer", sdp: "v=0" }, "offer")
    ).toThrow();
    expect(() =>
      requireSessionDescription(
        { type: "offer", sdp: "x".repeat(65537) },
        "offer"
      )
    ).toThrow();
  });
  it("rejeita candidatos ICE malformados", async () => {
    const { requireIceCandidate } =
      await import("../src/main/ipc/validation.js");
    expect(() => requireIceCandidate({ candidate: 10 })).toThrow();
    expect(() =>
      requireIceCandidate({ candidate: "candidate", sdpMLineIndex: -1 })
    ).toThrow();
    expect(
      requireIceCandidate({ candidate: "candidate", sdpMid: "0" }).candidate
    ).toBe("candidate");
  });
});
