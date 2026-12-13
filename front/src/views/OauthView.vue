<template>
  <main class="page page--centered circuit-background">
    <div class="panel">
      <h3>Permissions demandées</h3>
      <ul class="oauth__list">
        <li v-for="scope in scopes" :key="scope.name" class="oauth__item"><strong>{{ scope.name }}</strong> - {{ scope.description }}</li>
      </ul>
      <p>
        Ces autorisations permettent à Askobot de s'intégrer aux fonctionnalités interactives de Twitch - suivre les abonnés, les
        abonnements, les points de chaîne, les bits/cheers, les hype trains et les raids.
      </p>
      <button class="oauth__button" @click="connectToTwitch">Connecter Askobot à mon compte Twitch</button>
    </div>
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import { createNonce } from "@/utils/oauth";

const TWITCH_SCOPES = [
  {
    name: "moderator:read:followers",
    description: "Lire les informations des abonnés (nécessite les privilèges de modérateur)",
  },
  {
    name: "channel:read:subscriptions",
    description: "Lire les données d'abonnement (qui s'est abonné, niveaux d'abonnement)",
  },
  {
    name: "channel:read:redemptions",
    description: "Lire les récompenses de points de chaîne",
  },
  {
    name: "channel:manage:redemptions",
    description: "Gérer les récompenses de points de chaîne (approuver/rejeter les demandes d'échange)",
  },
  {
    name: "bits:read",
    description: "Lire les informations de bits/cheers",
  },
  {
    name: "channel:read:hype_train",
    description: "Lire les événements hype train",
  },
];

export default defineComponent({
  name: "OauthView",
  data() {
    return {
      scopes: TWITCH_SCOPES,
    };
  },
  methods: {
    connectToTwitch() {
      const state = createNonce();
      window.sessionStorage.setItem("oauth-state", state);

      const params = new URLSearchParams({
        redirect_uri: `${APP_URL}/oauth-callback`,
        client_id: APP_CLIENT_ID,
        response_type: "code",
        scope: this.scopes.map((scope) => scope.name).join(" "),
        state,
      });
      window.location.href = `https://id.twitch.tv/oauth2/authorize?${params}`;
    },
  },
});
</script>

<style scoped>
.oauth__list {
  list-style: none;
  margin: 2rem 0;
}

.oauth__item {
  margin-bottom: 1rem;
}

.oauth__button {
  min-height: 52px;
  margin-top: 2rem;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  background: rgb(255 255 255 / 0.1);
  color: var(--text-color);
  font-size: 1.2rem;
  font-weight: 500;
  transition: background 300ms linear;
}

.oauth__button:hover {
  background: rgb(255 255 255 / 0.05);
}
</style>
