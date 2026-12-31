<template>
  <div class="patch">
    <section>
      <h2 class="label patch__label">Patch actuel</h2>
      <div class="patch__card">
        <p v-if="loadStatus !== 'ready'" class="patch__text">
          {{ loadStatus === "loading" ? "Chargement..." : "Impossible de charger le patch, recharge la page" }}
        </p>
        <template v-else>
          <p class="patch__version">
            {{ patch?.version ?? "Aucun" }}
            <small>db/patch.json</small>
          </p>
          <p class="patch__line" :class="{ 'patch__line--late': !isUpToDate }">{{ stateLine }}</p>
          <template v-if="patch">
            <p class="patch__text">{{ updatedLine }}</p>
            <div class="patch__links">
              <a :href="patch.urlFr" target="_blank" rel="noopener">Notes FR ↗</a>
              <a :href="patch.urlEn" target="_blank" rel="noopener">Notes EN ↗</a>
            </div>
            <details v-if="patch.content" class="patch__details" open>
              <summary>Résumé utilisé par Askobot</summary>
              <pre class="patch__summary" tabindex="0">{{ patch.content }}</pre>
            </details>
          </template>
        </template>
      </div>
    </section>

    <section>
      <h2 class="label patch__label">Mettre à jour à la main</h2>
      <div class="patch__card">
        <p class="patch__text">Trouver les patchs à la main</p>

        <form class="patch__row" @submit.prevent="searchNotes">
          <input
            v-model.trim="version"
            type="text"
            class="patch__field patch__field--version"
            placeholder="37.2.2"
            pattern="\d+(\.\d+)+"
            title="Une version comme 37.2.2"
            aria-label="Version du patch"
            required
            :disabled="isBusy"
            @input="clearFoundNotes"
          />
          <button type="submit" class="button patch__search" :disabled="isBusy">
            {{ action === "searching" ? "Recherche..." : "Rechercher" }}
          </button>
        </form>

        <div v-if="foundTitle" class="patch__found" role="status">
          <b>Trouvé : {{ foundTitle }}</b>
          <a :href="urlFr" target="_blank" rel="noopener">{{ urlFr }}</a>
          <a :href="urlEn" target="_blank" rel="noopener">{{ urlEn }}</a>
        </div>

        <p v-if="message" class="patch__message" role="alert">{{ message }}</p>

        <div class="patch__row patch__row--generate">
          <button type="button" class="button patch__generate" :disabled="!canGenerate" @click="generateSummary">
            {{ action === "generating" ? "Génération..." : "Générer le résumé" }}
          </button>
          <span class="patch__hint">Mistral, environ 20 s</span>
        </div>

        <details class="patch__details" :open="urlsOpen" @toggle="onUrlsToggle">
          <summary>Saisir les URLs à la main</summary>
          <input
            v-model.trim="urlFr"
            type="url"
            class="patch__field"
            placeholder="URL FR"
            aria-label="URL des notes en français"
            :disabled="isBusy"
            @input="foundTitle = ''"
          />
          <input
            v-model.trim="urlEn"
            type="url"
            class="patch__field"
            placeholder="URL EN"
            aria-label="URL des notes en anglais"
            :disabled="isBusy"
            @input="foundTitle = ''"
          />
          <p class="patch__hint">
            Le résumé est généré à partir de ces deux articles Blizzard. Colle-les ici si la recherche ne trouve rien.
          </p>
        </details>
      </div>
    </section>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";

type LoadStatus = "loading" | "ready" | "error";
type Action = "idle" | "searching" | "generating";

interface Patch {
  urlFr: string;
  urlEn: string;
  version?: string;
  content?: string;
  source?: "auto" | "manual";
  updatedAt: string;
}

interface PatchInfo {
  patch: Patch | null;
  cardsVersion: string | null;
}

interface NotesResponse {
  notes: { title: string; urlFr: string; urlEn: string } | null;
}

