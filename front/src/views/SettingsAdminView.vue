<template>
  <main>
    <section class="box admin" aria-label="Admin">
      <Transition name="lift" mode="out-in">
        <div v-if="!user" class="admin__loading" role="status">
          <SnakeLoader />
          Chargement...
        </div>

        <div v-else>
          <header>
            <h2 class="label admin__label">{{ summary }}</h2>
            <h1 class="title admin__title">Dashboard</h1>
          </header>

          <div class="admin__table" role="table" aria-label="Chaînes">
            <div class="admin__head" role="row">
              <span role="columnheader">Chaîne</span>
              <span role="columnheader">Ajouté le</span>
              <span role="columnheader">Battlegrounds</span>
              <span role="columnheader">Discord</span>
              <span role="columnheader">Max</span>
              <span role="columnheader">Battletag</span>
              <span role="columnheader">Statut</span>
              <span role="columnheader"></span>
            </div>

            <div v-for="channel in channels" :key="channel.twitchId" class="admin__row" role="row">
              <span class="admin__name" role="cell">
                <img v-if="channel.avatarUrl" :src="channel.avatarUrl" alt="" width="20" height="20" />
                <span v-else class="admin__avatar"></span>
                {{ channel.login }}
              </span>
              <span role="cell">{{ formatDate(channel.createdAt) }}</span>
              <span role="cell" :class="channel.battlegrounds ? '' : 'admin__off'">{{ channel.battlegrounds ? "Oui" : "Non" }}</span>
              <span role="cell" :class="{ admin__off: !channel.discord }">{{ channel.discord ? "Oui" : "Non" }}</span>
              <span role="cell">{{ channel.maxChar }}</span>
              <span role="cell" :class="{ admin__off: !channel.battletag }">{{ channel.battletag ?? "·" }}</span>
              <span role="cell">
                <span class="admin__status" :class="`admin__status--${channel.status}`">
                  {{ channel.status === "approved" ? "Approuvée" : "En attente" }}
                </span>
              </span>
              <span class="admin__actions" role="cell">
                <RouterLink
                  v-if="channel.status === 'approved'"
                  :to="{ name: 'settings' }"
                  class="admin__action"
                  :aria-label="`Modifier ${channel.login}`"
                  @click="dashboard.selectChannel(channel.login)"
                  >Modifier</RouterLink
                >
                <button
                  type="button"
                  class="admin__action"
                  :aria-label="`${channel.status === 'approved' ? 'Bloquer' : 'Approuver'} ${channel.login}`"
                  :disabled="busyChannelId !== ''"
                  @click="setStatus(channel, channel.status === 'approved' ? 'pending' : 'approved')"
                >
                  {{ channel.status === "approved" ? "Bloquer" : "Approuver" }}
                </button>
                <button
                  type="button"
                  class="admin__action admin__action--danger"
                  :aria-label="`Supprimer ${channel.login}`"
                  :disabled="busyChannelId !== ''"
                  @click="removeChannel(channel)"
                >
                  Supprimer
                </button>
              </span>
            </div>
          </div>

          <p v-if="errorMessage" class="admin__error" role="alert">{{ errorMessage }}</p>

          <footer class="admin__footer">
            <RouterLink :to="{ name: 'settings' }" class="link admin__back" @click="dashboard.clearSelectedChannel()"
              >← Ma chaîne</RouterLink
            >
          </footer>
        </div>
      </Transition>
    </section>
  </main>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import SnakeLoader from "@/components/ui/SnakeLoader.vue";
import { useDashboardStore, type DashboardUser } from "@/stores/dashboard";

type ChannelStatus = "pending" | "approved";

interface AdminChannel {
  twitchId: string;
  login: string;
  avatarUrl: string | null;
  createdAt: string;
  status: ChannelStatus;
  battlegrounds: boolean;
  discord: boolean;
  maxChar: number;
  battletag: string | null;
}

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });

