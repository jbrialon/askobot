import {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  type SlashCommandSubcommandBuilder,
} from "discord.js";

import type { CommandHandler } from "./types.ts";
import channelStore from "../../channels/channel-store.ts";
import type { Channel } from "../../channels/types.ts";

// Discord shows at most 25 suggestions
const MAX_SUGGESTIONS = 25;

function addChannelOption(subcommand: SlashCommandSubcommandBuilder, name: string, description: string) {
  return subcommand
    .setName(name)
    .setDescription(description)
    .addStringOption((option) => option.setName("channel").setDescription("La chaîne Twitch").setRequired(true).setAutocomplete(true));
}

// Each subcommand only makes sense for some channels: no need to approve a channel that is already approved
function getChannelsFor(subcommand: string): Channel[] {
  if (subcommand === "pending") return channelStore.getChannels();
  if (subcommand === "approve") return channelStore.getPending();
  return channelStore.getAll();
}

export class ChannelCommand implements CommandHandler {
  data = new SlashCommandBuilder()
    .setName("channel")
    .setDescription("Gérer les chaînes Twitch qui ont ajouté Askobot")
    .addSubcommand((subcommand) => addChannelOption(subcommand, "pending", "Remettre une chaîne en attente, Askobot quitte son chat"))
    .addSubcommand((subcommand) => addChannelOption(subcommand, "approve", "Accepter une chaîne en attente"))
    .addSubcommand((subcommand) => addChannelOption(subcommand, "remove", "Supprimer une chaîne et ses interactions"))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

  // Only deployed on the Askobot server, where the logs are
  guildId = "1157764771681144924";

  // The name is shown, the Twitch id is what the command receives
  async autocomplete(interaction: AutocompleteInteraction): Promise<void> {
    const typedText = interaction.options.getFocused().toLowerCase();
    const suggestions = getChannelsFor(interaction.options.getSubcommand())
      .filter((channel) => channel.twitchLogin.includes(typedText))
      .slice(0, MAX_SUGGESTIONS)
      .map((channel) => ({ name: channel.twitchLogin, value: channel.twitchId }));

    await interaction.respond(suggestions);
  }

  async execute(interaction: ChatInputCommandInteraction): Promise<void> {
    const subcommand = interaction.options.getSubcommand();
    const twitchId = interaction.options.getString("channel", true);

    // The option is free text, so someone can type anything instead of picking a suggestion
    const channel = getChannelsFor(subcommand).find((possibleChannel) => possibleChannel.twitchId === twitchId);
    if (!channel) {
      await interaction.reply({ content: "Aucune chaîne correspondante.", flags: MessageFlags.Ephemeral });
      return;
    }

    // Approving sets up EventSub, which can take longer than the 3 seconds Discord gives to answer
    await interaction.deferReply();

    // Loaded here and not at the top: the lifecycle logs to Discord, which loads this command, a loop at startup
    const { approveChannel, suspendChannel, removeChannel } = await import("../../channels/channel-lifecycle.ts");

    if (subcommand === "pending") {
      await suspendChannel(twitchId);
      await interaction.editReply(`**${channel.twitchLogin}** remise en attente, Askobot a quitté son chat.`);
      return;
    }

    if (subcommand === "approve") {
      await approveChannel(twitchId);
      await interaction.editReply(`**${channel.twitchLogin}** approuvée, Askobot rejoint son chat.`);
      return;
    }

    await removeChannel(twitchId, "removed from Discord");
    await interaction.editReply(`**${channel.twitchLogin}** supprimée avec ses interactions.`);
  }
}

export const channelCommand = new ChannelCommand();
