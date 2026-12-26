<template>
  <nav class="site-footer" aria-label="Liens">
    <RouterLink v-if="!isSettings" :to="{ name: 'settings' }" class="site-footer__link">
      {{ dashboard.user ? "Réglages" : "Se connecter" }}
    </RouterLink>
    <RouterLink v-if="!isHome" :to="{ name: 'home' }" class="site-footer__link">Commandes</RouterLink>
  </nav>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import { useDashboardStore } from "@/stores/dashboard";

export default defineComponent({
  name: "SiteFooter",
  computed: {
    dashboard(): ReturnType<typeof useDashboardStore> {
      return useDashboardStore();
    },
    isHome(): boolean {
      return this.$route.name === "home";
    },
    isSettings(): boolean {
      return String(this.$route.name).startsWith("settings");
    },
  },
});
</script>

<style scoped>
.site-footer {
  position: fixed;
  bottom: 26px;
  left: 40px;
  z-index: var(--z-ui);
  display: flex;
  gap: 4px;
  font-size: 11px;
}

.site-footer__link {
  display: inline-block;
  padding: 6px 8px;
  border-radius: 3px;
  color: var(--muted-dark-color);
  text-decoration: underline transparent;
  text-underline-offset: 3px;
}

.site-footer__link:hover {
  background: rgb(255 255 255 / 0.6);
  color: var(--ink-color);
  text-decoration-color: currentColor;
}

.site-footer__link:focus-visible {
  outline: 2px solid var(--orange-color);
  outline-offset: 1px;
}

@media (max-width: 767px) {
  .site-footer {
    bottom: 20px;
    left: 8px;
  }
}
</style>
