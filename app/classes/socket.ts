import type { Server as HttpServer } from "http";
import type { Request, RequestHandler } from "express";
import { Server as SocketIOServer } from "socket.io";
import { log } from "../log.ts";
import channelStore from "../channels/channel-store.ts";
import type { Channel } from "../channels/types.ts";
import { getManagedChannels } from "../auth/access.ts";
import type chatBot from "../twitch/chat-bot.ts";
import type voice from "./voice.ts";
import type askobot from "../services/askobot.ts";
import type { AskobotResponse } from "../services/types.ts";

const MAX_HISTORY = 10;

// Where the settings pages connect, behind the login
const SETTINGS_NAMESPACE = "/settings";

// Only the overlays opened in OBS
function getObsRoom(channel: string): string {
  return `obs:${channel}`;
}

// Only the settings pages asking to see the robot in OBS
function getPreviewRoom(channel: string): string {
  return `preview:${channel}`;
}

type SocketParams = {
  server: HttpServer;
  chatBot: typeof chatBot;
  voice: typeof voice;
  askobot: typeof askobot;
  sessionMiddleware: RequestHandler;
};

type ChatEvent = {
  channel: string;
  [key: string]: unknown;
};

type ResponseEvent = {
  channel: string;
  response: AskobotResponse;
};

let instance: Socket | null = null;

export default class Socket {
  private chatBot!: typeof chatBot;
  private voice!: typeof voice;
  private askobot!: typeof askobot;
  private io!: SocketIOServer;
  private chatHistory = new Map<string, ChatEvent[]>();

  constructor({ server, chatBot, voice, askobot, sessionMiddleware }: SocketParams) {
    // Singleton
    if (instance) {
      return instance;
    }
    instance = this;

    this.chatBot = chatBot;
    this.voice = voice;
    this.askobot = askobot;

    // init Socket.IO
    this.io = new SocketIOServer(server, {
      cors: {
        origin: "http://localhost:5173",
        methods: ["GET", "POST"],
        credentials: true,
      },
    });

    // Gives access to the login of the dashboard
    this.io.engine.use(sessionMiddleware);

    // init Events
    this.initIOEvents();
    this.initSettingsEvents();
    this.initChatBotEvents();
    this.initAskobotEvents();
  }

  private initIOEvents() {
    this.io.on("connection", (socket) => {
      const isOBS = socket.handshake.query["isOBS"] === "true";
      const channelConfig = channelStore.findByLogin(socket.handshake.query["channel"]);

      // Refuse unknown channels before they get a room or a connection count
      if (!channelConfig) {
        console.warn(`[Socket] Refused unknown channel: ${socket.handshake.query["channel"]}`);
        socket.disconnect(true);
        return;
      }

      const channel = channelConfig.twitchLogin;

      // Join the socket to the room named after the channel
      socket.join(channel);
      log.info({
        user: "Socket",
        message: `Client joined channel: ${channel}, OBS Status: ${isOBS}`,
        channel: channel,
      });

      // track the channel connections and if it's running on OBS
      if (isOBS) {
        socket.join(getObsRoom(channel));
        this.sendObsStatus(channel);
      }

      socket.emit("chat-history", this.getChatHistory(channel));
      // Catches up on what was saved while the overlay was disconnected
      socket.emit("overlay-settings", this.getOverlaySettings(channelConfig));

      // Socket.IO has already left the rooms by itself here
      socket.on("disconnect", () => {
        log.info({
          user: "Socket",
          message: `Client disconnected from channel: ${channel}`,
          channel,
        });

        if (isOBS) this.sendObsStatus(channel);
      });
    });
  }

