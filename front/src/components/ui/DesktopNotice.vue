<template>
  <aside class="desktop-notice">
    <p class="title">Ouvre cette page sur ordinateur</p>
    <p>Elle n'est pas prévue pour les mobiles et tablettes.</p>
    <RouterLink :to="{ name: 'home' }" class="desktop-notice__link">Retour à l'accueil</RouterLink>
  </aside>
</template>

<script lang="ts">
import { defineComponent } from "vue";

export default defineComponent({
  name: "DesktopNotice",
});
</script>

<style scoped>
.desktop-notice {
  position: fixed;
  inset: 0;
  z-index: var(--z-disclaimer);
  display: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 24px;
  background: var(--grey-light-color);
  text-align: center;
}

.desktop-notice__link {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.desktop-notice__link:focus-visible {
  outline: 2px solid var(--orange-color);
  outline-offset: 2px;
}

@media (hover: none) and (pointer: coarse) {
  .desktop-notice {
    display: flex;
  }
}
</style>
