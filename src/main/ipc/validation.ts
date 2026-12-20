export const requireString = (
  value: unknown,
  field: string,
  maximumLength = 1_000
): string => {
  if (typeof value !== "string") {
    throw new TypeError(`${field} deve ser um texto.`);
  }

  const normalized = value.trim();

  if (!normalized) {
    throw new TypeError(`${field} é obrigatório.`);
  }

  if (normalized.length > maximumLength) {
    throw new TypeError(`${field} excede o tamanho permitido.`);
  }

  return normalized;
};

export const requirePassword = (value: unknown): string => {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError("Senha é obrigatória.");
  }

  if (Buffer.byteLength(value, "utf8") > 72) {
    throw new TypeError("Senha excede o tamanho permitido.");
  }

  return value;
};

export const requireUserId = (value: unknown): number => {
  if (!Number.isSafeInteger(value) || Number(value) <= 0) {
    throw new TypeError("Identificador de usuário inválido.");
  }

  return Number(value);
};

export const requireSessionDescription = (
  value: unknown,
  type: "offer" | "answer"
): RTCSessionDescriptionInit => {
  if (typeof value !== "object" || value === null)
    throw new TypeError("Descrição WebRTC inválida.");
  const description = value as { type?: unknown; sdp?: unknown };
  if (
    description.type !== type ||
    typeof description.sdp !== "string" ||
    description.sdp.length === 0 ||
    description.sdp.length > 65536
  ) {
    throw new TypeError("Descrição WebRTC inválida.");
  }
  return { type, sdp: description.sdp };
};

export const requireIceCandidate = (value: unknown): RTCIceCandidateInit => {
  if (typeof value !== "object" || value === null)
    throw new TypeError("Candidato ICE inválido.");
  const input = value as Record<string, unknown>;
  if (
    typeof input.candidate !== "string" ||
    input.candidate.length > 4096 ||
    (input.sdpMid != null &&
      (typeof input.sdpMid !== "string" || input.sdpMid.length > 256)) ||
    (input.sdpMLineIndex != null &&
      (!Number.isInteger(input.sdpMLineIndex) ||
        Number(input.sdpMLineIndex) < 0)) ||
    (input.usernameFragment != null &&
      (typeof input.usernameFragment !== "string" ||
        input.usernameFragment.length > 256))
  ) {
    throw new TypeError("Candidato ICE inválido.");
  }
  return {
    candidate: input.candidate,
    sdpMid: input.sdpMid as string | null | undefined,
    sdpMLineIndex: input.sdpMLineIndex as number | null | undefined,
    usernameFragment: input.usernameFragment as string | null | undefined,
  };
};
