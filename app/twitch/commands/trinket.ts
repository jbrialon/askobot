import type { ChatMessage } from "@twurple/chat";
import type { CommandHandler, CommandResponse } from "./types.ts";
import { fetchCardData } from "../../battlegrounds/cards.ts";
import { CARD_TYPES } from "../../battlegrounds/types.ts";
import { cleanText } from "../../utils/utils.js";

export const trinketCommand: CommandHandler = {
  name: "trinket",
  aliases: ["trinkets", "bibelot", "bibelots"],
  description: "Décrit un bibelot Battlegrounds",
  usage: "<bibelot>",
  cooldown: 0,
  excludedChannels: ["lbineau"],
  execute: async (_channel: string, _user: string, params: string[], _msg: ChatMessage): Promise<CommandResponse> => {
    try {
      const trinketName = params.join(" ");
      const trinketData = await fetchCardData(trinketName, CARD_TYPES.TRINKET);

      if (!trinketData) {
        return {
          message: "Aucun trinket trouvé portant ce nom 🤔",
          emotion: "",
          animation: "",
          emoji: "🤖",
        };
      }

      return {
        message: `${trinketData.name.fr}: ${cleanText(trinketData.text)}`,
        emotion: "",
        animation: "",
        emoji: "🤖",
        memoryNote: `[!trinket] ${trinketData.name.fr}`,
      };
    } catch (error) {
      console.error("Error fetching trinket data:", error);
      throw error;
    }
  },
};
