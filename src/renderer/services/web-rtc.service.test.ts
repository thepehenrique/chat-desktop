import { afterEach, describe, expect, it, vi } from "vitest";
import { WebRTCService } from "./web-rtc.service.js";

describe("WebRTCService", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("stops microphone tracks if the call ends while permission is pending", async () => {
    let resolveStream!: (stream: unknown) => void;
    const getUserMedia = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveStream = resolve;
        })
    );
    const stopTrack = vi.fn();
    const stream = { getTracks: () => [{ stop: stopTrack }] };
    const connection = {
      close: vi.fn(),
      onicecandidate: null,
      ontrack: null,
      onconnectionstatechange: null,
      oniceconnectionstatechange: null,
    };
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    vi.stubGlobal(
      "RTCPeerConnection",
      vi.fn(function () {
        return connection;
      })
    );
    const service = new WebRTCService();
    const offer = service.handleOffer(
      { id: 2, name: "Pessoa" },
      { type: "offer", sdp: "v=0" }
    );
    await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalled());
    service.stop();
    resolveStream(stream);
    await expect(offer).rejects.toThrow("Chamada encerrada");
    expect(stopTrack).toHaveBeenCalledOnce();
  });
});
