import { ChatInputCommandInteraction, MessageFlags, SlashCommandBuilder } from "discord.js";

import { getPatchMessage } from "../../battlegrounds/patch-message.ts";
import channelStore from "../../channels/channel-store.ts";
import { isCategoryEnabled } from "../../twitch/commands/types.ts";
import type { CommandHandler } from "./types.ts";

export class PatchCommand implements CommandHandler {
  data = new SlashCommandBuilder().setName("patch").setDescription("Donne le lien des notes du dernier patch Battlegrounds");

  async execute(interaction: ChatInputCommandInteraction): Promise<void> {
    const channel = interaction.guildId ? channelStore.findByDiscordGuild(interaction.guildId) : undefined;

    // Works on every server, unless its streamer turned Battlegrounds off
    if (channel && !isCategoryEnabled(channel.disabledCategories, "battlegrounds")) {
      await interaction.reply({ content: "Les commandes Battlegrounds sont désactivées sur ce serveur.", flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.reply(getPatchMessage());
  }
}

export const patchCommand = new PatchCommand();
