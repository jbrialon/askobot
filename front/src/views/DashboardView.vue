<template>
  <main class="dashboard grey-background">
    <div class="dashboard__box">
      <h1>Dashboard</h1>

      <p v-if="status === 'loading'">Chargement...</p>

      <div v-else-if="status === 'logged-out'">
        <p v-if="errorMessage" class="dashboard__error">{{ errorMessage }}</p>
        <a href="/api/auth/login" class="button">Se connecter avec Twitch</a>
        <RouterLink v-if="error === 'not-registered'" :to="{ name: 'oauth' }" class="button">Ajouter Askobot à ma chaîne</RouterLink>
      </div>

      <div v-else-if="user">
        <p>
          Connecté en tant que <strong>{{ user.login }}</strong>
          <span v-if="user.isAdmin">(admin)</span>
        </p>
        <ul class="dashboard__channels">
          <li v-for="channel in user.channels" :key="channel">{{ channel }}</li>
        </ul>
        <button type="button" class="button" @click="logout">Se déconnecter</button>
      </div>
    </div>
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";

type Status = "loading" | "logged-out" | "logged-in";

interface DashboardUser {
  twitchId: string;
  login: string;
  isAdmin: boolean;
  channels: string[];
}

const ERROR_MESSAGES: Record<string, string> = {
  denied: "Connexion annulée sur Twitch.",
  failed: "La connexion a échoué, réessaie.",
  "not-registered": "Ta chaîne n'utilise pas encore Askobot.",
};

export default defineComponent({
  name: "DashboardView",
  data() {
    return {
      status: "loading" as Status,
      user: null as DashboardUser | null,
    };
  },
  computed: {
    error(): string {
      const error = this.$route.query["error"];
      return typeof error === "string" ? error : "";
    },
    errorMessage(): string {
      return ERROR_MESSAGES[this.error] ?? "";
    },
  },
  async mounted(): Promise<void> {
    try {
      const response = await fetch("/api/auth/me");

      if (response.ok) {
        this.user = (await response.json()) as DashboardUser;
        this.status = "logged-in";
      } else if (response.status === 401) {
        this.user = null;
        this.status = "logged-out";
      } else {
        this.user = null;
        this.status = "logged-out";
      }
    } catch (error) {
      console.error("Erreur lors de la récupération de l'utilisateur :", error);

      this.user = null;
      this.status = "logged-out";
    }
  },
  methods: {
    async logout(): Promise<void> {
      await fetch("/api/auth/logout", { method: "POST" });
      this.user = null;
      this.status = "logged-out";
    },
  },
});
</script>

<style scoped>
.dashboard__box {
  position: fixed;
  top: 40px;
  left: 40px;
  z-index: var(--z-ui);
  width: calc(100% - 80px);
  overflow-y: auto;
  padding: 22px 26px;
  border: 1px solid #ffffff;
  border-radius: 10px;
  background: rgb(255 255 255 / 0.82);
  backdrop-filter: blur(12px);
}

.dashboard__box h1 {
  margin: 0 0 18px;
  padding: 0 8px 14px;
  border-bottom: 1px solid var(--divider-color);
  line-height: 19px;
}

.dashboard__error {
  margin-bottom: 20px;
  padding: 10px 12px;
  border-left: 3px solid var(--orange-color);
  background: rgb(232 100 60 / 0.1);
  line-height: 19px;
}

.dashboard__channels {
  margin: 10px 0 20px;
  padding-left: 18px;
}
</style>
