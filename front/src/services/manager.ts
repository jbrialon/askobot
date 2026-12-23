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
  "muted-change": [muted: boolean];
  "mobile-change": [isMobile: boolean];
  "overlay-change": [isOverlay: boolean];
  "page-entered": [routeName: string]; // the page transition is over
  "anchor-change": [name: AnchorName, anchor: HTMLElement | null];
}

// position: where the robot floats, lookAt: where it faces
export type AnchorName = "position" | "lookAt";

// Same breakpoint as the CSS
const mobileQuery = window.matchMedia("(max-width: 767px)");

type ManagerEventName = keyof ManagerEvents;
type Listener<EventName extends ManagerEventName> = (...eventData: ManagerEvents[EventName]) => void;

class Manager extends EventEmitter {
  channel = "";
  socket: Socket | null = null;
  gridVisible = true;
  muted = true;
  isMobile = mobileQuery.matches;
  isOverlay = false; // On the OBS overlay the robot stays hidden until it has something to say
  // HTML elements placing the robot on screen, null to use its default position and rotation
  anchors: Record<AnchorName, HTMLElement | null> = {
    position: null,
    lookAt: null,
  };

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

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.trigger("muted-change", muted);
  }

  setOverlay(isOverlay: boolean): void {
    this.isOverlay = isOverlay;
    this.trigger("overlay-change", isOverlay);
  }

  setAnchor(name: AnchorName, anchor: HTMLElement | null): void {
    this.anchors[name] = anchor;
    this.trigger("anchor-change", name, anchor);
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
