<template>
  <main class="dashboard grey-background">
    <div class="dashboard__box">
      <h1>Dashboard</h1>
    </div>
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";

export default defineComponent({
  name: "DashboardView",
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
</style>
