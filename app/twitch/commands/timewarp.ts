import type { ChatMessage } from "@twurple/chat";
import type { CommandHandler, CommandResponse } from "./types.ts";
import { fetchCardData } from "../../battlegrounds/cards.ts";
import { CARD_TYPES } from "../../battlegrounds/types.ts";
import { cleanText } from "../../utils/utils.js";

export const timewarpCommand: CommandHandler = {
  name: "timewarp",
  aliases: ["warp", "chrono", "chronodistordu"],
  description: "Décrit une carte Chronodistordu",
  usage: "<carte>",
  cooldown: 0,
  excludedChannels: ["lbineau"],
  execute: async (_channel: string, _user: string, params: string[], _msg: ChatMessage): Promise<CommandResponse> => {
    try {
      const cardName = params.join(" ");
      const cardData = await fetchCardData(cardName, CARD_TYPES.TIMEWARP);

      if (!cardData) {
        return {
          message: "Aucune carte chronodistordue trouvé portant ce nom 🤔",
          emotion: "",
          animation: "",
          emoji: "🤖",
        };
      }

      const tierLabel = cardData.tier === 3 ? "chronodistorsion mineure" : cardData.tier === 5 ? "chronodistorsion majeure" : `T${cardData.tier}`;

      return {
        message: `${cardData.name.fr} - ${tierLabel}: ${cleanText(cardData.text) || "Aucune description disponible"}`,
        emotion: "",
        animation: "",
        emoji: "🤖",
        memoryNote: `[!timewarp] ${cardData.name.fr} (${tierLabel})`,
      };
    } catch (error) {
      console.error("Error fetching timewarp card data:", error);
      throw error;
    }
  },
};
