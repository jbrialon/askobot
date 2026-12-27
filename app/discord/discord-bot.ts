import { EventEmitter } from "events";
import {
  ChannelType,
  Client,
  Collection,
  DiscordAPIError,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  MessageFlags,
  PermissionFlagsBits,
  REST,
  RESTJSONErrorCodes,
  Routes,
  type ActivitiesOptions,
  type Guild,
} from "discord.js";

import { commands } from "./commands/index.ts";
import { deployGuildCommands } from "./utils/guild-commands.ts";
import type { DiscordOption, DiscordServer } from "./types.ts";

const ANNOUNCE_PERMISSIONS = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
const NOT_IN_GUILD_CODES: number[] = [RESTJSONErrorCodes.UnknownGuild, RESTJSONErrorCodes.MissingAccess];

// guild = discord server
class DiscordBot extends EventEmitter {
  private client: Client;
  private clientId: string;
  private token: string;
  private logGuildId: string = "1157764771681144924";
  private logsChannelId: string = "1158084205658517584";
  private commands: Collection<string, any>;

  constructor() {
    super();

    this.clientId = process.env["DISCORD_CLIENT_ID"] as string;
    this.token = process.env["DISCORD_TOKEN"] as string;

    if (!this.clientId || !this.token) {
      throw new Error("Missing DISCORD_CLIENT_ID or DISCORD_TOKEN environment variables");
    }

    this.client = new Client({
      intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
    });
    // Lets the settings page ask Discord even when the bot isn't connected
    this.client.rest.setToken(this.token);
    this.commands = new Collection();

    this.setupCommands();
    this.setupEventHandlers();

    if (process.env["DISABLE_BOTS"] === "true") {
      console.log("[DiscordBot] DISABLE_BOTS is on, not connecting to Discord");
      return;
    }
    this.connect();
  }

  private setupCommands() {
    // Load commands into the collection
    for (const command of commands) {
      if ("data" in command && "execute" in command) {
        this.commands.set(command.data.name, command);
      } else {
        console.log(`[WARNING] A command is missing a required "data" or "execute" property.`);
      }
    }
  }

  private setupEventHandlers() {
    this.client.on(Events.InteractionCreate, this.handleInteraction.bind(this));
    this.client.once(Events.ClientReady, this.handleReady.bind(this));
    this.client.on(Events.GuildCreate, this.handleGuildJoin.bind(this));
    this.client.on(Events.GuildDelete, (guild) => this.emit("guild-left", guild.id));
    this.client.on(Events.Error, (error) => console.error("[DiscordBot] Client error:", error));
  }

  private async handleInteraction(interaction: any) {
    if (interaction.isChatInputCommand()) {
      const command = this.commands.get(interaction.commandName);

      if (!command) {
        console.error(`No command matching ${interaction.commandName} was found.`);
        return;
      }

      try {
        await command.execute(interaction);
      } catch (error) {
        console.error(error);
        const errorMessage = {
          content: "There was an error while executing this command!",
          flags: MessageFlags.Ephemeral,
        };

        try {
          if (interaction.replied || interaction.deferred) {
            await interaction.followUp(errorMessage);
          } else {
            await interaction.reply(errorMessage);
          }
        } catch (replyError) {
          console.error("[DiscordBot] Could not send the error message:", replyError);
        }
      }
      return;
    }

    // Discord asks for suggestions while an option with autocomplete is being typed
    if (interaction.isAutocomplete()) {
      const command = this.commands.get(interaction.commandName);

      try {
        await command?.autocomplete?.(interaction);
      } catch (error) {
        console.error(`Autocomplete failed for ${interaction.commandName}:`, error);
      }
    }
  }

  private async handleReady(readyClient: Client) {
    console.log(`Discord Bot Ready! Logged in as ${readyClient.user?.tag}`);

    // Set bot status with no activity (just online)
    this.client.user?.setPresence({
      status: "online",
    });

    this.emit("ready");
  }

  private async handleGuildJoin(guild: any) {
    console.log(`Joined new guild: ${guild.name} (${guild.id})`);

    const rest = new REST().setToken(this.token);

    try {
      const { deployed, kept } = await deployGuildCommands(rest, this.clientId, guild.id);
      console.log(`Successfully deployed ${deployed} commands to ${guild.name}, kept ${kept} from other projects`);
    } catch (error) {
      console.error(`Failed to deploy commands to ${guild.name}:`, error instanceof Error ? error.message : String(error));
    }
  }

