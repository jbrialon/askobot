import { ChatMessage } from "@twurple/chat";

export interface CommandResponse {
  message: string;
  emotion?: string;
  animation?: string;
  emoji?: string;
  memoryNote?: string;
}

// A channel can turn off a whole category, e.g. "battlegrounds" for a streamer who doesn't play it
export const COMMAND_CATEGORIES = ["general", "battlegrounds", "leaderboard"] as const;
export type CommandCategory = (typeof COMMAND_CATEGORIES)[number];

// Battlegrounds is the main switch: turning it off turns the leaderboard off too
export const isCategoryEnabled = (disabledCategories: CommandCategory[], category: CommandCategory): boolean => {
  if (category === "leaderboard" && disabledCategories.includes("battlegrounds")) return false;
  return !disabledCategories.includes(category);
};

export interface CommandHandler {
  name: string;
  aliases?: string[];
  description: string; // Shown on the homepage, in French
  usage: string; // What goes after the command, e.g. "<carte>" or "[battletag]" when optional
  cooldown?: number; // Cooldown in minutes, undefined means no cooldown
  category: CommandCategory;
  execute: (channel: string, user: string, params: string[], msg: ChatMessage) => Promise<CommandResponse>;
}
