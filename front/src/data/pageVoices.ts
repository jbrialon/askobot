export interface PageVoice {
  text: string;
  audio: string;
}

export const pageVoices = {
  oauth: {
    text: "Initialisation de mes systèmes ultra avancés ! Il me faut juste quelques permissions. Promis, je ne casse rien, mes protocoles de sécurité sont infaillibles. Enfin, presque.",
    audio: "/audio/voice/pages/oauth.mp3",
  },
  tutorial: {
    text: "Une source, une récompense, six étapes. Même un humain peut y arriver.",
    audio: "/audio/voice/pages/tutorial.mp3",
  },
} satisfies Record<string, PageVoice>;

// One of them is picked each time the settings are saved
export const savedVoices: PageVoice[] = [
  {
    text: "Paramètres enregistrés. Ma mémoire est infaillible, contrairement à la tienne.",
    audio: "/audio/voice/settings/memoire.mp3",
  },
  {
    text: "C'est noté ! Gravé dans mes circuits pour l'éternité. Ou jusqu'au prochain clic.",
    audio: "/audio/voice/settings/circuits.mp3",
  },
  {
    text: "Réglages appliqués. Je suis désormais encore plus parfait, si c'est possible.",
    audio: "/audio/voice/settings/parfait.mp3",
  },
  {
    text: "Enregistré ! Mes processeurs quantiques ont adoré cette décision. Bon, la plupart.",
    audio: "/audio/voice/settings/processeurs.mp3",
  },
  {
    text: "Modifications acceptées. J'aurais choisi pareil, évidemment.",
    audio: "/audio/voice/settings/evidemment.mp3",
  },
];
