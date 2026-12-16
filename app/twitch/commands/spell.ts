import type { ChatMessage } from "@twurple/chat";
import type { CommandHandler, CommandResponse } from "./types.ts";
import { fetchCardData } from "../../battlegrounds/cards.ts";
import { CARD_TYPES } from "../../battlegrounds/types.ts";
import { cleanText } from "../../utils/utils.js";

export const spellCommand: CommandHandler = {
  name: "spell",
  aliases: ["spells", "sort"],
  description: "Décrit un sort de taverne Battlegrounds",
  usage: "<sort>",
  cooldown: 0,
  excludedChannels: ["lbineau"],
  execute: async (_channel: string, _user: string, params: string[], _msg: ChatMessage): Promise<CommandResponse> => {
    try {
      const spellName = params.join(" ");
      const spellData = await fetchCardData(spellName, CARD_TYPES.SPELL);

      if (!spellData) {
        return {
          message: "Aucun sort trouvé portant ce nom 🤔",
          emotion: "",
          animation: "",
          emoji: "🤖",
        };
      }

      return {
        message: `${spellData.name.fr} - T${spellData.tier}: ${cleanText(spellData.text)}`,
        emotion: "",
        animation: "",
        emoji: "🤖",
        memoryNote: `[!spell] ${spellData.name.fr} (T${spellData.tier})`,
      };
    } catch (error) {
      console.error("Error fetching spell data:", error);
      throw error;
    }
  },
};
