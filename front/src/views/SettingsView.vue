<template>
  <main>
    <section class="box settings" aria-label="Réglages">
      <Transition name="lift" mode="out-in">
        <div v-if="status === 'loading'" class="settings__loading" role="status">
          <SnakeLoader />
          Chargement...
        </div>

        <div v-else-if="status === 'logged-out'">
          <p class="label">Tableau de bord</p>
          <h1 class="title settings__title">Réglages d'Askobot</h1>
          <p v-if="errorMessage" class="settings__error">{{ errorMessage }}</p>
          <div class="settings__actions">
            <a href="/api/auth/login" class="button">Se connecter avec Twitch</a>
            <RouterLink v-if="error === 'not-registered'" :to="{ name: 'oauth' }" class="link">Ajouter Askobot à ma chaîne</RouterLink>
          </div>
        </div>

        <form v-else-if="user" @submit.prevent="save">
          <header class="settings__header">
            <p class="label">Tableau de bord // {{ channel }}</p>
            <h1 class="title settings__title">Réglages d'Askobot</h1>
            <RouterLink v-if="user.isAdmin" :to="{ name: 'settings-admin' }" class="settings__admin">
              <span class="settings__admin-square"></span>
              Admin
            </RouterLink>
          </header>

          <section class="settings__section">
            <h2 class="label settings__label">Commandes</h2>
            <div class="settings__rows">
              <label class="settings__row settings__row--clickable">
                <div class="settings__text">
                  <b>Battlegrounds</b>
                  <small>!card, !hero, !buddy, !bgrank, !patch…</small>
                </div>
                <input v-model="form.battlegrounds" type="checkbox" class="settings__check" />
              </label>
            </div>
          </section>

          <section class="settings__section">
            <h2 class="label settings__label">Réponses</h2>
            <div class="settings__rows">
              <label class="settings__row">
                <div class="settings__text">
                  <b>Taille max des réponses</b>
                  <small>En caractères, Twitch coupe au-delà de 500</small>
                </div>
                <input v-model.number="form.maxChar" type="number" min="50" max="500" class="settings__field settings__field--number" />
              </label>
              <label class="settings__row">
                <div class="settings__text">
                  <b>Battletag</b>
                  <small>Utilisé par !bgrank sans argument</small>
                </div>
                <input v-model.trim="form.battletag" type="text" placeholder="Pseudo" class="settings__field settings__field--battletag" />
              </label>
            </div>
          </section>

          <section class="settings__section">
            <h2 class="label settings__label settings__label--split">
              Overlay OBS
              <RouterLink :to="{ name: 'settings-tutorial' }" class="settings__tutorial">Comment l'ajouter dans OBS ↗</RouterLink>
            </h2>
            <div class="settings__rows">
              <div class="settings__row">
                <div class="settings__text">
                  <b>Source navigateur</b>
                  <small>{{ overlayUrl }}</small>
                </div>
                <button type="button" class="settings__mini" @click="copyOverlayUrl">{{ copied ? "Copié" : "Copier" }}</button>
              </div>
              <label class="settings__row settings__row--clickable">
                <div class="settings__text">
                  <b>Masqué par défaut</b>
                  <small>Il n'apparaît que quand un viewer utilise la récompense de points de chaîne, parle, puis repart</small>
                </div>
                <input v-model="form.overlayHidden" type="checkbox" class="settings__check" />
              </label>
              <div class="settings__row settings__row--desktop">
                <div class="settings__text">
                  <b>Position et taille</b>
                  <small>Choisir la position d'Askobot sur l'Overlay</small>
                </div>
                <RouterLink :to="{ name: 'settings-position' }" class="button settings__wide settings__wide--ink"
                  >Placer Askobot</RouterLink
                >
              </div>
            </div>
          </section>

          <footer class="settings__footer">
            <button type="button" class="settings__logout" @click="logout">Se déconnecter</button>
            <button type="submit" class="button settings__wide" :disabled="!hasChanges || saveStatus === 'saving'">{{ saveLabel }}</button>
          </footer>
        </form>
      </Transition>
    </section>

    <aside class="talk">
      <Transition name="lift" mode="out-in">
        <ChatBubble v-if="savedLine" :key="savedLine" class="settings__bubble" name="Askobot" bot>{{ savedLine }}</ChatBubble>
      </Transition>
    </aside>
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import ChatBubble from "@/components/ui/ChatBubble.vue";
import SnakeLoader from "@/components/ui/SnakeLoader.vue";
import { useDashboardStore, type DashboardUser } from "@/stores/dashboard";

