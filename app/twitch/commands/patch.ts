import type { ChatMessage } from "@twurple/chat";
import type { CommandHandler, CommandResponse } from "./types.ts";
import { getLatestPatch } from "../../battlegrounds/cards.ts";

export const patchCommand: CommandHandler = {
  name: "patch",
  aliases: ["patchnote", "patchnotes", "maj"],
  description: "Donne le lien des notes du dernier patch Battlegrounds",
  usage: "",
  cooldown: 0,
  excludedChannels: ["lbineau"],
  execute: async (_channel: string, _user: string, _params: string[], _msg: ChatMessage): Promise<CommandResponse> => {
    const latestPatch = getLatestPatch("fr");

    if (!latestPatch) {
      return {
        message: "Aucune information sur le dernier patch pour le moment 🤔",
        emotion: "",
        animation: "",
        emoji: "🤖",
      };
    }

    const publishedDate = new Date(latestPatch.publishedAt).toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const season = latestPatch.season.replace("Season", "Saison");

    return {
      message: `Patch ${latestPatch.version} (${season}, sorti le ${publishedDate}) : ${latestPatch.url}`,
      emotion: "",
      animation: "",
      emoji: "🤖",
    };
  },
};
