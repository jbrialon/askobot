<template>
  <span class="loader" aria-hidden="true">
    <span
      v-for="(cell, order) in cells"
      :key="order"
      class="loader__cell"
      :style="{ gridRow: cell.row, gridColumn: cell.column, '--order': order }"
    ></span>
  </span>
</template>

<script lang="ts">
import { defineComponent } from "vue";

const CELLS = [
  { row: 1, column: 1 },
  { row: 1, column: 2 },
  { row: 1, column: 3 },
  { row: 2, column: 3 },
  { row: 3, column: 3 },
  { row: 3, column: 2 },
  { row: 3, column: 1 },
  { row: 2, column: 1 },
];

export default defineComponent({
  name: "SnakeLoader",
  data() {
    return {
      cells: CELLS,
    };
  },
});
</script>

<style scoped>
.loader {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: repeat(3, 4px);
  grid-template-rows: repeat(3, 4px);
  gap: 1.5px;
}

.loader__cell {
  background: var(--orange-color);
  animation: snake 800ms steps(1) infinite;
  /* Each square lights up 100ms after the previous one */
  animation-delay: calc((var(--order) - 8) * 100ms);
}

@keyframes snake {
  0% {
    opacity: 1;
  }
  12.5% {
    opacity: 0.6;
  }
  25% {
    opacity: 0.3;
  }
  37.5%,
  100% {
    opacity: 0.12;
  }
}

@media (prefers-reduced-motion: reduce) {
  .loader__cell {
    animation: none;
  }
}
</style>
