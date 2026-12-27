import { Client, Events, GatewayIntentBits, REST } from "discord.js";
import { deleteGuildCommands } from "./guild-commands.ts";

/**
 * Delete Askobot's commands from all guilds
 * Can be run independently with: node app/discord/utils/delete-commands.ts
 */
export async function deleteCommands() {
  const clientId = process.env["DISCORD_CLIENT_ID"] as string;
  const token = process.env["DISCORD_TOKEN"] as string;

  if (!clientId || !token) {
    throw new Error("Missing DISCORD_CLIENT_ID or DISCORD_TOKEN environment variables");
  }

  const rest = new REST().setToken(token);

  // Create a temporary client to access guilds
  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
  });

  try {
    console.log("Started deleting Askobot's commands across all guilds.");

    // Wait for client to be ready
    await new Promise<void>((resolve, reject) => {
      client.once(Events.ClientReady, () => resolve());
      client.login(token).catch(reject);
    });

    let cleanedCount = 0;
    for (const guild of client.guilds.cache.values()) {
      try {
        const { deleted, kept } = await deleteGuildCommands(rest, clientId, guild.id);
        console.log(`Deleted ${deleted} commands from ${guild.name} (${guild.id}), kept ${kept} from other projects`);
        cleanedCount++;
      } catch (error) {
        console.error(`Failed to delete from ${guild.name}:`, error instanceof Error ? error.message : String(error));
      }
    }

    console.log(`Cleaned ${cleanedCount}/${client.guilds.cache.size} guilds.`);
  } catch (error) {
    console.error("Error deleting commands:", error);
    throw error;
  } finally {
    await client.destroy();
  }
}

// If this script is run directly, execute deleteCommands
if (import.meta.url === `file://${process.argv[1]}`) {
  await import("dotenv/config");
  deleteCommands()
    .then(() => {
      console.log("Delete completed successfully");
      process.exit(0);
    })
    .catch((error) => {
      console.error("Delete failed:", error);
      process.exit(1);
    });
}
