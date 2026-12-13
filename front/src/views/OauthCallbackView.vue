<template>
  <main class="page page--centered circuit-background">
    <div class="panel" :class="`panel--${status}`">
      {{ message }}
    </div>
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";

type Status = "loading" | "success" | "error";

export default defineComponent({
  name: "OauthCallbackView",
  data() {
    return {
      status: "loading" as Status,
      message: "Authentification avec Twitch...",
    };
  },
  async mounted(): Promise<void> {
    const savedState = window.sessionStorage.getItem("oauth-state");
    // A state is only valid once
    window.sessionStorage.removeItem("oauth-state");

    const { state, code, error } = this.$route.query;

    if (error) {
      return this.fail("Autorisation refusée sur Twitch.");
    }
    if (savedState === null) {
      return this.fail("OAuth introuvable. Veuillez réessayer.");
    }
    if (state !== savedState) {
      return this.fail("Erreur de sécurité OAuth détectée.");
    }
    if (typeof code !== "string") {
      return this.fail("Aucun code d'autorisation reçu de Twitch.");
    }

    try {
      const response = await fetch(`${APP_URL}/oauth-token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });

      if (!response.ok) {
        return this.fail("Échec de l'authentification Twitch. Veuillez réessayer.");
      }
      this.status = "success";
      this.message = "Authentification Twitch réussie !";
    } catch (requestError) {
      console.error("OAuth callback error:", requestError);
      this.fail("Une erreur s'est produite lors de l'authentification.");
    }
  },
  methods: {
    fail(message: string): void {
      this.status = "error";
      this.message = message;
    },
  },
});
</script>
