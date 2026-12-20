import type { CommandHandler } from "./types.ts";
import { askobotCommand } from "./askobot.ts";
import { setPatchCommand } from "./setpatch.ts";
import { channelCommand } from "./channel.ts";

export const commands: CommandHandler[] = [askobotCommand, setPatchCommand, channelCommand];