export default defineComponent({
  name: "SettingsAdminView",
  components: {
    SnakeLoader,
  },
  data() {
    return {
      user: null as DashboardUser | null,
      channels: [] as AdminChannel[],
      busyChannelId: "",
      errorMessage: "",
    };
  },
  computed: {
    dashboard(): ReturnType<typeof useDashboardStore> {
      return useDashboardStore();
    },
    summary(): string {
      const pendingCount = this.channels.filter((channel) => channel.status === "pending").length;
      const channelWord = this.channels.length > 1 ? "chaînes" : "chaîne";
      return `Admin // ${this.channels.length} ${channelWord} // ${pendingCount} en attente`;
    },
  },
  async mounted(): Promise<void> {
    try {
      const user = await this.dashboard.loadUser();

      if (!user?.isAdmin) {
        this.$router.replace({ name: "settings" });
        return;
      }

      const channelsResponse = await fetch("/api/settings/admin/channels");
      if (!channelsResponse.ok) {
        throw new Error(`HTTP ${channelsResponse.status}`);
      }
      this.channels = (await channelsResponse.json()) as AdminChannel[];
      this.user = user;
    } catch (error) {
      console.error("Erreur lors du chargement de l'admin :", error);
      this.$router.replace({ name: "settings" });
    }
  },
  methods: {
    formatDate(isoDate: string): string {
      return dateFormat.format(new Date(isoDate));
    },
    async requestAdmin(method: "PUT" | "DELETE", path: string, body?: object): Promise<void> {
      const response = await fetch(`/api/settings/admin/channels/${path}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : null,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
    },
    async runAction(channel: AdminChannel, action: () => Promise<void>): Promise<void> {
      this.busyChannelId = channel.twitchId;
      this.errorMessage = "";
      try {
        await action();
      } catch (error) {
        console.error(`Action impossible sur ${channel.login} :`, error);
        this.errorMessage = `L'action sur ${channel.login} a échoué, réessaie`;
      } finally {
        this.busyChannelId = "";
      }
    },
    async setStatus(channel: AdminChannel, status: ChannelStatus): Promise<void> {
      await this.runAction(channel, async () => {
        await this.requestAdmin("PUT", `${channel.twitchId}/status`, { status });
        channel.status = status;
      });
    },
    async removeChannel(channel: AdminChannel): Promise<void> {
      const confirmed = window.confirm(`Supprimer la chaine de ${channel.login}?`);
      if (!confirmed) return;

      await this.runAction(channel, async () => {
        await this.requestAdmin("DELETE", channel.twitchId);
        this.channels = this.channels.filter((otherChannel) => otherChannel.twitchId !== channel.twitchId);
      });
    },
  },
});
</script>

<style scoped>
.admin {
  width: 1120px;
  max-width: calc(100vw - 80px);
  background: rgb(255 255 255 / 0.9);
}

.admin__loading {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 8px;
  color: var(--muted-dark-color);
}

.admin__label,
.admin__title {
  padding-left: 8px;
}

.admin__label {
  margin: 0 0 6px;
}

.admin__title {
  margin: 4px 0 0;
  letter-spacing: 0.02em;
}

.admin__table {
  margin-top: 18px;
}

.admin__head,
.admin__row {
  display: grid;
  grid-template-columns: 1.6fr 1fr 1.1fr 0.7fr 0.5fr 1.2fr 1fr 210px;
  align-items: center;
  gap: 12px;
  padding: 0 8px;
}

.admin__head {
  height: 30px;
  border-bottom: 1px solid rgb(0 0 0 / 0.1);
  color: var(--muted-color);
  font-size: 10.5px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.admin__row {
  height: 44px;
  border-bottom: 1px solid var(--divider-color);
  color: var(--ink-color);
  font-size: 12px;
}

.admin__row:hover {
  background: rgb(232 100 60 / 0.08);
}

.admin__name {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  font-weight: 700;
}

.admin__name img,
.admin__avatar {
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 3px;
}

.admin__avatar {
  background: var(--grey-light-color);
}

.admin__off {
  color: #a2a2a6;
}

.admin__status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
}

.admin__status::before {
  content: "";
  width: 6px;
  height: 6px;
}

.admin__status--approved::before {
  background: #3aa76d;
}

.admin__status--pending {
  color: #a8401c;
}

.admin__status--pending::before {
  background: var(--orange-color);
}

.admin__actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.admin__action {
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

.admin__action:hover {
  color: var(--orange-dark-color);
}

.admin__action:focus-visible {
  outline: 2px solid var(--label-color);
  outline-offset: 2px;
}

.admin__action:disabled {
  opacity: 0.5;
  cursor: default;
}

.admin__action--danger,
.admin__error {
  color: #a8401c;
}

.admin__error {
  margin: 12px 0 0;
  padding: 0 8px;
  font-size: 12px;
}

.admin__footer {
  margin-top: 16px;
  padding: 0 8px;
}

.admin__back {
  min-height: 28px;
  padding: 0;
  font-size: 11px;
}

@media (max-width: 767px) {
  .admin {
    width: auto;
    max-width: none;
  }

  .admin__table {
    overflow-x: auto;
  }

  .admin__head,
  .admin__row {
    min-width: 980px;
  }
}
</style>
