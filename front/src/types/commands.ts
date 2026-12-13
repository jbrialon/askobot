export interface ChatCommand {
  name: string;
  aliases: string[];
  description: string;
  usage: string;
  cooldown: number;
  channels: string[];
}

export interface CommandsResponse {
  channels: string[];
  commands: ChatCommand[];
}
