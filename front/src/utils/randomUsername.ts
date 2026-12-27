const firstWords = ["Murloc", "Dragon", "Pirate", "Naga", "Gobelin", "Banane", "Taverne", "Croquette", "Raclette", "Pixel"];
const secondWords = ["Furtif", "Turbo", "Masque", "Cosmique", "Perdu", "Sauvage", "Supreme", "Tranquille", "Magique", "Express"];

const pickRandom = (words: string[]): string => {
  return words[Math.floor(Math.random() * words.length)] ?? "";
};

export const generateUsername = (): string => {
  const number = Math.floor(Math.random() * 100);
  return `${pickRandom(firstWords)}${pickRandom(secondWords)}_${number}`;
};
