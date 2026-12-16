import type { ChatMessage } from "@twurple/chat";
import type { CommandHandler, CommandResponse } from "./types.ts";
import { fetchCardData, getCompanion } from "../../battlegrounds/cards.ts";
import { CARD_TYPES } from "../../battlegrounds/types.ts";
import { cleanText } from "../../utils/utils.js";

export const buddyCommand: CommandHandler = {
  name: "buddy",
  aliases: ["companion", "compagnon", "buddies"],
  description: "Décrit le compagnon d'un héros Battlegrounds",
  usage: "<héros>",
  cooldown: 0,
  excludedChannels: ["lbineau"],
  execute: async (_channel: string, _user: string, params: string[], _msg: ChatMessage): Promise<CommandResponse> => {
    try {
      const heroName = params.join(" ");
      const heroData = await fetchCardData(heroName, CARD_TYPES.HERO);

      const companion = heroData ? getCompanion(heroData) : null;

      if (!companion) {
        return {
          message: "Aucune information trouvée pour le buddy 🤔",
          emotion: "",
          animation: "",
          emoji: "🤖",
        };
      }

      return {
        message: `${companion.name.fr} - T${companion.tier}: ${cleanText(companion.text)}`,
        emotion: "",
        animation: "",
        emoji: "🤖",
        memoryNote: `[!buddy] ${companion.name.fr} (T${companion.tier})`,
      };
    } catch (error) {
      console.error("Error fetching hero data:", error);
      throw error;
    }
  },
};
