export interface PageVoice {
  text: string;
  audio: string;
}

export const pageVoices = {
  oauth: {
    text: "Initialisation de mes systèmes ultra avancés ! Il me faut juste quelques permissions. Promis, je ne casse rien, mes protocoles de sécurité sont infaillibles. Enfin, presque.",
    audio: "/audio/voice/pages/oauth.mp3",
  },
} satisfies Record<string, PageVoice>;
