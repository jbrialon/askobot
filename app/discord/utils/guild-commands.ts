import { type APIApplicationCommand, type REST, Routes } from "discord.js";

import { commands } from "../commands/index.ts";
import { getCommandsData } from "./get-commands-data.ts";

const RETIRED_COMMAND_NAMES = ["channel", "setpatch"];

const ownCommandNames = new Set(commands.map((command) => command.data.name).concat(RETIRED_COMMAND_NAMES));

const splitExistingCommands = async (rest: REST, clientId: string, guildId: string) => {
  const existingCommands = (await rest.get(Routes.applicationGuildCommands(clientId, guildId))) as APIApplicationCommand[];
  const otherCommands = existingCommands.filter((command) => !ownCommandNames.has(command.name));

  return { otherCommands, ownCount: existingCommands.length - otherCommands.length };
};

export async function deployGuildCommands(rest: REST, clientId: string, guildId: string) {
  const { otherCommands } = await splitExistingCommands(rest, clientId, guildId);
  const ownCommands = getCommandsData(guildId);

  await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: (otherCommands as unknown[]).concat(ownCommands) });

  return { deployed: ownCommands.length, kept: otherCommands.length };
}

export async function deleteGuildCommands(rest: REST, clientId: string, guildId: string) {
  const { otherCommands, ownCount } = await splitExistingCommands(rest, clientId, guildId);

  await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: otherCommands });

  return { deleted: ownCount, kept: otherCommands.length };
}
