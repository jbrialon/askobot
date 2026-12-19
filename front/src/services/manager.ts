import type { Socket } from "socket.io-client";
import EventEmitter from "@/Experience/Utils/EventEmitter.js";
import type { ChatEntry } from "@/types/chat";
import { connectToChannel } from "@/utils/socket";

export interface AskobotResponse {
  message: string;
  emotion: string;
  animation: string;
}

export interface AudioVoice {
  channel: string;
  content: AskobotResponse;
  audioBuffer: string | null; // base64 audio, null when the voice generation failed
}

export interface ManagerEvents {
  "chat-history": [history: ChatEntry[]];
  "audio-voice": [voice: AudioVoice];
  "example-voice": [audioUrl: string | null]; // null to stop talking
  "grid-visible": [visible: boolean];
  "mobile-change": [isMobile: boolean];
  "page-entered": [routeName: string]; // the page transition is over
  "anchor-change": [anchor: HTMLElement | null];
}

// Same breakpoint as the CSS
const mobileQuery = window.matchMedia("(max-width: 767px)");

type ManagerEventName = keyof ManagerEvents;
type Listener<EventName extends ManagerEventName> = (...eventData: ManagerEvents[EventName]) => void;

class Manager extends EventEmitter {
  channel = "";
  socket: Socket | null = null;
  gridVisible = true;
  isMobile = mobileQuery.matches;
  // HTML element the robot sits behind, null to use its default position
  anchor: HTMLElement | null = null;

  constructor() {
    super();
    mobileQuery.addEventListener("change", (event) => {
      this.isMobile = event.matches;
      this.trigger("mobile-change", event.matches);
    });
  }

  setGridVisible(visible: boolean): void {
    this.gridVisible = visible;
    this.trigger("grid-visible", visible);
  }

  setAnchor(anchor: HTMLElement | null): void {
    this.anchor = anchor;
    this.trigger("anchor-change", anchor);
  }

  connect(channel: string): void {
    if (channel === this.channel) return;
    this.disconnect();
    if (!channel) return;

    this.channel = channel;
    this.socket = connectToChannel(channel);

    this.socket.on("chat-history", (history: ChatEntry[]) => {
      this.trigger("chat-history", history);
    });

    this.socket.on("audio-voice", (voice: AudioVoice) => {
      this.trigger("audio-voice", voice);
    });
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
    this.channel = "";
  }

  override on<EventName extends ManagerEventName>(eventName: EventName, callback: Listener<EventName>) {
    return super.on(eventName, callback);
  }

  override off<EventName extends ManagerEventName>(eventName: EventName, callback: Listener<EventName>) {
    return super.off(eventName, callback);
  }

  override trigger<EventName extends ManagerEventName>(eventName: EventName, ...eventData: ManagerEvents[EventName]) {
    return super.trigger(eventName, ...eventData);
  }
}

export default new Manager();
