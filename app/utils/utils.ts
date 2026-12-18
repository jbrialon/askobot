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

export { getFrenchOrdinal, cleanText };
