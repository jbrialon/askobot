export interface PageVoice {
  text: string;
  audio: string;
}

export const pageVoices = {
  oauth: {
    text: "Il me faut quelques permissions. Promis, la seule chose que je modifie, ce sont les demandes de points de chaîne.",
    audio: "/audio/voice/pages/oauth.mp3",
  },
} satisfies Record<string, PageVoice>;
