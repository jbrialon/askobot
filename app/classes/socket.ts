import type { Server as HttpServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { log } from "../log.ts";
import channelStore from "../channels/channel-store.ts";
import type chatBot from "../twitch/chat-bot.ts";
import type voice from "./voice.ts";
import type askobot from "../services/askobot.ts";
import type { AskobotResponse } from "../services/types.ts";

const MAX_HISTORY = 10;

type SocketParams = {
  server: HttpServer;
  chatBot: typeof chatBot;
  voice: typeof voice;
  askobot: typeof askobot;
};

type ChannelConnection = {
  socketCount: number;
  hasOBS: boolean;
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
  private channelConnections = new Map<string, ChannelConnection>();

  constructor({ server, chatBot, voice, askobot }: SocketParams) {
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

    // init Events
    this.initIOEvents();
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
      this.addChannelConnection(channel, isOBS);

      socket.emit("chat-history", this.getChatHistory(channel));

      // Socket.IO leaves the rooms by itself on disconnect, only the count is updated
      socket.on("disconnect", () => {
        log.info({
          user: "Socket",
          message: `Client disconnected from channel: ${channel}`,
          channel,
        });

        this.removeChannelConnection(channel, isOBS);
      });
    });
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

  private addChannelConnection(channel: string, isOBS: boolean) {
    const existing = this.channelConnections.get(channel);

    if (existing) {
      existing.socketCount++;
      existing.hasOBS = existing.hasOBS || isOBS;
    } else {
      this.channelConnections.set(channel, {
        socketCount: 1,
        hasOBS: isOBS,
      });
    }

    const connection = this.channelConnections.get(channel);
    log.info({
      user: "Socket",
      message: `Channel ${channel}: ${connection?.socketCount} connections, OBS: ${connection?.hasOBS}`,
      channel: channel,
    });
  }

  private removeChannelConnection(channel: string, wasOBS: boolean) {
    const existing = this.channelConnections.get(channel);
    if (!existing) return;

    existing.socketCount--;

    if (wasOBS) {
      existing.hasOBS = false;
    }

    if (existing.socketCount <= 0) {
      this.channelConnections.delete(channel);
      log.info({
        user: "Socket",
        message: `Channel ${channel} disconnected`,
        channel: channel,
      });
    } else {
      log.info({
        user: "Socket",
        message: `Channel ${channel}: ${existing.socketCount} connections remaining`,
        channel: channel,
      });
    }
  }

  channelHasOBS(channel: string): boolean {
    return this.channelConnections.get(channel)?.hasOBS || false;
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
