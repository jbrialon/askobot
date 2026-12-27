import { type APIApplicationCommand, type REST, Routes } from "discord.js";

import { commands } from "../commands/index.ts";
import { getCommandsData } from "./get-commands-data.ts";

const ownCommandNames = new Set(commands.map((command) => command.data.name));

/**
 * Deploy our commands to one guild
 */
export async function deployGuildCommands(rest: REST, clientId: string, guildId: string) {
  const route = Routes.applicationGuildCommands(clientId, guildId);
  const existingCommands = (await rest.get(route)) as APIApplicationCommand[];
  const otherCommands = existingCommands.filter((command) => !ownCommandNames.has(command.name));
  const ownCommands = getCommandsData(guildId);

  await rest.put(route, { body: (otherCommands as unknown[]).concat(ownCommands) });

  return { deployed: ownCommands.length, kept: otherCommands.length };
}