type Status = "loading" | "logged-out" | "logged-in";
type SaveStatus = "idle" | "saving" | "saved" | "error";

interface SettingsForm {
  battlegrounds: boolean;
  maxChar: number;
  battletag: string;
  overlayHidden: boolean;
}

interface ChannelSettings {
  maxChar: number;
  battletag: string | null;
  disabledCategories: string[];
  overlayHidden: boolean;
}

const ERROR_MESSAGES: Record<string, string> = {
  denied: "Connexion annulée sur Twitch.",
  failed: "La connexion a échoué, réessaie.",
  "not-registered": "Ta chaîne n'utilise pas encore Askobot.",
};

const SAVED_LINES = [
  "Paramètres enregistrés. Ma mémoire est infaillible, contrairement à la tienne.",
  "C'est noté ! Gravé dans mes circuits pour l'éternité. Ou jusqu'au prochain clic.",
  "Réglages appliqués. Je suis désormais encore plus parfait, si c'est possible.",
  "Enregistré ! Mes processeurs quantiques ont adoré cette décision. Bon, la plupart.",
  "Modifications acceptées. J'aurais choisi pareil, évidemment.",
];

const BUBBLE_DURATION = 4000;

export default defineComponent({
  name: "SettingsView",
  components: {
    ChatBubble,
    SnakeLoader,
  },
  data() {
    return {
      status: "loading" as Status,
      form: {
        battlegrounds: true,
        maxChar: 300,
        battletag: "",
        overlayHidden: false,
      } as SettingsForm,
      savedForm: null as SettingsForm | null,
      otherDisabledCategories: [] as string[],
      saveStatus: "idle" as SaveStatus,
      copied: false,
      savedLine: "",
      bubbleTimer: undefined as number | undefined,
    };
  },
  computed: {
    dashboard(): ReturnType<typeof useDashboardStore> {
      return useDashboardStore();
    },
    user(): DashboardUser | null {
      return this.dashboard.user;
    },
    channel(): string {
      return this.dashboard.channel;
    },
    error(): string {
      const error = this.$route.query["error"];
      return typeof error === "string" ? error : "";
    },
    errorMessage(): string {
      return ERROR_MESSAGES[this.error] ?? "";
    },
    saveLabel(): string {
      const labels: Record<SaveStatus, string> = {
        idle: "Enregistrer",
        saving: "Enregistrement...",
        saved: "Enregistré",
        error: "Échec, réessayer",
      };
      return labels[this.saveStatus];
    },
    hasChanges(): boolean {
      if (!this.savedForm) {
        return false;
      }
      return (
        this.form.battlegrounds !== this.savedForm.battlegrounds ||
        this.form.maxChar !== this.savedForm.maxChar ||
        this.form.battletag !== this.savedForm.battletag ||
        this.form.overlayHidden !== this.savedForm.overlayHidden
      );
    },
    overlayUrl(): string {
      return `${window.location.protocol}//${window.location.host}/${this.channel}`;
    },
  },
  async mounted(): Promise<void> {
    try {
      const user = await this.dashboard.loadUser();

      if (user) {
        await this.loadSettings();
        this.status = "logged-in";
      } else {
        this.status = "logged-out";
      }
    } catch (error) {
      console.error("Erreur lors de la récupération de l'utilisateur :", error);
      this.status = "logged-out";
    }
  },
  unmounted(): void {
    window.clearTimeout(this.bubbleTimer);
  },
  methods: {
    showSavedLine(): void {
      this.savedLine = this.pickSavedLine();
      window.clearTimeout(this.bubbleTimer);
      this.bubbleTimer = window.setTimeout(() => {
        this.savedLine = "";
      }, BUBBLE_DURATION);
    },
    pickSavedLine(): string {
      const otherLines = SAVED_LINES.filter((line) => line !== this.savedLine);
      const randomIndex = Math.floor(Math.random() * otherLines.length);
      return otherLines[randomIndex] ?? "";
    },
    async copyOverlayUrl(): Promise<void> {
      try {
        await navigator.clipboard.writeText(`${window.location.origin}/${this.channel}`);
        this.copied = true;
        window.setTimeout(() => {
          this.copied = false;
        }, 1500);
      } catch (error) {
        console.error("Impossible de copier l'URL :", error);
      }
    },
    async loadSettings(): Promise<void> {
      const response = await fetch(`/api/settings/${encodeURIComponent(this.channel)}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      this.applySettings((await response.json()) as ChannelSettings);
    },
    applySettings(settings: ChannelSettings): void {
      this.otherDisabledCategories = settings.disabledCategories.filter((category) => category !== "battlegrounds");
      const form: SettingsForm = {
        battlegrounds: !settings.disabledCategories.includes("battlegrounds"),
        maxChar: settings.maxChar,
        battletag: settings.battletag ?? "",
        overlayHidden: settings.overlayHidden,
      };
      this.form = form;
      this.savedForm = {
        battlegrounds: form.battlegrounds,
        maxChar: form.maxChar,
        battletag: form.battletag,
        overlayHidden: form.overlayHidden,
      };
    },
    async save(): Promise<void> {
      if (!this.hasChanges) {
        return;
      }
      const settings: ChannelSettings = {
        maxChar: this.form.maxChar,
        battletag: this.form.battletag || null,
        disabledCategories: this.form.battlegrounds ? this.otherDisabledCategories : this.otherDisabledCategories.concat("battlegrounds"),
        overlayHidden: this.form.overlayHidden,
      };
      this.saveStatus = "saving";

      try {
        const response = await fetch(`/api/settings/${encodeURIComponent(this.channel)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(settings),
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        this.applySettings((await response.json()) as ChannelSettings);
        this.saveStatus = "saved";
        this.showSavedLine();
        window.setTimeout(() => {
          this.saveStatus = "idle";
        }, 2000);
      } catch (error) {
        console.error("Impossible d'enregistrer les réglages :", error);
        this.saveStatus = "error";
      }
    },
    async logout(): Promise<void> {
      await this.dashboard.logout();
      this.status = "logged-out";
    },
  },
});
</script>

<style scoped>
.settings {
  background: rgb(255 255 255 / 0.88);
}

.settings__bubble {
  width: 80%;
  margin-left: auto;
}

.settings__loading {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 8px;
  color: var(--muted-dark-color);
}

.settings__header {
  position: relative;
}

.settings .label,
.settings__title {
  padding-left: 8px;
}

.settings__title {
  margin-top: 4px;
  letter-spacing: 0.02em;
}

.settings__error {
  margin: 14px 0 0;
  padding: 10px 12px;
  border-left: 3px solid var(--orange-color);
  background: rgb(232 100 60 / 0.1);
  line-height: 19px;
}

.settings__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 18px;
}

