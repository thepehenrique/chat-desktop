import { contextBridge, ipcRenderer } from "electron";
import type { AuthenticatedUser } from "../common/interface/authenticated-user.interface";
import type {
  LoginResult,
  RegisterResult,
  VerifyEmailResult,
} from "../common/interface/auth-results.interface";

contextBridge.exposeInMainWorld("api", {
  ping: (): Promise<string> => {
    return ipcRenderer.invoke("ping");
  },

  auth: {
    onSessionExpired: (callback: () => void): (() => void) => {
      const listener = () => callback();
      ipcRenderer.on("auth:session-expired", listener);
      return () => ipcRenderer.removeListener("auth:session-expired", listener);
    },
    login: (email: string, password: string): Promise<LoginResult> => {
      return ipcRenderer.invoke("auth:login", email, password);
    },

    register: (
      name: string,
      email: string,
      password: string
    ): Promise<RegisterResult> => {
      return ipcRenderer.invoke("users:register", name, email, password);
    },

    verifyEmail: (email: string, code: string): Promise<VerifyEmailResult> => {
      return ipcRenderer.invoke("auth:verify-email", email, code);
    },

    resendVerification: (email: string): Promise<void> => {
      return ipcRenderer.invoke("auth:resend-verification", email);
    },

    forgotPassword: (email: string): Promise<void> => {
      return ipcRenderer.invoke("auth:forgot-password", email);
    },

    resetPassword: (
      email: string,
      code: string,
      password: string
    ): Promise<void> => {
      return ipcRenderer.invoke("auth:reset-password", email, code, password);
    },

    refresh: (): Promise<boolean> => {
      return ipcRenderer.invoke("auth:refresh");
    },

    logout: (): Promise<boolean> => {
      return ipcRenderer.invoke("auth:logout");
    },
  },

  app: {
    initialize: (): Promise<AuthenticatedUser | null> => {
      return ipcRenderer.invoke("app:initialize");
    },
  },

  socket: {
    onUserOnline: (
      callback: (data: { userId: number }) => void
    ): (() => void) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        data: { userId: number }
      ) => {
        callback(data);
      };

      ipcRenderer.on("socket:user-online", listener);

      return () => {
        ipcRenderer.removeListener("socket:user-online", listener);
      };
    },

    onUserOffline: (
      callback: (data: { userId: number }) => void
    ): (() => void) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        data: { userId: number }
      ) => {
        callback(data);
      };

      ipcRenderer.on("socket:user-offline", listener);

      return () => {
        ipcRenderer.removeListener("socket:user-offline", listener);
      };
    },

    onOnlineUsers: (
      callback: (data: { userIds: number[] }) => void
    ): (() => void) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        data: { userIds: number[] }
      ) => {
        callback(data);
      };

      ipcRenderer.on("socket:online-users", listener);

      return () => {
        ipcRenderer.removeListener("socket:online-users", listener);
      };
    },

    sendMessage: (receiverId: number, content: string): Promise<void> => {
      return ipcRenderer.invoke("socket:send-message", receiverId, content);
    },

    onNewMessage: (
      callback: (data: {
        senderId: number;
        receiverId: number;
        content: string;
      }) => void
    ): (() => void) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        data: {
          senderId: number;
          receiverId: number;
          content: string;
        }
      ) => {
        callback(data);
      };

      ipcRenderer.on("socket:new-message", listener);

      return () => {
        ipcRenderer.removeListener("socket:new-message", listener);
      };
    },

    onIncomingCall: (
      callback: (data: { callerId: number }) => void
    ): (() => void) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        data: {
          callerId: number;
        }
      ) => {
        callback(data);
      };

      ipcRenderer.on("socket:incoming-call", listener);

      return () => {
        ipcRenderer.removeListener("socket:incoming-call", listener);
      };
    },

    onCallAccepted: (
      callback: (data: { receiverId: number }) => void
    ): (() => void) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        data: {
          receiverId: number;
        }
      ) => {
        callback(data);
      };

      ipcRenderer.on("socket:call-accepted", listener);

      return () => {
        ipcRenderer.removeListener("socket:call-accepted", listener);
      };
    },

    onCallRejected: (
      callback: (data: { receiverId: number }) => void
    ): (() => void) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        data: {
          receiverId: number;
        }
      ) => {
        callback(data);
      };

      ipcRenderer.on("socket:call-rejected", listener);

      return () => {
        ipcRenderer.removeListener("socket:call-rejected", listener);
      };
    },

    onCallEnded: (
      callback: (data: { userId: number }) => void
    ): (() => void) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        data: {
          userId: number;
        }
      ) => {
        callback(data);
      };

      ipcRenderer.on("socket:call-ended", listener);

      return () => {
        ipcRenderer.removeListener("socket:call-ended", listener);
      };
    },

    callRequest: (receiverId: number): Promise<void> => {
      return ipcRenderer.invoke("socket:call-request", receiverId);
    },

    callAccepted: (receiverId: number): Promise<void> => {
      return ipcRenderer.invoke("socket:call-accepted", receiverId);
    },

    callRejected: (receiverId: number): Promise<void> => {
      return ipcRenderer.invoke("socket:call-rejected", receiverId);
    },

    callEnded: (receiverId: number): Promise<void> => {
      return ipcRenderer.invoke("socket:call-ended", receiverId);
    },

    sendWebRTCOffer: (
      receiverId: number,
      offer: RTCSessionDescriptionInit
    ): Promise<void> => {
      return ipcRenderer.invoke("socket:webrtc-offer", receiverId, offer);
    },

    onWebRTCOffer: (
      callback: (data: {
        callerId: number;
        offer: RTCSessionDescriptionInit;
      }) => void
    ): (() => void) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        data: {
          callerId: number;
          offer: RTCSessionDescriptionInit;
        }
      ) => {
        callback(data);
      };

      ipcRenderer.on("socket:webrtc-offer", listener);

      return () => {
        ipcRenderer.removeListener("socket:webrtc-offer", listener);
      };
    },

    sendWebRTCAnswer: (
      receiverId: number,
      answer: RTCSessionDescriptionInit
    ): Promise<void> => {
      return ipcRenderer.invoke("socket:webrtc-answer", receiverId, answer);
    },

    onWebRTCAnswer: (
      callback: (data: {
        receiverId: number;
        answer: RTCSessionDescriptionInit;
      }) => void
    ): (() => void) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        data: {
          receiverId: number;
          answer: RTCSessionDescriptionInit;
        }
      ) => {
        callback(data);
      };

      ipcRenderer.on("socket:webrtc-answer", listener);

      return () => {
        ipcRenderer.removeListener("socket:webrtc-answer", listener);
      };
    },

    sendWebRTCIceCandidate: (
      receiverId: number,
      candidate: RTCIceCandidateInit
    ): Promise<void> => {
      return ipcRenderer.invoke(
        "socket:webrtc-ice-candidate",
        receiverId,
        candidate
      );
    },

    onWebRTCIceCandidate: (
      callback: (data: {
        senderId: number;
        candidate: RTCIceCandidateInit;
      }) => void
    ): (() => void) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        data: {
          senderId: number;
          candidate: RTCIceCandidateInit;
        }
      ) => {
        callback(data);
      };

      ipcRenderer.on("socket:webrtc-ice-candidate", listener);

      return () => {
        ipcRenderer.removeListener("socket:webrtc-ice-candidate", listener);
      };
    },
  },

  users: {
    findAll: () => {
      return ipcRenderer.invoke("users:find-all");
    },
  },
});
