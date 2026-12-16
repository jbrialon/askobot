// Function to add French ordinal suffixes
const getFrenchOrdinal = (rank) => {
  if (rank === 1) return `${rank}er`; // "1er" for 1st place
  return `${rank}ème`; // "2ème", "3ème", etc. for other ranks
};

// Removes <b> and <i> tags and turns line breaks into spaces, so card text fits on one chat line
const cleanText = (text) => {
  if (!text) return "";
  return text
    .replace(/<\/?(b|i)>/g, "")
    .replace(/\s*\n\s*/g, " ")
    .trim();
};

export { getFrenchOrdinal, cleanText };
