<template>
  <main>
    <RouterLink :to="{ name: 'settings' }" class="placement__plate placement__back">
      <span class="placement__back-icon">
        <svg width="14" height="14" viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true">
          <path d="M3 0h1v3h3v1H4v3H3V4H0V3h3z" fill="currentColor" />
        </svg>
      </span>
      Réglages
    </RouterLink>

    <template v-if="isReady">
      <div class="placement__plate placement__example">
        <button type="button" class="placement__button placement__button--example" :disabled="isSpeaking" @click="playExample">
          <PlayIcon :size="8" />
          Exemple d'interaction
        </button>
      </div>

      <p class="placement__tip">
        Pour un placement fidèle, mets ta fenêtre en <b>16:9</b>. Pour la taille, <b>1920 × 1080</b> c'est parfait.
      </p>
      <p class="placement__plate placement__window" aria-label="Fenêtre actuelle">
        <span class="placement__dot" :class="{ 'placement__dot--ok': isWidescreen }"></span>
        {{ windowWidth }} × {{ windowHeight }}
        <span class="placement__separator">·</span>
        {{ ratioLabel }}
      </p>

      <div class="placement__plate placement__controls">
        <span class="placement__label">Taille</span>
        <button type="button" class="placement__step" aria-label="Plus petit" :disabled="scale <= minScale" @click="changeScale(-1)">
          −
        </button>
        <output class="placement__scale">×{{ scale.toFixed(2) }}</output>
        <button type="button" class="placement__step" aria-label="Plus grand" :disabled="scale >= maxScale" @click="changeScale(1)">
          +
        </button>
        <span class="placement__divider"></span>
        <button type="button" class="placement__button" :disabled="!placement" @click="reset">Réinitialiser</button>
        <button
          type="button"
          class="placement__button placement__button--save"
          :disabled="!hasChanges || saveStatus === 'saving'"
          aria-live="polite"
          @click="save"
        >
          {{ saveLabel }}
        </button>
      </div>
    </template>
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import PlayIcon from "@/components/ui/PlayIcon.vue";
import manager, { type ChannelOverlay } from "@/services/manager";
import { useDashboardStore } from "@/stores/dashboard";

type SaveStatus = "idle" | "saving" | "saved" | "error";

const MIN_SCALE = 0.5;
const MAX_SCALE = 2;
const SCALE_STEP = 0.05;

const KNOWN_RATIOS = [
  { label: "16:9", value: 16 / 9 },
  { label: "16:10", value: 16 / 10 },
  { label: "4:3", value: 4 / 3 },
  { label: "21:9", value: 64 / 27 },
];
const RATIO_TOLERANCE = 0.02;

function isSamePlacement(first: ChannelOverlay | null, second: ChannelOverlay | null): boolean {
  if (!first || !second) return first === second;

  return (
    first.position.right === second.position.right &&
    first.position.bottom === second.position.bottom &&
    first.lookAt.right === second.lookAt.right &&
    first.lookAt.bottom === second.lookAt.bottom &&
    (first.scale ?? 1) === (second.scale ?? 1)
  );
}

