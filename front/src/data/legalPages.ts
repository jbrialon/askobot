interface LegalItem {
  title: string;
  text: string;
}

interface LegalSection {
  title: string;
  items: LegalItem[];
}

export interface LegalPage {
  label: string;
  title: string;
  intro: string;
  bubble: string;
  sections: LegalSection[];
}

export type LegalPageName = "privacy" | "terms";

export const legalUpdatedAt = "27 décembre 2026";

const contact = "askobot@pm.me";

export const legalPages: Record<LegalPageName, LegalPage> = {
  privacy: {
    label: "Confidentialité",
    title: "Ce qu'Askobot retient",
    intro: "Askobot garde ce qu'il lui faut pour marcher sur Twitch et Discord. Voilà quoi, et pourquoi.",
    bubble: "Je retiens beaucoup de choses. Surtout les questions bêtes. Voilà la liste.",
    sections: [
      {
        title: "Ce qu'il garde",
        items: [
          {
            title: "Les messages qui lui sont adressés",
            text: "Les questions posées sur Twitch ou avec la commande /askobot sur Discord, avec la chaîne, la date et sa réponse. Les commandes Twitch sont aussi notées avec le pseudo dans un journal technique, sur un serveur Discord. Pour comprendre ses erreurs et s'améliorer.",
          },
          {
            title: "Les événements de la chaîne",
            text: "Follows, abonnements, bits, raids, points de chaîne, début et fin de live, avec le pseudo des personnes concernées quand il y en a un.",
          },
          {
            title: "Les réglages des chaînes inscrites",
            text: "Identifiant et pseudo Twitch, commandes actives, longueur des réponses, battletag, position de l'overlay, et les identifiants du serveur, du salon et du rôle Discord choisis pour les annonces.",
          },
          {
            title: "Les derniers échanges, en mémoire",
            text: "Les derniers messages échangés avec lui, pseudo compris, pour suivre la conversation. Ils ne sont plus utilisés après une heure sans échange.",
          },
        ],
      },
      {
        title: "Ce qu'il ne garde pas",
        items: [
          {
            title: "Le reste du chat",
            text: "Le chat Twitch peut s'afficher en direct sur l'overlay, mais les messages qui ne lui sont pas adressés ne sont pas enregistrés. Sur Discord, il ne lit que ses commandes.",
          },
          {
            title: "Pas de pub, pas de revente",
            text: "Aucune donnée n'est vendue ni partagée pour du marketing.",
          },
        ],
      },
      {
        title: "Cookie et services utilisés",
        items: [
          {
            title: "Un cookie de session",
            text: "Posé uniquement à la connexion aux réglages, pour 30 jours. Cette connexion Twitch ne demande aucune permission : elle sert juste à savoir qui tu es.",
          },
          {
            title: "Des statistiques de visite",
            text: "Les visites de ce site sont comptées avec Umami, hébergé par Askobot et sans cookie : pages vues, site d'origine, pays, langue, navigateur et type d'appareil. L'overlay ouvert dans OBS n'est pas compté.",
          },
          {
            title: "Mistral",
            text: "Le message envoyé à Askobot, le pseudo et les derniers échanges passent par Mistral pour écrire la réponse et générer sa voix.",
          },
          {
            title: "Twitch et Discord",
            text: "Askobot fonctionne avec leurs services, qui ont chacun leur propre politique de confidentialité.",
          },
        ],
      },
      {
        title: "Durée et suppression",
        items: [
          {
            title: "Conservation",
            text: "Les messages et les réglages sont gardés tant que la chaîne utilise Askobot, ou jusqu'à une demande de suppression.",
          },
          {
            title: "Tes droits",
            text: `Pour consulter, corriger ou supprimer tes données, écris à ${contact}.`,
          },
          {
            title: "Retirer Askobot",
            text: "Un streamer peut le retirer dans Twitch, Paramètres, Connexions, et retirer son serveur Discord depuis les réglages ou en expulsant le bot.",
          },
        ],
      },
    ],
  },
  terms: {
    label: "Conditions d'utilisation",
    title: "Les règles du jeu",
    intro: "En utilisant Askobot sur Twitch, sur Discord ou sur ce site, tu acceptes ces conditions.",
    bubble: "Règle numéro un : j'ai toujours raison. Règle numéro deux : lis quand même la suite.",
    sections: [
      {
        title: "Le service",
        items: [
          {
            title: "Ce que fait Askobot",
            text: "Un bot gratuit qui répond aux questions, cherche des cartes Hearthstone Battlegrounds, annonce les lives et s'affiche en overlay sur un stream.",
          },
          {
            title: "Des réponses générées par une IA",
            text: "Elles peuvent être fausses, incomplètes ou sarcastiques. Elles ne remplacent jamais l'avis d'un professionnel.",
          },
          {
            title: "Disponibilité",
            text: "Askobot est fourni tel quel, sans garantie. Il peut changer, tomber en panne ou s'arrêter à tout moment.",
          },
        ],
      },
      {
        title: "Ce qui est interdit",
        items: [
          {
            title: "Les contenus illégaux ou haineux",
            text: "Pas de harcèlement, de menaces, de haine, ni de tentative de lui en faire écrire.",
          },
          {
            title: "Les abus techniques",
            text: "Pas de spam, de contournement des limites, ni de tentative d'accès aux réglages ou aux données d'une autre chaîne.",
          },
          {
            title: "Le non-respect des plateformes",
            text: "Les conditions de Twitch et de Discord s'appliquent aussi, y compris leur âge minimum.",
          },
        ],
      },
      {
        title: "Responsabilités",
        items: [
          {
            title: "Streamers et administrateurs",
            text: "Celui qui ajoute Askobot doit avoir le droit de gérer la chaîne ou le serveur, et reste responsable de sa modération.",
          },
          {
            title: "Limites",
            text: "Dans les limites permises par la loi, Askobot n'est pas responsable des dommages liés à son utilisation ou à son indisponibilité.",
          },
          {
            title: "Projet indépendant",
            text: "Askobot n'est ni affilié à Twitch, Discord ou Blizzard Entertainment, ni approuvé par eux.",
          },
        ],
      },
      {
        title: "Fin et modifications",
        items: [
          {
            title: "Arrêter",
            text: "Tu peux retirer Askobot quand tu veux. L'accès d'une chaîne ou d'un serveur peut être suspendu en cas d'abus.",
          },
          {
            title: "Changements",
            text: "Ces conditions peuvent évoluer. La date de mise à jour est indiquée en bas de la page.",
          },
          {
            title: "Contact",
            text: `Une question ? Écris à ${contact}.`,
          },
        ],
      },
    ],
  },
};
