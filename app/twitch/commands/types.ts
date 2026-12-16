import { ChatMessage } from "@twurple/chat";

export interface CommandResponse {
  message: string;
  emotion?: string;
  animation?: string;
  emoji?: string;
  memoryNote?: string;
}

export interface CommandHandler {
  name: string;
  aliases?: string[];
  description: string; // Shown on the homepage, in French
  usage: string; // What goes after the command, e.g. "<carte>" or "[battletag]" when optional
  cooldown?: number; // Cooldown in minutes, undefined means no cooldown
  excludedChannels?: string[]; // Array of channels where the command will be disabled
  execute: (channel: string, user: string, params: string[], msg: ChatMessage) => Promise<CommandResponse>;
}
