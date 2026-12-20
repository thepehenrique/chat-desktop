import "dotenv/config";
import { app, BrowserWindow, ipcMain } from "electron";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { AuthService } from "./services/auth.service.js";
import { SessionService } from "./services/session.service.js";
import { TokenStorage } from "./storage/token.storage.js";
import { AppService } from "./services/app.service.js";
import { SocketService } from "./services/socket.service.js";
import { UserService } from "./services/user.service.js";
import { environment } from "./config/environment.js";
import {
  requirePassword,
  requireSessionDescription,
  requireIceCandidate,
  requireString,
  requireUserId,
} from "./ipc/validation.js";

import type {
  LoginResult,
  VerifyEmailResult,
} from "../common/interface/auth-results.interface.js";

const isDevelopment =
  !app.isPackaged && process.env.ELECTRON_RENDERER_DEV === "true";
if (
  app.isPackaged &&
  [environment.apiUrl, environment.socketUrl].some(
    (url) => new URL(url).protocol !== "https:"
  )
) {
  throw new Error("Em produção, API_URL e SOCKET_URL devem usar HTTPS.");
}

const tokenStorage = new TokenStorage();

const sessionService = new SessionService(tokenStorage);

const authService = new AuthService(sessionService);

const appService = new AppService(authService, sessionService);

const socketService = new SocketService(sessionService);

const userService = new UserService(sessionService);

authService.onTokensChanged = () => {
  socketService.disconnect();
  socketService.connect();
};
authService.onSessionExpired = () => {
  socketService.disconnect();
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send("auth:session-expired");
  }
};

const rendererFile = path.join(import.meta.dirname, "../renderer/index.html");
const trustedRenderer = (url: string): boolean => {
  try {
    const candidate = new URL(url);
    if (isDevelopment && environment.webUrl) {
      const expected = new URL(environment.webUrl);
      if (
        !["http:", "https:"].includes(expected.protocol) ||
        !["localhost", "127.0.0.1", "[::1]"].includes(expected.hostname)
      )
        return false;
      return candidate.origin === expected.origin;
    }
    return candidate.href === pathToFileURL(rendererFile).href;
  } catch {
    return false;
  }
};

const secureHandle: typeof ipcMain.handle = (channel, listener) => {
  ipcMain.handle(channel, (event, ...args: unknown[]) => {
    if (
      event.senderFrame !== event.sender.mainFrame ||
      !trustedRenderer(event.senderFrame.url)
    ) {
      throw new Error("Origem IPC não autorizada.");
    }
    return listener(event, ...args);
  });
};

const createWindow = (): void => {
  const window = new BrowserWindow({
    width: 1400,
    height: 900,

    webPreferences: {
      preload: path.join(import.meta.dirname, "../preload/preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    if (!trustedRenderer(url)) event.preventDefault();
  });

  if (isDevelopment) {
    const webUrl = environment.webUrl;

    if (!webUrl) {
      throw new Error("WEB_URL não definida.");
    }

    void window.loadURL(webUrl);
  } else {
    void window.loadFile(rendererFile);
  }
};

secureHandle("ping", () => {
  return "pong from main";
});

// auth

secureHandle(
  "auth:login",
  async (_event, email: unknown, password: unknown): Promise<LoginResult> => {
    try {
      const validatedEmail = requireString(email, "E-mail", 320);
      const validatedPassword = requirePassword(password);

      await authService.login(validatedEmail, validatedPassword);

      const user = await authService.me();

      appService.setAuthenticatedUser(user);

      socketService.connect();

      return {
        success: true,
        user,
      };
    } catch (error) {
      if (!(error instanceof Error)) {
        throw error;
      }

      if (error.message === "E-mail ou senha incorretos.") {
        return {
          success: false,
          message: error.message,
        };
      }

      if (error.message === "E-mail não confirmado.") {
        return {
          success: false,
          message: error.message,
          emailNotVerified: true,
        };
      }

      throw error;
    }
  }
);

secureHandle("auth:forgot-password", async (_event, email: unknown) => {
  await authService.forgotPassword({
    email: requireString(email, "E-mail", 320),
  });
});

secureHandle(
  "auth:reset-password",
  async (_event, email: unknown, code: unknown, password: unknown) => {
    await authService.resetPassword({
      email: requireString(email, "E-mail", 320),
      code: requireString(code, "Código", 32),
      password: requirePassword(password),
    });
  }
);

secureHandle("auth:refresh", async () => {
  return authService.refresh();
});

secureHandle("app:initialize", async () => {
  const user = await appService.initialize();

  if (user) {
    socketService.connect();
  }

  return user;
});

secureHandle("auth:logout", async () => {
  socketService.disconnect();

  await appService.logout();

  return true;
});

secureHandle(
  "users:register",
  async (_event, name: unknown, email: unknown, password: unknown) => {
    try {
      return await userService.create({
        name: requireString(name, "Nome", 120),
        email: requireString(email, "E-mail", 320),
        password: requirePassword(password),
      });
    } catch (error) {
      return {
        success: false as const,
        message:
          error instanceof TypeError && !error.message.includes("fetch")
            ? error.message
            : "Não foi possível criar a conta. Tente novamente mais tarde.",
      };
    }
  }
);

secureHandle(
  "auth:verify-email",
  async (_event, email: unknown, code: unknown): Promise<VerifyEmailResult> => {
    try {
      await authService.verifyEmail({
        email: requireString(email, "E-mail", 320),
        code: requireString(code, "Código", 32),
      });

      return {
        success: true,
      };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível verificar o e-mail.",
      };
    }
  }
);

secureHandle("auth:resend-verification", async (_event, email: unknown) => {
  await authService.resendVerification({
    email: requireString(email, "E-mail", 320),
  });
});

// users

secureHandle("users:find-all", async () => {
  return userService.findAll();
});

secureHandle(
  "socket:send-message",
  async (_event, receiverId: unknown, content: unknown) => {
    await socketService.sendMessage(
      requireUserId(receiverId),
      requireString(content, "Mensagem", 4_000)
    );
  }
);

// socket
secureHandle("socket:call-request", async (_event, receiverId: unknown) => {
  socketService.requestCall(requireUserId(receiverId));
});

secureHandle("socket:call-accepted", async (_event, receiverId: unknown) => {
  socketService.acceptCall(requireUserId(receiverId));
});

secureHandle("socket:call-rejected", async (_event, receiverId: unknown) => {
  socketService.rejectCall(requireUserId(receiverId));
});

secureHandle("socket:call-ended", async (_event, receiverId: unknown) => {
  socketService.endCall(requireUserId(receiverId));
});

// web rtc

secureHandle(
  "socket:webrtc-offer",
  async (_event, receiverId: unknown, offer: unknown) => {
    socketService.sendWebRTCOffer(
      requireUserId(receiverId),
      requireSessionDescription(offer, "offer")
    );
  }
);

secureHandle(
  "socket:webrtc-answer",
  async (_event, receiverId: unknown, answer: unknown) => {
    socketService.sendWebRTCAnswer(
      requireUserId(receiverId),
      requireSessionDescription(answer, "answer")
    );
  }
);

secureHandle(
  "socket:webrtc-ice-candidate",
  async (_event, receiverId: unknown, candidate: unknown) => {
    socketService.sendWebRTCIceCandidate(
      requireUserId(receiverId),
      requireIceCandidate(candidate)
    );
  }
);

// app

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
