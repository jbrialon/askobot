import { ChatMessage } from "@twurple/chat";

export interface CommandResponse {
  message: string;
  emotion?: string;
  animation?: string;
  emoji?: string;
  memoryNote?: string;
}

// A channel can turn off a whole category, e.g. "battlegrounds" for a streamer who doesn't play it
export const COMMAND_CATEGORIES = ["general", "battlegrounds"] as const;
export type CommandCategory = (typeof COMMAND_CATEGORIES)[number];

export interface CommandHandler {
  name: string;
  aliases?: string[];
  description: string; // Shown on the homepage, in French
  usage: string; // What goes after the command, e.g. "<carte>" or "[battletag]" when optional
  cooldown?: number; // Cooldown in minutes, undefined means no cooldown
  category: CommandCategory;
  execute: (channel: string, user: string, params: string[], msg: ChatMessage) => Promise<CommandResponse>;
}
