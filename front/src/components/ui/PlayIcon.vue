<template>
  <svg :width="size" :height="size" viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true">
    <path d="M1 0h1v1h1v1h1v1h1v1H4v1H3v1H2v1H1z" fill="currentColor" />
  </svg>
</template>

<script lang="ts">
import { defineComponent } from "vue";

export default defineComponent({
  name: "PlayIcon",
  props: {
    size: {
      type: Number,
      required: true,
    },
  },
});
</script>

<style scoped>
path {
  transform: translateX(1px);
}
</style>
