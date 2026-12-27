import type { ChatMessage } from "@twurple/chat";
import type { CommandHandler, CommandResponse } from "./types.ts";
import { getPatchMessage } from "../../battlegrounds/patch-message.ts";

export const patchCommand: CommandHandler = {
  name: "patch",
  aliases: ["patchnote", "patchnotes", "maj"],
  description: "Donne le lien des notes du dernier patch Battlegrounds",
  usage: "",
  cooldown: 0,
  category: "battlegrounds",
  execute: async (_channel: string, _user: string, _params: string[], _msg: ChatMessage): Promise<CommandResponse> => {
    return {
      message: getPatchMessage(),
      emotion: "",
      animation: "",
    };
  },
};
