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

export interface OverlaySettings {
  overlay: ChannelOverlay | null;
  overlayHidden: boolean;
}

export interface ManagerEvents {
  "chat-history": [history: ChatEntry[]];
  "audio-voice": [voice: AudioVoice];
  "speaking-change": [isSpeaking: boolean];
  "example-voice": [audioUrl: string | null]; // null to stop talking
  "grid-visible": [visible: boolean];
  "muted-change": [muted: boolean];
  "mobile-change": [isMobile: boolean];
  "overlay-change": [isOverlay: boolean];
  "hidden-change": [];
  "placement-change": [placement: ChannelOverlay | null];
  "page-entered": [routeName: string]; // the page transition is over
  "anchor-change": [name: AnchorName, anchor: HTMLElement | null];
}

// position: where the robot floats, lookAt: where it faces
export type AnchorName = "position" | "lookAt";

// Distance from the right and bottom of the screen, in vw and vh
export interface OverlayAnchor {
  right: number;
  bottom: number;
}

export interface ChannelOverlay {
  position: OverlayAnchor;
  lookAt: OverlayAnchor;
  scale?: number;
}

// Same breakpoint as the CSS
const mobileQuery = window.matchMedia("(max-width: 767px)");

// Pixels to vw + vh
function toPercent(pixels: number, viewportSize: number): number {
  const percent = Math.min(Math.max((pixels / viewportSize) * 100, 0), 100);
  return Math.round(percent * 100) / 100;
}

type ManagerEventName = keyof ManagerEvents;
type Listener<EventName extends ManagerEventName> = (...eventData: ManagerEvents[EventName]) => void;

class Manager extends EventEmitter {
  channel = "";
  socket: Socket | null = null;
  gridVisible = true;
  muted = true;
  isMobile = mobileQuery.matches;
  isOverlay = false; // On the OBS overlay the robot stays hidden until it has something to say
  isPlacing = false; // On the page where the streamer places the robot
  placement: ChannelOverlay | null = null; // Where the robot is right now, null for the default place
  overlay: ChannelOverlay | null = null; // Saved placement of the overlay channel
  overlayHidden = true; // Setting of the channel, hidden until the server answers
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

  // The robot only shows up when it has something to say
  get isHiddenByDefault(): boolean {
    return this.isOverlay && this.overlayHidden;
  }

  get followsMouse(): boolean {
    return !this.isOverlay && !this.isPlacing;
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

  setOverlaySettings(settings: OverlaySettings): void {
    const hasHiddenChanged = settings.overlayHidden !== this.overlayHidden;
    this.overlay = settings.overlay;
    this.overlayHidden = settings.overlayHidden;
    if (!this.isOverlay) return;

    this.setPlacement(settings.overlay);
    if (hasHiddenChanged) this.trigger("hidden-change");
  }

  setPlacement(placement: ChannelOverlay | null): void {
    this.placement = placement;
    // Moved before the event, so the robot reads the new place
    this.placeAnchor("position");
    this.placeAnchor("lookAt");
    this.trigger("placement-change", placement);
  }

  setAnchor(name: AnchorName, anchor: HTMLElement | null): void {
    this.anchors[name] = anchor;
    this.placeAnchor(name);
    this.trigger("anchor-change", name, anchor);
  }

  readAnchor(name: AnchorName): OverlayAnchor {
    const anchor = this.anchors[name];
    if (!anchor) return { right: 0, bottom: 0 };

    const computedStyle = getComputedStyle(anchor);
    return {
      right: toPercent(parseFloat(computedStyle.right), window.innerWidth),
      bottom: toPercent(parseFloat(computedStyle.bottom), window.innerHeight),
    };
  }

  moveAnchor(name: AnchorName, screenX: number, screenY: number): void {
    const place: OverlayAnchor = {
      right: toPercent(window.innerWidth - screenX, window.innerWidth),
      bottom: toPercent(window.innerHeight - screenY, window.innerHeight),
    };
    this.setPlacement({
      position: name === "position" ? place : this.readAnchor("position"),
      lookAt: name === "lookAt" ? place : this.readAnchor("lookAt"),
      scale: this.placement?.scale ?? 1,
    });
  }

  setScale(scale: number): void {
    this.setPlacement({
      position: this.readAnchor("position"),
      lookAt: this.readAnchor("lookAt"),
      scale,
    });
  }

  showAnchors(visible: boolean): void {
    this.anchors.position?.classList.toggle("is-visible", visible);
    this.anchors.lookAt?.classList.toggle("is-visible", visible);
  }

  // An empty style goes back to the position from the CSS
  placeAnchor(name: AnchorName): void {
    const anchor = this.anchors[name];
    if (!anchor) return;

    const place = this.placement?.[name];
    anchor.style.right = place ? `${place.right}vw` : "";
    anchor.style.bottom = place ? `${place.bottom}vh` : "";
  }

  // Plays a test voice as if it came from the server
  async simulateVoice(): Promise<void> {
    const response = await fetch("/audio/voice/test.mp3");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const bytes = new Uint8Array(await response.arrayBuffer());

    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });

    this.trigger("audio-voice", {
      channel: this.channel,
      content: { message: "Simulated voice", emotion: "playful", animation: "talk" },
      audioBuffer: btoa(binary),
    });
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

    this.socket.on("overlay-settings", (settings: OverlaySettings) => {
      this.setOverlaySettings(settings);
    });

    this.socket.on("play-example", () => {
      this.simulateVoice().catch((error) => {
        console.error("Example voice failed", error);
      });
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