  private initSettingsEvents() {
    const settingsNamespace = this.io.of(SETTINGS_NAMESPACE);

    settingsNamespace.use((socket, next) => {
      const twitchId = (socket.request as Request).session?.twitchId;
      const channel = channelStore.findByLogin(socket.handshake.auth["channel"]);

      if (!twitchId || !channel || !getManagedChannels(twitchId).includes(channel.twitchLogin)) {
        next(new Error("Not your channel"));
        return;
      }
      socket.data.channel = channel.twitchLogin;
      next();
    });

    settingsNamespace.on("connection", (socket) => {
      const channel: string = socket.data.channel;
      socket.join(channel);
      socket.emit("obs-status", this.channelHasOBS(channel));

      socket.on("preview-overlay", (isPreviewing: unknown) => {
        if (isPreviewing === true) {
          socket.join(getPreviewRoom(channel));
        } else {
          socket.leave(getPreviewRoom(channel));
        }
        this.refreshOverlay(channel);
      });

      // Closing the page also ends its preview
      socket.on("disconnect", () => this.refreshOverlay(channel));
    });
  }

  // Shown during a preview, whatever the saved setting says
  private getOverlaySettings(channel: Channel) {
    const isPreviewed = this.io.of(SETTINGS_NAMESPACE).adapter.rooms.has(getPreviewRoom(channel.twitchLogin));
    return { overlay: channel.overlay, overlayHidden: channel.overlayHidden && !isPreviewed };
  }

  private refreshOverlay(login: string) {
    const channel = channelStore.findByLogin(login);
    if (channel) this.sendOverlaySettings(channel);
  }

  private sendObsStatus(channel: string) {
    this.io.of(SETTINGS_NAMESPACE).to(channel).emit("obs-status", this.channelHasOBS(channel));
  }

  sendOverlaySettings(channel: Channel) {
    this.io.to(channel.twitchLogin).emit("overlay-settings", this.getOverlaySettings(channel));
  }

  // Tells if an overlay was there to receive it
  playExample(channel: string): boolean {
    this.io.to(getObsRoom(channel)).emit("play-example");
    return this.channelHasOBS(channel);
  }

  private initChatBotEvents() {
    // Handle chat messages (both user messages and bot responses)
    this.chatBot.on("chat", (data: ChatEvent) => {
      this.addToChatHistory(data.channel, data);
      this.io.to(data.channel).emit("chat-history", this.getChatHistory(data.channel));
    });
  }

  private initAskobotEvents() {
    // Handle askobot responses from EventSub events
    this.askobot.on("response", async ({ channel, response }: ResponseEvent) => {
      // Generate voice if OBS is connected
      // trying to limit the number of requests to the Mistral TTS API
      if (this.channelHasOBS(channel)) {
        // The fallback error reply has no spokenMessage
        const audioBuffer = await this.voice.speak({
          text: response.spokenMessage || response.message,
        });

        // Said here so the chat stays in sync with the audio
        this.chatBot.say(channel, response);

        this.io.to(channel).emit("audio-voice", {
          channel: channel,
          content: response,
          audioBuffer: audioBuffer ? audioBuffer.toString("base64") : null,
        });

        log.info({
          user: "Socket",
          message: `audio generation for channel ${channel} since it's on OBS`,
          channel: channel,
        });
      } else {
        log.info({
          user: "Socket",
          message: `no audio generation for channel ${channel} since it's not on OBS`,
          channel: channel,
        });
        // we say it here, even if no audio was generated it's still outputing in the chat
        this.chatBot.say(channel, response);
      }
    });
  }

  channelHasOBS(channel: string): boolean {
    return this.io.sockets.adapter.rooms.has(getObsRoom(channel));
  }

  private getChatHistory(channel: string): ChatEvent[] {
    let history = this.chatHistory.get(channel);

    if (!history) {
      history = [];
      this.chatHistory.set(channel, history);
    }

    return history;
  }

  private addToChatHistory(channel: string, message: ChatEvent) {
    const history = this.getChatHistory(channel);
    history.push(message);

    if (history.length > MAX_HISTORY) {
      history.splice(0, history.length - MAX_HISTORY);
    }
  }
}

export function channelHasOBS(channel: string): boolean {
  return instance ? instance.channelHasOBS(channel) : false;
}

export function sendOverlaySettings(channel: Channel): void {
  instance?.sendOverlaySettings(channel);
}

export function playExample(channel: string): boolean {
  return instance ? instance.playExample(channel) : false;
}