.settings__admin {
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  height: 26px;
  padding: 0 10px;
  border-radius: 4px;
  background: var(--ink-color);
  color: #ffffff;
  font-family: var(--font-tag);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-decoration: none;
  text-transform: uppercase;
}

.settings__admin-square {
  width: 6px;
  height: 6px;
  background: var(--orange-color);
  transition: var(--hover-fade);
}

.settings__admin:hover {
  background: var(--orange-color);
  color: var(--ink-color);
}

.settings__admin:hover .settings__admin-square {
  background: var(--ink-color);
}

.settings__section {
  margin-top: 18px;
}

.settings__label {
  margin-bottom: 6px;
}

.settings__label--split {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}

.settings__tutorial {
  color: var(--ink-color);
  font-size: 11px;
  font-weight: 400;
  letter-spacing: 0;
  text-transform: none;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.settings__rows {
  border-top: 1px solid var(--divider-color);
}

.settings__row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 9px 8px;
  border-bottom: 1px solid var(--divider-color);
  line-height: 18px;
}

.settings__row--clickable {
  cursor: pointer;
}

.settings__text {
  flex: 1;
  min-width: 0;
}

.settings__text small {
  display: block;
  color: var(--muted-color);
  font-size: 10.5px;
}

.settings__check {
  appearance: none;
  display: grid;
  flex: none;
  place-content: center;
  width: 18px;
  height: 18px;
  margin: 0;
  border: 1.5px solid var(--ink-color);
  border-radius: 3px;
  background: #ffffff;
  cursor: pointer;
  transition:
    background 0.15s,
    border-color 0.15s;
}