  // The line shown under the bot's name in the member list
  public setActivity(activity: ActivitiesOptions) {
    this.client.user?.setPresence({ status: "online", activities: [activity] });
  }

  // Without the live connection nothing refreshes the cache, so the server is always fetched again
  private async fetchGuild(guildId: string): Promise<Guild | null> {
    try {
      return await this.client.guilds.fetch({ guild: guildId, force: !this.client.isReady() });
    } catch (error) {
      if (error instanceof DiscordAPIError && NOT_IN_GUILD_CODES.includes(Number(error.code))) return null;
      throw error;
    }
  }

  // What the settings page needs to know about a server, or null when the bot isn't in it
  public async getServer(guildId: string): Promise<DiscordServer | null> {
    const guild = await this.fetchGuild(guildId);
    if (!guild) return null;

    const [botMember, guildChannels] = await Promise.all([
      guild.members.fetch({ user: this.clientId, force: !this.client.isReady() }),
      guild.channels.fetch(),
    ]);

    const channels: DiscordOption[] = [];
    for (const channel of guildChannels.values()) {
      if (channel?.type !== ChannelType.GuildText && channel?.type !== ChannelType.GuildAnnouncement) continue;
      if (channel.permissionsFor(botMember).has(ANNOUNCE_PERMISSIONS)) {
        channels.push({ id: channel.id, name: channel.name });
      }
    }

    // Other roles would show up in the message without notifying anyone
    const canMentionEveryone = botMember.permissions.has(PermissionFlagsBits.MentionEveryone);
    const roles = guild.roles.cache.filter((role) => !role.managed && (role.mentionable || canMentionEveryone));

    return {
      id: guild.id,
      name: guild.name,
      iconUrl: guild.iconURL({ size: 64, forceStatic: true }),
      addedAt: botMember.joinedAt?.toISOString() ?? null,
      channels,
      roles: roles.map((role) => ({ id: role.id, name: role.id === guild.id ? "@everyone" : `@${role.name}` })),
    };
  }

  public async leaveServer(guildId: string): Promise<void> {
    // The local database doesn't know which servers are used in production
    if (guildId === this.logGuildId || process.env["APP_ENV"] === "development") {
      console.log(`[DiscordBot] Staying in the server ${guildId}`);
      return;
    }
    await this.client.rest.delete(Routes.userGuild(guildId));
  }

  // Send a message to a specific channel in a guild, only the given role can be notified
  public async say(
    guildId: string,
    channelId: string,
    message: string,
    embeds: EmbedBuilder[] = [],
    roleId: string | null = null,
  ): Promise<boolean> {
    try {
      const guild = await this.fetchGuild(guildId);
      const channel = await guild?.channels.fetch(channelId);
      if (!channel || !("send" in channel)) {
        console.error(`Channel not found or not text-based: ${channelId}`);
        return false;
      }

      // The role with the id of the server is @everyone
      const isEveryone = roleId === guildId;
      const mention = isEveryone ? "@everyone " : roleId ? `<@&${roleId}> ` : "";

      await channel.send({
        content: `${mention}${message}`,
        embeds,
        allowedMentions: isEveryone ? { parse: ["everyone"] } : { roles: roleId ? [roleId] : [] },
      });
      return true;
    } catch (error) {
      console.error("Error sending message:", error);
      return false;
    }
  }

  // Function used to log into the log channel on discord
  public async log(embed: EmbedBuilder) {
    try {
      const guild = this.client.guilds.cache.get(this.logGuildId);
      if (!guild) {
        console.error(`Log guild not found: ${this.logGuildId}`);
        return;
      }

      const channel = guild.channels.cache.get(this.logsChannelId);
      if (!channel || !("send" in channel)) {
        console.error(`Log channel not found or not text-based: ${this.logsChannelId}`);
        return;
      }

      await channel.send({ embeds: [embed] });
    } catch (error) {
      console.error("Error sending log message:", error);
    }
  }

  private connect() {
    this.client.login(this.token).catch((error) => {
      console.error("[DiscordBot] Login failed:", error);
      process.exit(1);
    });
  }

  public async disconnect() {
    await this.client.destroy();
  }
}

const discordBot = new DiscordBot();
export default discordBot;
