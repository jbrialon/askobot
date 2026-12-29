<template>
  <nav class="site-footer" aria-label="Liens">
    <RouterLink :to="{ name: 'home' }" class="icon-link">
      <span class="icon-link__icon">
        <svg width="12" height="12" viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true">
          <path
            d="M0 0h7v1H0zM0 1h7v1H0zM0 2h1v1H0zM2 2h1v1H2zM4 2h1v1H4zM6 2h1v1H6zM0 3h7v1H0zM0 4h7v1H0zM1 5h2v1H1zM1 6h1v1H1z"
            fill="currentColor"
          />
        </svg>
      </span>
      Commandes
    </RouterLink>
    <RouterLink :to="{ name: 'settings' }" class="icon-link">
      <span class="icon-link__icon">
        <svg width="12" height="12" viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true">
          <template v-if="dashboard.user">
            <path d="M0 1h7v1H0zM0 5h7v1H0z" fill="currentColor" />
            <path class="site-footer__handle site-footer__handle--top" d="M1 0h2v3H1z" fill="currentColor" />
            <path class="site-footer__handle site-footer__handle--bottom" d="M4 4h2v3H4z" fill="currentColor" />
          </template>
          <path v-else d="M3 0h1v4H3zM1 1h1v1H1zM5 1h1v1H5zM0 2h1v3H0zM6 2h1v3H6zM1 5h1v1H1zM5 5h1v1H5zM2 6h3v1H2z" fill="currentColor" />
        </svg>
      </span>
      {{ dashboard.user ? "Réglages" : "Se Connecter" }}
    </RouterLink>
    <!-- <RouterLink v-if="!isPrivacy" :to="{ name: 'legal-privacy' }" class="icon-link">
      <span class="icon-link__icon">
        <svg width="12" height="12" viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true">
          <path d="M2 0h3v1H2zM1 1h1v2H1zM5 1h1v2H5zM0 3h7v4H0zM3 4h1v2H3z" fill="currentColor" fill-rule="evenodd" />
        </svg>
      </span>
      Confidentialité
    </RouterLink>
    <RouterLink v-if="!isTerms" :to="{ name: 'legal-terms' }" class="icon-link">
      <span class="icon-link__icon">
        <svg width="12" height="12" viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true">
          <path d="M1 0h5v7H1zM2 1h3v1H2zM2 3h3v1H2zM2 5h2v1H2z" fill="currentColor" fill-rule="evenodd" />
        </svg>
      </span>
      Conditions
    </RouterLink> -->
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
    isPrivacy(): boolean {
      return this.$route.name === "legal-privacy";
    },
    isTerms(): boolean {
      return this.$route.name === "legal-terms";
    },
  },
});
</script>

<style scoped>
.site-footer {
  position: fixed;
  bottom: 28px;
  left: 40px;
  z-index: var(--z-ui);
  display: flex;
  align-items: center;
  gap: 24px;
  height: 40px;
  font-family: var(--font-code);
  font-size: 14px;
}

.site-footer__handle {
  transition: transform 0.2s steps(3);
}

.icon-link:is(:hover, :focus-visible) .site-footer__handle--top {
  transform: translateX(3px);
}

.icon-link:is(:hover, :focus-visible) .site-footer__handle--bottom {
  transform: translateX(-3px);
}

@media (prefers-reduced-motion: reduce) {
  .site-footer__handle {
    transition: none;
  }
}

@media (max-width: 767px) {
  .site-footer {
    right: 72px;
    bottom: 16px;
    left: 16px;
    flex-wrap: wrap;
    gap: 8px 16px;
    height: auto;
    min-height: 40px;
    font-size: 13px;
  }
}
</style>
