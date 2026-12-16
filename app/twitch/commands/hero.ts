import type { ChatMessage } from "@twurple/chat";
import type { CommandHandler, CommandResponse } from "./types.ts";
import { fetchCardData, getHeroPower } from "../../battlegrounds/cards.ts";
import { CARD_TYPES } from "../../battlegrounds/types.ts";
import { cleanText } from "../../utils/utils.js";

export const heroCommand: CommandHandler = {
  name: "hero",
  aliases: ["hp", "héro"],
  description: "Décrit le pouvoir héroïque d'un héros Battlegrounds",
  usage: "<héros>",
  cooldown: 0,
  excludedChannels: ["lbineau"],
  execute: async (_channel: string, _user: string, params: string[], _msg: ChatMessage): Promise<CommandResponse> => {
    try {
      const heroName = params.join(" ");
      const heroData = await fetchCardData(heroName, CARD_TYPES.HERO);

      if (!heroData) {
        return {
          message: "Aucun hero trouvé portant ce nom 🤔",
          emotion: "",
          animation: "",
          emoji: "🤖",
        };
      }

      const heroPower = getHeroPower(heroData);
      const heroPowerText = heroPower ? `${heroPower.name.fr} - ${cleanText(heroPower.text)}` : "Aucune description disponible";

      return {
        message: `${heroData.name.fr}: ${heroPowerText}`,
        emotion: "",
        animation: "",
        emoji: "🤖",
        memoryNote: `[!hero] ${heroData.name.fr}`,
      };
    } catch (error) {
      console.error("Error fetching hero data:", error);
      throw error;
    }
  },
};