const PATCH_API = "/api/settings/admin/patch";
const SOURCE_LABELS = { auto: " · auto", manual: " · à la main" };

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });

export default defineComponent({
  name: "AdminPatch",
  data() {
    return {
      loadStatus: "loading" as LoadStatus,
      action: "idle" as Action,
      patch: null as Patch | null,
      cardsVersion: null as string | null,
      version: "",
      foundTitle: "",
      urlFr: "",
      urlEn: "",
      urlsOpen: false,
      message: "",
    };
  },
  computed: {
    isBusy(): boolean {
      return this.action !== "idle";
    },
    canGenerate(): boolean {
      return !this.isBusy && this.version !== "" && this.urlFr !== "" && this.urlEn !== "";
    },
    isUpToDate(): boolean {
      return Boolean(this.patch?.content) && this.patch?.version === this.cardsVersion;
    },
    stateLine(): string {
      if (!this.patch?.content) {
        return "Askobot n'a pas encore de résumé";
      }
      if (!this.cardsVersion) {
        return "Version actuelle du jeu inconnue";
      }
      return this.isUpToDate ? "Askobot est à jour" : `Askobot n'est pas à jour, le jeu est en ${this.cardsVersion}`;
    },
    updatedLine(): string {
      if (!this.patch) {
        return "";
      }
      const source = this.patch.source ? SOURCE_LABELS[this.patch.source] : "";
      return `Enregistré le ${dateFormat.format(new Date(this.patch.updatedAt))}${source}`;
    },
  },
  async mounted(): Promise<void> {
    try {
      const response = await fetch(PATCH_API);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      this.applyPatchInfo((await response.json()) as PatchInfo);
      this.version = this.cardsVersion ?? "";
      this.loadStatus = "ready";
    } catch (error) {
      console.error("Impossible de charger le patch :", error);
      this.loadStatus = "error";
    }
  },
  methods: {
    applyPatchInfo(patchInfo: PatchInfo): void {
      this.patch = patchInfo.patch;
      this.cardsVersion = patchInfo.cardsVersion;
    },
    onUrlsToggle(event: Event): void {
      this.urlsOpen = (event.target as HTMLDetailsElement).open;
    },
    // URLs typed by hand stay, only the ones found for another version go away
    clearFoundNotes(): void {
      if (!this.foundTitle) return;
      this.foundTitle = "";
      this.urlFr = "";
      this.urlEn = "";
    },
    async searchNotes(): Promise<void> {
      this.action = "searching";
      this.message = "";
      this.clearFoundNotes();
      try {
        const response = await fetch(`${PATCH_API}/notes?version=${encodeURIComponent(this.version)}`);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const { notes } = (await response.json()) as NotesResponse;
        if (notes) {
          this.foundTitle = notes.title;
          this.urlFr = notes.urlFr;
          this.urlEn = notes.urlEn;
        } else {
          this.message = `Pas de notes trouvées pour ${this.version}, colle les URLs à la main`;
          this.urlsOpen = true;
        }
      } catch (error) {
        console.error("Impossible de chercher les notes :", error);
        this.message = "La recherche a échoué, réessaie";
      } finally {
        this.action = "idle";
      }
    },
    async generateSummary(): Promise<void> {
      this.action = "generating";
      this.message = "";
      try {
        const response = await fetch(PATCH_API, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ version: this.version, urlFr: this.urlFr, urlEn: this.urlEn }),
        });
        if (response.status === 400) {
          this.message = "Vérifie la version et les URLs, elles doivent venir de https://hearthstone.blizzard.com";
          return;
        }
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        this.applyPatchInfo((await response.json()) as PatchInfo);
        this.clearFoundNotes();
      } catch (error) {
        console.error("Impossible de générer le résumé :", error);
        this.message = "La génération a échoué, l'ancien résumé est toujours utilisé";
      } finally {
        this.action = "idle";
      }
    },
  },
});
</script>

