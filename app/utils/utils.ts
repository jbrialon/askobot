// "1er" for first place, "2ème", "3ème"... for the others
const getFrenchOrdinal = (rank: number): string => {
  if (rank === 1) return `${rank}er`;
  return `${rank}ème`;
};

// Removes <b> and <i> tags and turns line breaks into spaces, so card text fits on one chat line
const cleanText = (text: string | undefined): string => {
  if (!text) return "";
  return text
    .replace(/<\/?(b|i)>/g, "")
    .replace(/\s*\n\s*/g, " ")
    .trim();
};

// Runs an action again when it fails, only for actions that are safe to run twice
const retry = async <Result>(action: () => Promise<Result>, attempts: number, delay: number): Promise<Result> => {
  for (let attempt = 1; attempt < attempts; attempt++) {
    try {
      return await action();
    } catch (error) {
      console.warn(`[Retry] Attempt ${attempt}/${attempts} failed:`, error instanceof Error ? error.message : error);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  return action();
};

export { getFrenchOrdinal, cleanText, retry };
