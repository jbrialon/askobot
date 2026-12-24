export interface ChatCommand {
  name: string;
  aliases: string[];
  description: string;
  usage: string;
  cooldown: number;
}

export interface CommandsResponse {
  commands: ChatCommand[];
}
