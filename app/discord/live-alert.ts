import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from "discord.js";
import type { ChannelData } from "../twitch/channel-data.ts";
import discordBot from "./discord-bot.ts";

export async function sendLiveAlert(
  guildId: string,
  channelId: string,
  message: string,
  channelData: ChannelData,
  roleId: string | null = null,
): Promise<boolean> {
  const twitchUrl = `https://www.twitch.tv/${channelData.channel}`;
  const embed = buildEmbed(channelData, twitchUrl);
  const buttons = buildWatchButton(twitchUrl);
  return discordBot.say(guildId, channelId, message, [embed], roleId, [buttons]);
}

function buildWatchButton(twitchUrl: string): ActionRowBuilder<ButtonBuilder> {
  const button = new ButtonBuilder().setLabel("Regarder le live").setStyle(ButtonStyle.Link).setURL(twitchUrl);
  return new ActionRowBuilder<ButtonBuilder>().addComponents(button);
}

function buildEmbed(channelData: ChannelData, twitchUrl: string): EmbedBuilder {
  const { displayName, profilePictureUrl, title, gameName, gameThumbnail, thumbnail, isGame } = channelData;

  const embed = new EmbedBuilder()
    .setAuthor(
      profilePictureUrl ? { name: displayName, iconURL: profilePictureUrl, url: twitchUrl } : { name: displayName, url: twitchUrl },
    )
    .setTitle(title || displayName)
    .setURL(twitchUrl)
    .setColor("#9146FF")
    .setThumbnail(gameThumbnail || null)
    .setImage(thumbnail || null)
    .setFooter({
      text: "Twitch",
      iconURL: "https://www.twitch.tv/favicon.ico",
    })
    .setTimestamp();

  if (gameName) {
    embed.addFields({ name: isGame ? "Jeu" : "Catégorie", value: gameName, inline: false });
  }
  return embed;
}
