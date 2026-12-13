// twurple's parseChatMessage
export interface ChatUser {
  "display-name": string;
  username: string;
  color?: string;
}

export interface ChatTextPart {
  type: "text";
  text: string;
}

export interface ChatEmotePart {
  type: "emote";
  id: string;
  name: string;
}

export interface ChatCheerPart {
  type: "cheer";
  name: string;
  amount: number;
}

export type ChatMessagePart = ChatTextPart | ChatEmotePart | ChatCheerPart;

export interface ChatEntry {
  channel: string;
  user: ChatUser;
  message: ChatMessagePart[];
  timestamp: number;
}
