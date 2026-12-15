import { Mistral } from "@mistralai/mistralai";
import type { SpeechOutputFormat } from "@mistralai/mistralai/models/components";

// Mistral speech model
const MODEL = "voxtral-mini-tts-latest";

// mp3 is lighter than wav
const FORMAT: SpeechOutputFormat = "mp3";

// A sentence takes 1 to 2 s, a bit more on the first call
const TIMEOUT_MS = 30000;

// Mistral charges per character and the bot says a sentence or two, so anything longer is a bug
const MAX_CHARS = 600;

const EMOJI_REGEX =
  /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu;

type SpeakParams = {
  text: string;
  voiceId?: string;
};

// Turn any Mistral error into one short line so I can understand where the error comes from
const explain = (error: unknown): string => {
  const status = (error as { statusCode?: number })?.statusCode;

  if (!status || status < 400) {
    return `cannot reach Mistral: ${(error as Error)?.message}`;
  }

  const hints: Record<number, string> = {
    401: "check MISTRAL_API_KEY",
    403: "check MISTRAL_API_KEY",
    404: "check MISTRAL_VOICE_ID, that voice does not exist",
    422: "Mistral would not say that",
    429: "rate limited",
  };
  const hint = hints[status];

  return hint ? `Mistral returned ${status}: ${hint}` : `Mistral returned ${status}`;
};

class Voice {
  private mistral: Mistral;
  private voiceId: string | undefined;

  constructor() {
    this.mistral = new Mistral({
      apiKey: process.env["MISTRAL_API_KEY"],
    });
    this.voiceId = process.env["MISTRAL_VOICE_ID"];
  }

  // TODO: make AskOS returns "spokenMessage" instead
  // Twitch chat text read as is sounds odd, so handles, hashtags, emojis and line breaks are cleaned
  sanitizeText(text: string): string {
    return text
      .replace(/@([\w_]+)/g, "$1")
      .replace(/#/g, "hashtag ")
      .replace(EMOJI_REGEX, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  // Returns the mp3 as a Buffer, or null so the bot still answers in chat without a voice
  async speak({ text, voiceId = this.voiceId }: SpeakParams): Promise<Buffer | null> {
    if (!voiceId) {
      console.error("[TTS]: MISTRAL_VOICE_ID is not set, no voice generated");
      return null;
    }

    const cleanText = this.sanitizeText(text);
    if (!cleanText) return null;
    if (cleanText.length > MAX_CHARS) {
      console.error(`[TTS]: too long to say, ${cleanText.length} characters (max ${MAX_CHARS})`);
      return null;
    }

    console.log(`[TTS]: ${cleanText}`);

    try {
      const response = await this.mistral.audio.speech.complete(
        {
          model: MODEL,
          voiceId: voiceId,
          input: cleanText,
          responseFormat: FORMAT,
        },
        { timeoutMs: TIMEOUT_MS },
      );

      // The sound comes back as base64 text inside the json
      if (typeof response?.audioData !== "string") {
        console.error("[TTS]: Mistral response has no audio");
        return null;
      }

      return Buffer.from(response.audioData, "base64");
    } catch (error) {
      console.error(`[TTS]: ${explain(error)}`);
      return null;
    }
  }
}

const voice = new Voice();
export default voice;
