import type { CommandHandler } from "./types.ts";
import { askobotCommand } from "./askobot.ts";
import { patchCommand } from "./patch.ts";

export const commands: CommandHandler[] = [askobotCommand, patchCommand];
