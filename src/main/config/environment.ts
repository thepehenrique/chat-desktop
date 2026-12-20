import "dotenv/config";

const requireUrl = (name: "API_URL" | "SOCKET_URL"): string => {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`${name} não definida.`);
  }

  try {
    const url = new URL(value);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      throw new Error("Invalid URL");
    }
    return url.toString().replace(/\/$/, "");
  } catch {
    throw new Error(`${name} deve ser uma URL válida.`);
  }
};

export const environment = {
  apiUrl: requireUrl("API_URL"),
  socketUrl: requireUrl("SOCKET_URL"),
  webUrl: process.env.WEB_URL?.trim() || null,
} as const;
