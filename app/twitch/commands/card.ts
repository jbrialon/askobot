import type { ChatMessage } from "@twurple/chat";
import type { CommandHandler, CommandResponse } from "./types.ts";
import { fetchCardData } from "../../battlegrounds/cards.ts";
import { CARD_TYPES } from "../../battlegrounds/types.ts";
import { cleanText } from "../../utils/utils.js";

export const cardCommand: CommandHandler = {
  name: "card",
  aliases: ["carte"],
  description: "Décrit un serviteur Battlegrounds avec son tier",
  usage: "<carte>",
  cooldown: 0,
  excludedChannels: ["lbineau"],
  execute: async (_channel: string, _user: string, params: string[], _msg: ChatMessage): Promise<CommandResponse> => {
    try {
      const cardName = params.join(" ");
      const cardData = await fetchCardData(cardName, CARD_TYPES.MINION);

      if (!cardData) {
        return {
          message: "Aucune carte trouvée portant ce nom 🤔",
          emotion: "",
          animation: "",
          emoji: "🤖",
        };
      }

      return {
        message: `${cardData.name.fr} - T${cardData.tier}: ${cleanText(cardData.text)}`,
        emotion: "",
        animation: "",
        emoji: "🤖",
        memoryNote: `[!card] ${cardData.name.fr} (T${cardData.tier})`,
      };
    } catch (error) {
      console.error("Error fetching card data:", error);
      throw error;
    }
  },
};
