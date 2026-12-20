import type { Socket } from "socket.io-client";
import { io } from "socket.io-client";
import type { SessionService } from "./session.service.js";
import { BrowserWindow } from "electron";
import { environment } from "../config/environment.js";

export class SocketService {
  private socket: Socket | null = null;

  constructor(private readonly sessionService: SessionService) {}

  connect(): void {
    console.log("[SocketService] connect() chamado");

    if (this.socket) {
      console.log("[SocketService] Socket já conectado:", this.socket.id);

      return;
    }

    const accessToken = this.sessionService.getAccessToken();

    if (!accessToken) {
      throw new Error("Não é possível conectar ao Socket.IO sem accessToken.");
    }

    console.log("[SocketService] Criando novo socket...");

    this.socket = io(environment.socketUrl, {
      auth: {
        token: accessToken,
      },
    });

    this.registerConnectionEvents();
    this.registerPresenceEvents(this.socket);
    this.registerMessageEvents(this.socket);
    this.registerCallEvents(this.socket);
    this.registerWebRTCEvents(this.socket);
  }

  disconnect(): void {
    console.log("[SocketService] disconnect() chamado");

    console.log(
      "[SocketService] Socket antes:",
      this.socket?.id,
      this.socket?.connected
    );

    this.socket?.disconnect();

    this.socket = null;

    console.log("[SocketService] Socket depois:", this.socket);
  }

  private registerConnectionEvents(): void {
    if (!this.socket) {
      return;
    }

    this.socket.on("connect", () => {
      console.log("[SocketService] Socket conectado:", this.socket?.id);
    });

    this.socket.on("connect_error", (error) => {
      console.error("[SocketService] Erro na conexão:", error.message);
    });

    this.socket.on("disconnect", (reason) => {
      console.log("[SocketService] Socket desconectado:", reason);
    });
  }

  private registerPresenceEvents(socket: Socket): void {
    console.log("[SocketService] registerPresenceEvents() chamado");

    socket.on("online_users", (data: { userIds: number[] }) => {
      console.log("[SocketService] online_users:", {
        socketId: socket.id,
        userIds: data.userIds,
      });

      this.emitToRenderer("socket:online-users", data);
    });

    socket.on("user_online", (data: { userId: number }) => {
      console.log("[SocketService] user_online:", {
        socketId: socket.id,
        userId: data.userId,
      });

      this.emitToRenderer("socket:user-online", data);
    });

    socket.on("user_offline", (data: { userId: number }) => {
      console.log("[SocketService] user_offline:", {
        socketId: socket.id,
        userId: data.userId,
      });

      this.emitToRenderer("socket:user-offline", data);
    });
  }

  // socket

  private registerMessageEvents(socket: Socket): void {
    console.log("[SocketService] registerMessageEvents() chamado");

    socket.on(
      "new_message",
      (data: { senderId: number; receiverId: number; content: string }) => {
        this.emitToRenderer("socket:new-message", data);
      }
    );
  }

  // call

  private registerCallEvents(socket: Socket): void {
    console.log("[SocketService] registerCallEvents() chamado");
    socket.on("incoming_call", (data: { callerId: number }) => {
      console.log("[SocketService] incoming_call:", data);

      this.emitToRenderer("socket:incoming-call", data);
    });

    socket.on("call_accepted", (data: { receiverId: number }) => {
      console.log("[SocketService] call_accepted:", data);

      this.emitToRenderer("socket:call-accepted", data);
    });

    socket.on("call_rejected", (data: { receiverId: number }) => {
      console.log("[SocketService] call_rejected:", data);

      this.emitToRenderer("socket:call-rejected", data);
    });

    socket.on("call_ended", (data: { userId: number }) => {
      console.log("[SocketService] call_ended:", data);

      this.emitToRenderer("socket:call-ended", data);
    });
  }

  requestCall(receiverId: number): void {
    this.validateSocket();

    console.log("[SocketService] Enviando call_request:", {
      receiverId,
    });

    this.socket!.emit("call_request", {
      receiverId,
    });
  }

  acceptCall(receiverId: number): void {
    this.validateSocket();

    console.log("[SocketService] Enviando call_accepted:", {
      receiverId,
    });

    this.socket!.emit("call_accepted", {
      receiverId,
    });
  }

  rejectCall(receiverId: number): void {
    this.validateSocket();

    console.log("[SocketService] Enviando call_rejected:", {
      receiverId,
    });

    this.socket!.emit("call_rejected", {
      receiverId,
    });
  }

  endCall(receiverId: number): void {
    this.validateSocket();

    console.log("[SocketService] Enviando call_ended:", {
      receiverId,
    });

    this.socket!.emit("call_ended", {
      receiverId,
    });
  }

  async sendMessage(receiverId: number, content: string): Promise<void> {
    this.validateSocket();
    const response: unknown = await this.socket!.timeout(5000).emitWithAck(
      "send_message",
      {
        receiverId,
        content,
      }
    );
    if (
      !response ||
      typeof response !== "object" ||
      !("accepted" in response) ||
      response.accepted !== true
    ) {
      throw new Error("Servidor não confirmou a mensagem.");
    }
    if (!("routed" in response) || response.routed !== true) {
      throw new Error(
        "Destinatário indisponível. A mensagem não foi encaminhada."
      );
    }
  }

  private validateSocket(): void {
    if (!this.socket?.connected) {
      throw new Error("Socket.IO não está conectado.");
    }
  }

  private emitToRenderer(channel: string, payload: unknown): void {
    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.send(channel, payload);
    }
  }

  // web rtc

  private registerWebRTCEvents(socket: Socket): void {
    console.log("[SocketService] registerWebRTCEvents() chamado");

    socket.on(
      "webrtc_offer",
      (data: { callerId: number; offer: RTCSessionDescriptionInit }) => {
        this.emitToRenderer("socket:webrtc-offer", data);
      }
    );

    socket.on(
      "webrtc_answer",
      (data: { receiverId: number; answer: RTCSessionDescriptionInit }) => {
        this.emitToRenderer("socket:webrtc-answer", data);
      }
    );

    socket.on(
      "webrtc_ice_candidate",
      (data: { senderId: number; candidate: RTCIceCandidateInit }) => {
        this.emitToRenderer("socket:webrtc-ice-candidate", data);
      }
    );
  }

  sendWebRTCOffer(receiverId: number, offer: RTCSessionDescriptionInit): void {
    this.validateSocket();

    this.socket!.emit("webrtc_offer", {
      receiverId,
      offer,
    });
  }

  sendWebRTCAnswer(
    receiverId: number,
    answer: RTCSessionDescriptionInit
  ): void {
    this.validateSocket();

    this.socket!.emit("webrtc_answer", {
      receiverId,
      answer,
    });
  }

  sendWebRTCIceCandidate(
    receiverId: number,
    candidate: RTCIceCandidateInit
  ): void {
    this.validateSocket();

    this.socket!.emit("webrtc_ice_candidate", {
      receiverId,
      candidate,
    });
  }
}
