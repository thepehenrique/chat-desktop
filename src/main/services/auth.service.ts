import type { AuthenticatedUser } from "../../common/interface/authenticated-user.interface.js";
import type { LoginResponse } from "../interface/login-response.interface.js";
import { environment } from "../config/environment.js";
import type { SessionService } from "./session.service.js";

export class AuthService {
  private refreshInFlight: Promise<boolean> | null = null;
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private generation = 0;
  onTokensChanged: (() => void) | null = null;
  onSessionExpired: (() => void) | null = null;

  private scheduleRefresh(accessToken: string): void {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    try {
      const payload: unknown = JSON.parse(
        Buffer.from(accessToken.split(".")[1], "base64url").toString("utf8")
      );
      const exp = (payload as { exp?: unknown }).exp;
      if (typeof exp !== "number" || !Number.isFinite(exp))
        throw new Error("Missing expiry");
      const delay = Math.max(1000, exp * 1000 - Date.now() - 60_000);
      this.refreshTimer = setTimeout(() => {
        void this.refresh().catch(() => this.retryRefresh());
      }, delay);
    } catch {
      this.refreshTimer = setTimeout(() => {
        void this.refresh().catch(() => this.retryRefresh());
      }, 60_000);
    }
  }

  private retryRefresh(): void {
    if (!this.sessionService.getRefreshToken()) return;
    this.refreshTimer = setTimeout(() => {
      void this.refresh().catch(() => this.retryRefresh());
    }, 30_000);
  }

  async logout(): Promise<void> {
    this.generation++;
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = null;
    const refreshToken = this.sessionService.getRefreshToken();
    try {
      if (refreshToken) {
        const response = await fetch(`${environment.apiUrl}/auth/logout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok)
          throw new Error("Não foi possível revogar a sessão no servidor.");
      }
    } finally {
      await this.sessionService.clear();
    }
  }
  constructor(private readonly sessionService: SessionService) {}

  async login(email: string, password: string): Promise<void> {
    const response = await fetch(`${environment.apiUrl}/auth/login`, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        email,
        password,
      }),
    });

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error("E-mail ou senha incorretos.");
      }

      if (response.status === 403) {
        throw new Error("E-mail não confirmado.");
      }

      throw new Error("Não foi possível realizar o login.");
    }

    const data = (await response.json()) as LoginResponse;

    await this.sessionService.setTokens(data.accessToken, data.refreshToken);
    this.scheduleRefresh(data.accessToken);
  }

  async me(): Promise<AuthenticatedUser> {
    const accessToken = this.sessionService.getAccessToken();

    if (!accessToken) {
      throw new Error("Usuário não autenticado.");
    }

    const response = await fetch(`${environment.apiUrl}/auth/me`, {
      method: "GET",

      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      throw new Error("Não foi possível obter o usuário autenticado.");
    }

    return response.json() as Promise<AuthenticatedUser>;
  }

  async refresh(): Promise<boolean> {
    if (this.refreshInFlight) return this.refreshInFlight;
    const generation = this.generation;
    const operation = this.performRefresh(generation);
    this.refreshInFlight = operation;
    try {
      return await operation;
    } finally {
      if (this.refreshInFlight === operation) this.refreshInFlight = null;
    }
  }

  private async performRefresh(generation: number): Promise<boolean> {
    const refreshToken = this.sessionService.getRefreshToken();
    if (!refreshToken) return false;
    const response = await fetch(`${environment.apiUrl}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      if (response.status !== 401 && response.status !== 403)
        throw new Error("Não foi possível renovar a sessão.");
      if (generation === this.generation) {
        await this.sessionService.clear();
        this.onSessionExpired?.();
      }
      return false;
    }
    const data = (await response.json()) as LoginResponse;
    if (generation !== this.generation) {
      await fetch(`${environment.apiUrl}/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: data.refreshToken }),
        signal: AbortSignal.timeout(10000),
      });
      return false;
    }
    await this.sessionService.setTokens(data.accessToken, data.refreshToken);
    if (generation !== this.generation) {
      await this.sessionService.clear();
      return false;
    }
    this.scheduleRefresh(data.accessToken);
    this.onTokensChanged?.();
    return true;
  }

  async verifyEmail(data: { email: string; code: string }): Promise<void> {
    const response = await fetch(`${environment.apiUrl}/auth/verify-email`, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(data),
    });

    console.log("[AuthService] verify-email status:", response.status);

    if (!response.ok) {
      const errorBody = await response.text();

      console.error("[AuthService] verify-email response:", errorBody);

      throw new Error(
        response.status === 400
          ? "Código de verificação inválido ou expirado."
          : "Não foi possível verificar o e-mail."
      );
    }
  }

  async resendVerification(data: { email: string }): Promise<void> {
    const response = await fetch(
      `${environment.apiUrl}/auth/resend-verification`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify(data),
      }
    );

    if (!response.ok) {
      throw new Error("Não foi possível reenviar o código de verificação.");
    }
  }

  async forgotPassword(data: { email: string }): Promise<void> {
    const response = await fetch(`${environment.apiUrl}/auth/forgot-password`, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error("Não foi possível solicitar a recuperação da senha.");
    }
  }

  async resetPassword(data: {
    email: string;
    code: string;
    password: string;
  }): Promise<void> {
    const response = await fetch(`${environment.apiUrl}/auth/reset-password`, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error("Não foi possível alterar a senha.");
    }
  }
}
