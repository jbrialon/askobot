import { z } from "zod";
import config from "../../../config.js";

/**
 * ResponseCore - AskOS Response Structure Enforcer
 *
 * Defines and validates output schemas for emotion, animation, and message content.
 * No response leaves AskOS without proper structure.
 * Because JSON doesn't validate itself (Unfortunately)
 *
 * [Note: Schema violations will be reported to the AskOS supervisor]
 * Part of the AskOS Core Systems v0.2alpha
 */

class ResponseCore {
  /**
   * Creates and returns the output schema for AskOS responses
   * Validates message content, emotion, and animation fields
   */
  createOutputSchema(withVoice = false) {
    const schema = z.object({
      message: z.string(),
      emotion: z.enum(config.mood as [string, ...string[]]),
      animation: z.enum(config.animations as [string, ...string[]]),
    });

    return withVoice ? schema.extend({ spokenMessage: z.string() }) : schema;
  }

  /**
   * Generates the output format instructions for the AI prompt
   * Includes the JSON structure with maxChar constraint and available options
   */
  buildOutputFormat(maxChar: number, withVoice = false): string {
    const spokenField = withVoice ? `\n  "spokenMessage": "The same response, written to be read out loud",` : "";
    const spokenRules = withVoice
      ? `

## spokenMessage
The response is also read out loud by a French text-to-speech voice. Write spokenMessage as it should be heard:
- message stays a normal chat message (digits, @, emojis as usual), only spokenMessage follows these rules
- Same meaning and tone as message, nothing added
- Each name used in message, respelled only if a French reader would say it wrong (e.g. "Kevlyn" → "Kévline")
- No @, #, emojis, links or markdown
- Numbers, symbols and abbreviations written as words (e.g. "8k MMR" → "huit mille MMR")
- Words in ALL CAPS written in normal case (e.g. "INCROYABLE" → "incroyable"), except acronyms, which stay in caps (e.g. "MMR")
- Keep the punctuation of message (! ? ...), it carries the emotion`
      : "";

    return `# Output Format
Return a JSON response with the following structure:
<<<
{
  "message": "Your response (max ${maxChar} Characters)",${spokenField}
  "emotion": "${config.mood.join(" | ")}",
  "animation": "${config.animations.join(" | ")}"
}
>>>${spokenRules}`;
  }
}

// Singleton instance
const responseCore = new ResponseCore();
export default responseCore;
