import type { CallStatus } from "./app.state.js";

export function isCallPeer(
  status: CallStatus,
  peerId: number | undefined,
  senderId: number,
  expected: readonly CallStatus[]
): boolean {
  return expected.includes(status) && peerId === senderId;
}

export function canAcceptOffer(
  status: CallStatus,
  peerId: number | undefined,
  senderId: number,
  acceptedIncomingFrom: number | null
): boolean {
  return (
    isCallPeer(status, peerId, senderId, ["connected"]) &&
    acceptedIncomingFrom === senderId
  );
}
