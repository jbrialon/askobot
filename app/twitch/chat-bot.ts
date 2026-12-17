import { apiClient, staticAuthProvider } from "./auth-clients.ts";
import { ChatMessageDroppedError } from "@twurple/api";
import { ChatClient, ChatMessage, parseChatMessage } from "@twurple/chat";
import { EventEmitter } from "events";

import config from "../../config.js";
import { commands } from "./commands/index.ts";
import { log } from "../log.ts";
import memoryCore from "../core/cores/memoryCore.ts";

class ChatBot extends EventEmitter {
  private config: typeof config;
  private channels: string[];
  private chatClient: ChatClient;
  private botName: string;
  private botId: string;
  private lastCommandTime: Record<string, Record<string, number>>;

  constructor() {
    super();
    this.config = config;
    this.botName = process.env["TWITCH_BOT_USERNAME"] as string;
    this.botId = process.env["TWITCH_BOT_ID"] as string;
    this.lastCommandTime = {};
    this.channels = this.config.channels.map((channel) => channel.twitchChannel);

    // Locally, the bot only joins my channel so it never answers on the other streams
    if (process.env["APP_ENV"] === "development") {
      this.channels = ["askowbol"];
      console.log("[ChatBot] Development mode, joining only askowbol");
    }

    this.chatClient = new ChatClient({
      webSocket: true,
      authProvider: staticAuthProvider,
      channels: this.channels,
    });

    this.setupEventHandlers();
    this.connect();
  }

  private setupEventHandlers() {
    this.chatClient.onMessage(this.handleMessage.bind(this));
  }

  isOnCooldown(channel: string, commandName: string, cooldownMinutes: number): boolean {
    const currentTime = Date.now();
    const cooldownTime = cooldownMinutes * 60 * 1000;

    if (!this.lastCommandTime[channel]) {
      this.lastCommandTime[channel] = {};
    }

    if (this.lastCommandTime[channel][commandName] && currentTime - this.lastCommandTime[channel][commandName] < cooldownTime) {
      return true;
    }

    // Update the last command time for the channel and command
    this.lastCommandTime[channel][commandName] = currentTime;
    return false;
  }

  // https://twurple.js.org/reference/chat/classes/ChatMessage.html
  private async handleMessage(channel: string, user: string, text: string, msg: ChatMessage) {
    // Skip messages from the bot itself
    if (user.toLowerCase() === this.botName.toLowerCase() || msg.isRedemption) {
      return;
    }

    // Emit user message for chat history (Front-End OverlayChat.vue)
    this.emit("chat", {
      channel,
      user: {
        "display-name": msg.userInfo.displayName,
        username: user,
        color: msg.userInfo.color,
      },
      message: parseChatMessage(text, msg.emoteOffsets),
      timestamp: Date.now(),
    });

    if (text.startsWith("!")) {
      const [commandName, ...params] = text.slice(1).split(" ");
      if (!commandName) {
        return;
      }

      const command = commands.find((cmd) => cmd.name === commandName.toLowerCase() || cmd.aliases?.includes(commandName.toLowerCase()));

      if (command) {
        try {
          // Check if command is excluded from this channel
          if (command.excludedChannels?.includes(channel)) {
            return;
          }

          // Check cooldown only if the command has one
          if (command.cooldown && this.isOnCooldown(channel, command.name, command.cooldown)) {
            return;
          }

          const response = await command.execute(channel, user, params, msg);

          if (response) {
            this.say(channel, response);

            if (response.memoryNote) {
              memoryCore.addConversation(channel, msg.userInfo.displayName, text, response.memoryNote);
            }

            log.command({
              user: msg.userInfo.displayName,
              channel: channel,
              question: params.join(" "),
              response: response.message,
              command: commandName,
            });
          }
        } catch (error) {
          console.error(`Error executing command ${commandName}:`, error);
          log.error({
            user: user,
            message: error instanceof Error ? error.message : String(error),
            channel: channel,
          });
        }
      }
    }
  }

  private connect() {
    this.chatClient.connect();
    console.log(`Twitch Chat Bot Ready!`);
  }

  public say(channel: string, response: { message: string; emoji?: string }) {
    if (!this.isChannelJoined(channel)) return;

    const message = response.emoji ? `${response.emoji} ${response.message} ${response.emoji}` : response.message;
    this.sendMessage(channel, message);
    // Emit bot response for chat history (Front-End OverlayChat.vue)
    this.emit("chat", {
      channel,
      user: {
        "display-name": "Askowbot",
        username: this.botName,
        color: "#FF6B6B",
      },
      message: parseChatMessage(response.message, new Map()),
      timestamp: Date.now(),
    });
  }

  // Sending through the API with the app token is what gives the "Chat Bot" badge and without having to give the bot the "Mod" permissions
  private async sendMessage(channel: string, message: string) {
    const channelConfig = this.config.channels.find((entry) => entry.twitchChannel === channel);

    if (this.botId && channelConfig?.twitchId) {
      try {
        await apiClient.chat.sendChatMessageAsApp(this.botId, channelConfig.twitchId, message);
        return;
      } catch (error) {
        // Twitch refused the message itself (AutoMod, slow mode…) so sending it would probably be refused on IRC too
        if (error instanceof ChatMessageDroppedError) {
          console.warn(`[ChatBot] Message dropped in ${channel}: ${error.message}`);
          return;
        }
        console.warn(`[ChatBot] API send failed in ${channel}, falling back to IRC:`, error instanceof Error ? error.message : error);
      }
    }

    // No badge here, but the bot keeps talking on channels that haven't allowed channel:bot yet, but it should be Mod
    try {
      await this.chatClient.say(channel, message);
    } catch (error) {
      console.error(`[ChatBot] IRC send failed in ${channel}:`, error);
    }
  }

  public addChannel(channel: string) {
    this.channels.push(channel);
    this.chatClient.join(channel);
  }

  public removeChannel(channel: string) {
    this.channels = this.channels.filter((c) => c !== channel);
    this.chatClient.part(channel);
  }

  public isChannelJoined(channel: string): boolean {
    return this.channels.includes(channel);
  }
}

const chatBot = new ChatBot();
export default chatBot;