<style scoped>
.patch {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 26px;
  margin-top: 18px;
}

.patch__label {
  margin-bottom: 6px;
  padding-left: 8px;
}

.patch__card {
  padding: 14px 16px;
  border: 1px solid rgb(0 0 0 / 0.08);
  border-radius: 6px;
  background: #ffffff;
}

.patch__text {
  color: var(--muted-dark-color);
  font-size: 11.5px;
  line-height: 17px;
}

.patch__line + .patch__text {
  margin-top: 4px;
  padding-left: 14px;
}

.patch__version {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 4px 0 6px;
  font-family: var(--font-tag);
  font-size: 30px;
  font-weight: 700;
  line-height: 34px;
}

.patch__version small {
  color: var(--muted-color);
  font-family: var(--font-code);
  font-size: 11px;
  font-weight: 400;
}

.patch__line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  color: var(--muted-dark-color);
  font-size: 11.5px;
  line-height: 17px;
}

.patch__line::before {
  content: "";
  flex: none;
  width: 6px;
  height: 6px;
  background: #3aa76d;
}

.patch__line--late::before {
  background: var(--orange-color);
}

.patch__links {
  display: flex;
  gap: 16px;
  margin-top: 12px;
  font-size: 11.5px;
}

.patch__links a {
  text-decoration: underline;
  text-decoration-color: var(--orange-color);
  text-underline-offset: 3px;
}

.patch__details {
  margin-top: 14px;
  border-top: 1px solid var(--divider-color);
}

.patch__details summary {
  padding: 10px 0 4px;
  font-size: 11.5px;
  font-weight: 700;
  line-height: 17px;
  cursor: pointer;
}

.patch__summary {
  max-height: 200px;
  padding: 10px 12px;
  overflow: auto;
  border-radius: 4px;
  background: var(--ink-color);
  color: #cfcfd2;
  font-family: var(--font-code);
  font-size: 11px;
  line-height: 17px;
  white-space: pre-wrap;
}

.patch__row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.patch__row--generate {
  margin-top: 12px;
}

.patch__field {
  box-sizing: border-box;
  width: 100%;
  height: 32px;
  margin-top: 8px;
  padding: 0 10px;
  border: 1px solid rgb(0 0 0 / 0.12);
  border-radius: 4px;
  background: #ffffff;
  color: inherit;
  font: inherit;
  font-size: 12px;
}

.patch__field:focus-visible {
  border-color: var(--orange-color);
  outline: none;
}

.patch__field--version {
  width: 120px;
  margin-top: 0;
}

.patch__search {
  min-height: 32px;
  padding: 0 12px;
  background: var(--ink-color);
  color: #ffffff;
  font-size: 11px;
}

.patch__search:hover:not(:disabled) {
  background: #3a3a3d;
}

.patch__generate {
  min-height: 38px;
}

.patch__search:disabled,
.patch__generate:disabled {
  opacity: 0.5;
  cursor: default;
}

.patch__found {
  margin-top: 14px;
  padding: 12px 14px;
  border-left: 3px solid #3aa76d;
  border-radius: 4px;
  background: rgb(58 167 109 / 0.08);
  font-size: 11.5px;
  line-height: 17px;
}

.patch__found b {
  display: block;
  margin-bottom: 4px;
}

.patch__found a {
  display: block;
  overflow: hidden;
  text-decoration: underline;
  text-overflow: ellipsis;
  text-underline-offset: 3px;
  white-space: nowrap;
}

.patch__found,
.patch > section {
  min-width: 0;
}

.patch__message {
  margin-top: 12px;
  color: #a8401c;
  font-size: 11.5px;
  line-height: 17px;
}

.patch__hint {
  color: var(--muted-color);
  font-size: 11px;
  line-height: 16px;
}

p.patch__hint {
  margin-top: 10px;
}

@media (max-width: 767px) {
  .patch {
    grid-template-columns: 1fr;
  }
}
</style>
