<template>
  <main>
    <RouterLink :to="{ name: 'settings', hash: '#twitch' }" class="placement__plate placement__back">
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
          <SnakeLoader v-if="isSpeaking" />
          <PlayIcon v-else :size="8" />
          Exemple d'interaction
        </button>
        <span v-if="obsConnected !== null" class="placement__obs" :class="{ 'placement__obs--on': obsConnected }" role="status">
          <span class="placement__obs-dot"></span>
          {{ obsConnected ? "Connecté à OBS" : "OBS non connecté" }}
          <span v-if="isExampleSent && isSpeaking" class="placement__obs-sent">· envoyé</span>
        </span>
        <label v-if="canPreview" class="placement__preview">
          <input v-model="isPreviewing" type="checkbox" class="placement__check" @change="sendPreview" />
          Afficher dans OBS
        </label>
      </div>

      <details class="placement__help">
        <summary class="placement__help-summary">
          <span class="placement__help-icon" aria-hidden="true">?</span>
          Aide
          <span class="placement__help-size">
            <span class="placement__dot" :class="{ 'placement__dot--ok': isWidescreen }"></span>
            {{ windowWidth }} × {{ windowHeight }} · {{ ratioLabel }}
          </span>
          <span class="placement__help-chevron" aria-hidden="true"></span>
        </summary>
        <div class="placement__help-body">
          <section class="placement__help-section">
            <h2 class="placement__help-title">Fenêtre</h2>
            <p class="placement__help-window">
              <span class="placement__dot" :class="{ 'placement__dot--ok': isWidescreen }"></span>
              {{ windowWidth }} × {{ windowHeight }}
              <span class="placement__separator">·</span>
              {{ ratioLabel }}
            </p>
            <p>Mets ta fenêtre en <b>16:9</b> pour un placement fidèle. Pour la taille, <b>1920 × 1080</b> c'est parfait.</p>
          </section>
          <section class="placement__help-section">
            <h2 class="placement__help-title">Vérifier dans OBS</h2>
            <p v-if="obsConnected">L'exemple d'interaction s'y joue aussi, en direct.</p>
            <p v-else>Garde OBS ouvert à côté pour voir Askobot bouger en direct. L'exemple s'y joue aussi, pratique pour régler le son.</p>
            <p v-if="canPreview" class="placement__help-preview">
              Askobot est <b>masqué par défaut</b> : coche <b>Afficher dans OBS</b> pour le voir pendant le placement. Ton réglage ne change
              pas.
            </p>
          </section>
        </div>
      </details>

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
import { defineComponent, markRaw } from "vue";
import type { Socket } from "socket.io-client";
import PlayIcon from "@/components/ui/PlayIcon.vue";
import SnakeLoader from "@/components/ui/SnakeLoader.vue";
import manager, { type ChannelOverlay, type OverlaySettings } from "@/services/manager";
import { useDashboardStore } from "@/stores/dashboard";
import { connectToSettings } from "@/utils/socket";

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
    SnakeLoader,
  },
  data() {
    return {
      isReady: false,
      hasLeft: false,
      isSpeaking: false,
      isExampleSent: false,
      socket: null as Socket | null,
      obsConnected: null as boolean | null, // null until the server answers
      overlayHidden: false,
      isPreviewing: false,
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
    canPreview(): boolean {
      return this.obsConnected === true && this.overlayHidden;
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
      this.connect();
      await this.loadPlacement();
    } catch (error) {
      console.error("Erreur lors du chargement de la position :", error);
    }
  },
  beforeUnmount(): void {
    this.hasLeft = true;
    this.socket?.disconnect();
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
    connect(): void {
      // markRaw so vue does not make the socket reactive
      const socket = markRaw(connectToSettings(this.dashboard.channel));
      socket.on("connect", () => {
        if (this.isPreviewing) this.sendPreview();
      });
      socket.on("obs-status", (isConnected: boolean) => {
        this.obsConnected = isConnected;
      });
      socket.on("disconnect", () => {
        this.obsConnected = null;
      });
      this.socket = socket;
    },
    sendPreview(): void {
      this.socket?.emit("preview-overlay", this.isPreviewing);
    },
    async playExample(): Promise<void> {
      this.isExampleSent = false;
      try {
        await Promise.all([manager.simulateVoice(), this.sendExample()]);
      } catch (error) {
        console.error("Impossible de lancer l'exemple :", error);
      }
    },
    async sendExample(): Promise<void> {
      if (!this.obsConnected) return;

      const response = await fetch(`/api/settings/${encodeURIComponent(this.dashboard.channel)}/example`, { method: "POST" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const { sent } = (await response.json()) as { sent: boolean };
      this.isExampleSent = sent;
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
      const { overlay, overlayHidden } = (await response.json()) as OverlaySettings;

      if (this.hasLeft) return;
      this.savedPlacement = overlay;
      this.overlayHidden = overlayHidden;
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
.placement__help {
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

.placement__help {
  bottom: 28px;
  left: 40px;
  width: 330px;
  font-family: var(--font-code);
  font-size: 11.5px;
  line-height: 17px;
}

.placement__help-summary {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  padding: 0 14px 0 3px;
  border-radius: 6px;
  font-family: var(--font-tag);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  list-style: none;
  text-transform: uppercase;
  cursor: pointer;
}

.placement__help-summary::-webkit-details-marker {
  display: none;
}

.placement__help-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 3px;
  background: var(--orange-color);
  color: var(--ink-color);
  font-size: 14px;
  transition: var(--hover-fade);
}

.placement__help-summary:hover .placement__help-icon {
  background: #ffffff;
}

.placement__help-size {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  color: #b9b9b9;
  font-family: var(--font-code);
  font-size: 10.5px;
  font-weight: 400;
  letter-spacing: 0;
  text-transform: none;
}

.placement__help[open] .placement__help-size {
  display: none;
}

.placement__help-chevron {
  width: 8px;
  height: 8px;
  border-top: 2px solid #b9b9b9;
  border-right: 2px solid #b9b9b9;
  transform: rotate(-45deg) translate(-2px, 2px);
  transition: transform 0.15s;
}

.placement__help[open] .placement__help-chevron {
  margin-left: auto;
  transform: rotate(135deg) translate(-2px, 2px);
}

.placement__help-body {
  padding: 4px 14px 12px;
  border-top: 1px solid #3a3a3d;
  color: #cfcfd2;
}

.placement__help-body b {
  color: #ffffff;
}

.placement__help-section {
  padding-top: 10px;
}

.placement__help-section + .placement__help-section {
  margin-top: 10px;
  border-top: 1px solid #3a3a3d;
}

.placement__help-title {
  margin-bottom: 4px;
  color: var(--orange-color);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.placement__help-window {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 4px;
  color: #ffffff;
}

.placement__help-preview {
  margin-top: 6px;
}

.placement__obs {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 10px 0 8px;
  color: #b9b9b9;
  font-family: var(--font-code);
  font-weight: 400;
  letter-spacing: 0;
  text-transform: none;
}

.placement__obs--on {
  color: #ffffff;
}

.placement__obs-dot {
  width: 7px;
  height: 7px;
  background: var(--muted-color);
}

.placement__obs--on .placement__obs-dot {
  background: #3aa76d;
  animation: obs-blink 1.6s steps(2) infinite;
}

.placement__obs-sent {
  color: var(--orange-color);
}

.placement__preview {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 30px;
  padding: 0 10px;
  border-left: 1px solid var(--muted-dark-color);
  font-family: var(--font-code);
  font-weight: 400;
  letter-spacing: 0;
  text-transform: none;
  cursor: pointer;
}

.placement__check {
  display: grid;
  place-content: center;
  width: 16px;
  height: 16px;
  margin: 0;
  border: 1.5px solid #b9b9b9;
  border-radius: 3px;
  background: none;
  appearance: none;
  cursor: pointer;
}

.placement__check::before {
  content: "";
  width: 10px;
  height: 10px;
  background: #ffffff;
  clip-path: polygon(14% 44%, 0 60%, 40% 100%, 100% 18%, 86% 4%, 38% 68%);
  transform: scale(0);
  transition: transform 0.15s;
}

.placement__check:checked {
  border-color: var(--orange-color);
  background: var(--orange-color);
}

.placement__check:checked::before {
  transform: scale(1);
}

.placement__preview:hover .placement__check {
  border-color: var(--orange-color);
}

@keyframes obs-blink {
  50% {
    background: #2a7d50;
  }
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

.placement__dot {
  flex: none;
  width: 7px;
  height: 7px;
  background: var(--orange-color);
}

.placement__dot--ok {
  background: #3aa76d;
}

.placement__separator {
  color: var(--muted-color);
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
.placement__help-summary:focus-visible,
.placement__check:focus-visible,
.placement__step:focus-visible,
.placement__button:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .placement__obs--on .placement__obs-dot {
    animation: none;
  }
}

@media (max-width: 1260px) {
  .placement__help {
    bottom: 72px;
  }
}

@media (max-width: 767px) {
  .placement__help,
  .placement__preview {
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
