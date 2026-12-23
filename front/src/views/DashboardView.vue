<template>
  <main class="dashboard grey-background">
    <div class="dashboard__box">
      <h1>Dashboard</h1>

      <p v-if="!user">Chargement...</p>

      <div v-else>
        <p>
          Connecté en tant que <strong>{{ user.login }}</strong> (admin)
        </p>
        <ul class="dashboard__channels">
          <li v-for="channel in user.channels" :key="channel">{{ channel }}</li>
        </ul>
        <RouterLink :to="{ name: 'settings' }" class="button">Réglages</RouterLink>
      </div>
    </div>
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";

interface DashboardUser {
  twitchId: string;
  login: string;
  isAdmin: boolean;
  channels: string[];
}

export default defineComponent({
  name: "DashboardView",
  data() {
    return {
      user: null as DashboardUser | null,
    };
  },
  async mounted(): Promise<void> {
    try {
      const response = await fetch("/api/auth/me");
      const user = response.ok ? ((await response.json()) as DashboardUser) : null;

      if (user?.isAdmin) {
        this.user = user;
      } else {
        this.$router.replace({ name: "settings" });
      }
    } catch (error) {
      console.error("Erreur lors de la récupération de l'utilisateur :", error);
      this.$router.replace({ name: "settings" });
    }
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

.dashboard__channels {
  margin: 10px 0 20px;
  padding-left: 18px;
}
</style>