export default defineComponent({
  name: "SettingsPositionView",
  components: {
    PlayIcon,
  },
  data() {
    return {
      isReady: false,
      hasLeft: false,
      isSpeaking: false,
      placement: null as ChannelOverlay | null,
      savedPlacement: null as ChannelOverlay | null,
      saveStatus: "idle" as SaveStatus,
      savedTimer: undefined as number | undefined,
      windowWidth: window.innerWidth,
      windowHeight: window.innerHeight,
      minScale: MIN_SCALE,
      maxScale: MAX_SCALE,
    };
  },
  computed: {
    dashboard(): ReturnType<typeof useDashboardStore> {
      return useDashboardStore();
    },
    scale(): number {
      return this.placement?.scale ?? 1;
    },
    hasChanges(): boolean {
      return !isSamePlacement(this.placement, this.savedPlacement);
    },
    saveLabel(): string {
      const labels: Record<SaveStatus, string> = {
        idle: "Enregistrer la position",
        saving: "Enregistrement...",
        saved: "Enregistré",
        error: "Échec, réessayer",
      };
      return labels[this.saveStatus];
    },
    isWidescreen(): boolean {
      return this.ratioLabel === "16:9";
    },
    ratioLabel(): string {
      const windowRatio = this.windowWidth / this.windowHeight;
      const knownRatio = KNOWN_RATIOS.find((ratio) => Math.abs(ratio.value - windowRatio) < RATIO_TOLERANCE);
      return knownRatio?.label ?? `${windowRatio.toFixed(2)}:1`;
    },
  },
  created(): void {
    manager.isPlacing = true;
    manager.on("placement-change", this.onPlacementChange);
    manager.on("speaking-change", this.onSpeakingChange);
    window.addEventListener("resize", this.onResize);
  },
  async mounted(): Promise<void> {
    try {
      const user = await this.dashboard.loadUser();
      if (this.hasLeft) return;

      if (!user) {
        this.$router.replace({ name: "settings" });
        return;
      }
      await this.loadPlacement();
    } catch (error) {
      console.error("Erreur lors du chargement de la position :", error);
    }
  },
  beforeUnmount(): void {
    this.hasLeft = true;
    window.clearTimeout(this.savedTimer);
    window.removeEventListener("resize", this.onResize);
    manager.off("placement-change", this.onPlacementChange);
    manager.off("speaking-change", this.onSpeakingChange);
    manager.trigger("example-voice", null);
    manager.isPlacing = false;
    manager.showAnchors(false);
    manager.setPlacement(null);
  },
  methods: {
    onPlacementChange(placement: ChannelOverlay | null): void {
      this.placement = placement;
    },
    onSpeakingChange(isSpeaking: boolean): void {
      this.isSpeaking = isSpeaking;
    },
    async playExample(): Promise<void> {
      try {
        await manager.simulateVoice();
      } catch (error) {
        console.error("Impossible de lancer l'exemple :", error);
      }
    },
    onResize(): void {
      this.windowWidth = window.innerWidth;
      this.windowHeight = window.innerHeight;
    },
    async loadPlacement(): Promise<void> {
      const response = await fetch(`/api/channels/${encodeURIComponent(this.dashboard.channel)}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const { overlay } = (await response.json()) as { overlay: ChannelOverlay | null };

      // The page may be closed before the answer arrives
      if (this.hasLeft) return;
      this.savedPlacement = overlay;
      manager.setPlacement(overlay);
      manager.showAnchors(true);
      this.isReady = true;
    },
    changeScale(direction: 1 | -1): void {
      const scale = Math.round((this.scale + direction * SCALE_STEP) * 100) / 100;
      manager.setScale(Math.min(Math.max(scale, MIN_SCALE), MAX_SCALE));
    },
    reset(): void {
      manager.setPlacement(null);
    },
    async save(): Promise<void> {
      window.clearTimeout(this.savedTimer);
      this.saveStatus = "saving";

      try {
        const response = await fetch(`/api/settings/${encodeURIComponent(this.dashboard.channel)}/placement`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ overlay: this.placement }),
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const { overlay } = (await response.json()) as { overlay: ChannelOverlay | null };
        this.savedPlacement = overlay;
        this.saveStatus = "saved";
        this.savedTimer = window.setTimeout(() => {
          this.saveStatus = "idle";
        }, 2000);
      } catch (error) {
        console.error("Impossible d'enregistrer la position :", error);
        this.saveStatus = "error";
      }
    },
  },
});
</script>

<style scoped>
.placement__plate,
.placement__tip {
  position: fixed;
  z-index: var(--z-ui);
  border-radius: 6px;
  background: rgb(29 29 31 / 0.86);
  color: #ffffff;
}

.placement__plate {
  display: flex;
  align-items: center;
  height: 36px;
  font-size: 11px;
  white-space: nowrap;
}

.placement__tip {
  bottom: 72px;
  left: 40px;
  max-width: 300px;
  padding: 10px 14px;
  font-family: var(--font-code);
  font-size: 11.5px;
  line-height: 17px;
}

.placement__back,
.placement__example {
  top: 24px;
  font-family: var(--font-tag);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.placement__back {
  left: 40px;
  gap: 8px;
  padding: 0 12px 0 3px;
}

.placement__back-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 3px;
  background: var(--orange-color);
  color: var(--ink-color);
  transition: var(--hover-fade);
}

.placement__back:hover .placement__back-icon {
  background: #ffffff;
}

.placement__example {
  left: 50%;
  padding: 0 3px;
  transform: translateX(-50%);
}

.placement__window {
  bottom: 28px;
  left: 40px;
  gap: 8px;
  padding: 0 12px;
  font-family: var(--font-code);
}

.placement__dot {
  width: 8px;
  height: 8px;
  background: var(--orange-color);
}

.placement__dot--ok {
  background: #4cb974;
}

.placement__separator {
  color: #8a8a8e;
}

.placement__controls {
  bottom: 28px;
  left: 50%;
  gap: 6px;
  padding: 0 3px 0 12px;
  font-family: var(--font-tag);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  transform: translateX(-50%);
}

.placement__label {
  color: #b9b9b9;
}

.placement__scale {
  min-width: 44px;
  color: var(--orange-color);
  font-size: 13px;
  text-align: center;
}

.placement__step {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 3px;
  background: #3a3a3d;
  color: #ffffff;
  font-size: 14px;
}

.placement__step:hover:not(:disabled) {
  background: var(--muted-dark-color);
}

.placement__divider {
  width: 1px;
  height: 20px;
  margin: 0 4px;
  background: var(--muted-dark-color);
}

.placement__button {
  height: 30px;
  padding: 0 12px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: #b9b9b9;
  letter-spacing: inherit;
  text-transform: inherit;
}

.placement__button:hover:not(:disabled) {
  color: #ffffff;
}

.placement__button--save {
  min-width: 190px;
  background: var(--orange-color);
  color: var(--ink-color);
}

.placement__button--save:hover:not(:disabled) {
  background: var(--orange-dark-color);
  color: var(--ink-color);
}

.placement__button--example {
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--muted-dark-color);
  color: #ffffff;
}

.placement__button--example:hover:not(:disabled) {
  background: var(--muted-dark-color);
}

.placement__step:disabled,
.placement__button:disabled {
  opacity: 0.5;
  cursor: default;
}

.placement__back:focus-visible,
.placement__step:focus-visible,
.placement__button:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
}

@media (max-width: 767px) {
  .placement__tip,
  .placement__window {
    display: none;
  }

  .placement__back {
    left: 16px;
  }

  .placement__example {
    right: 16px;
    left: auto;
    transform: none;
  }
}
</style>