.settings__check::before {
  content: "";
  width: 10px;
  height: 10px;
  background: #ffffff;
  clip-path: polygon(14% 44%, 0 60%, 40% 100%, 100% 18%, 86% 4%, 38% 68%);
  transform: scale(0);
  transition: transform 0.15s;
}

.settings__check:checked {
  border-color: var(--orange-color);
  background: var(--orange-color);
}

.settings__check:checked::before {
  transform: scale(1);
}

.settings__check:hover,
.settings__row:hover .settings__check:not(:checked) {
  border-color: var(--orange-color);
}

.settings__check:focus-visible {
  outline: 2px solid var(--label-color);
  outline-offset: 2px;
}

.settings__field {
  flex: none;
  height: 30px;
  padding: 0 10px;
  border: 1px solid rgb(0 0 0 / 0.12);
  border-radius: 4px;
  background: #ffffff;
  color: inherit;
  font: inherit;
  font-size: 12px;
}

.settings__field:focus-visible {
  border-color: var(--orange-color);
  outline: none;
}

.settings__field--number {
  width: 60px;
  text-align: center;
  appearance: textfield;
}

.settings__field--number::-webkit-inner-spin-button,
.settings__field--number::-webkit-outer-spin-button {
  appearance: none;
}

.settings__field--battletag {
  width: 170px;
}

.settings__mini {
  height: 24px;
  padding: 0 10px;
  border: 1px solid rgb(0 0 0 / 0.14);
  border-radius: 4px;
  background: #ffffff;
  color: inherit;
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.settings__mini:hover {
  border-color: var(--orange-color);
}

.settings__wide {
  justify-content: center;
  width: 226px;
  min-height: 38px;
  cursor: pointer;
}

.settings__wide:disabled {
  opacity: 0.6;
  cursor: default;
}

.settings__wide--ink {
  background: var(--ink-color);
  color: #ffffff;
}

.settings__wide--ink:hover {
  background: #3a3a3d;
}

.settings__footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16px;
  padding: 0 8px;
}

.settings__logout {
  padding: 0;
  border: 0;
  background: none;
  color: var(--ink-color);
  font: inherit;
  font-size: 11px;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.settings__logout:hover {
  color: var(--orange-dark-color);
}

@media (max-width: 767px) {
  .settings__row {
    flex-wrap: wrap;
  }

  .settings__row--desktop {
    display: none;
  }

  .settings__wide {
    width: 100%;
  }

  .settings__footer {
    flex-direction: column-reverse;
    gap: 12px;
  }
}
</style>
