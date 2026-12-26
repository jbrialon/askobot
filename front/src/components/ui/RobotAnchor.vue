<template>
  <div
    class="robot-anchor"
    :class="`robot-anchor--${modifier}`"
    aria-hidden="true"
    @pointerdown.prevent="startDrag"
    @pointermove="drag"
  ></div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue";
import manager, { type AnchorName } from "@/services/manager";

export default defineComponent({
  name: "RobotAnchor",
  props: {
    name: {
      type: String as PropType<AnchorName>,
      required: true,
    },
  },
  computed: {
    modifier(): string {
      return this.name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
    },
  },
  mounted(): void {
    manager.setAnchor(this.name, this.$el as HTMLElement);
  },
  beforeUnmount(): void {
    manager.setAnchor(this.name, null);
  },
  methods: {
    startDrag(event: PointerEvent): void {
      (this.$el as HTMLElement).setPointerCapture(event.pointerId);
    },
    drag(event: PointerEvent): void {
      if (!(this.$el as HTMLElement).hasPointerCapture(event.pointerId)) return;
      manager.moveAnchor(this.name, event.clientX, event.clientY);
    },
  },
});
</script>

<style scoped>
.robot-anchor {
  position: fixed;
  width: 0;
  height: 0;
  pointer-events: none;
}

.robot-anchor--position {
  --anchor-color: var(--orange-color);
  --anchor-text: var(--ink-color);

  right: 13vw;
  bottom: 36.5vh;
}

.robot-anchor--look-at {
  --anchor-color: var(--label-color);
  --anchor-text: #ffffff;

  right: 75.5vw;
  bottom: 29vh;
}

.robot-anchor.is-visible {
  z-index: 1000;
  transform: translate(50%, 50%);
  cursor: grab;
  pointer-events: auto;
  touch-action: none;
}

.robot-anchor.is-visible:active {
  cursor: grabbing;
}

.robot-anchor--position.is-visible {
  width: 30px;
  height: 30px;
  border-radius: 6px;
  background:
    linear-gradient(var(--anchor-color), var(--anchor-color)) center / 8px 8px no-repeat,
    linear-gradient(#ffffff, #ffffff) center / 12px 12px no-repeat,
    rgb(29 29 31 / 0.8);
}

.robot-anchor--position.is-visible::before {
  content: "";
  position: absolute;
  inset: 0;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 30 30' fill='%23ffffff'%3E%3Cpath d='M15 3l4 4h-8zM15 27l4-4h-8zM3 15l4-4v8zM27 15l-4-4v8z'/%3E%3C/svg%3E")
    center / contain no-repeat;
  animation: anchor-breathe 1.4s ease-in-out infinite;
  transition: transform 150ms ease-out;
}

.robot-anchor--position.is-visible:hover::before {
  animation: none;
  transform: scale(1.3);
}

.robot-anchor--position.is-visible:active::before {
  transform: scale(0.8);
}

.robot-anchor--look-at.is-visible {
  --bracket: linear-gradient(var(--anchor-color), var(--anchor-color));

  width: 26px;
  height: 26px;
  background:
    var(--bracket) top left / 8px 2px,
    var(--bracket) top left / 2px 8px,
    var(--bracket) top right / 8px 2px,
    var(--bracket) top right / 2px 8px,
    var(--bracket) bottom left / 8px 2px,
    var(--bracket) bottom left / 2px 8px,
    var(--bracket) bottom right / 8px 2px,
    var(--bracket) bottom right / 2px 8px;
  background-repeat: no-repeat;
  animation: anchor-focus-breathe 1.4s ease-in-out infinite;
}

.robot-anchor--look-at.is-visible:hover {
  width: 34px;
  height: 34px;
  animation: none;
}

.robot-anchor--look-at.is-visible:active {
  animation: anchor-focus-lock 0.6s steps(2) infinite;
}

.robot-anchor--look-at.is-visible::before {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: 4px;
  height: 4px;
  background: var(--anchor-color);
  transform: translate(-50%, -50%);
}

.robot-anchor--look-at.is-visible::after {
  content: "Look at";
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  padding: 0 6px;
  border-radius: 2px;
  background: var(--anchor-color);
  color: var(--anchor-text);
  font-family: var(--font-tag);
  font-size: 11px;
  font-weight: 700;
  line-height: 18px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
  transform: translateX(-50%);
}

@keyframes anchor-breathe {
  50% {
    transform: scale(1.15);
  }
}

@keyframes anchor-focus-breathe {
  50% {
    width: 30px;
    height: 30px;
  }
}

@keyframes anchor-focus-lock {
  50% {
    width: 22px;
    height: 22px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .robot-anchor.is-visible,
  .robot-anchor.is-visible::before {
    animation: none;
  }
}
</style>
