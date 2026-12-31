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

          <TabBar class="admin__tabs" :tabs="tabs" :active="activeTab" label="Admin" @select="selectTab" />

          <div v-show="activeTab === 'channels'" id="panel-channels" role="tabpanel" aria-labelledby="tab-channels">
            <div class="admin__table" role="table" aria-label="Chaînes">
              <div class="admin__head" role="row">
                <span role="columnheader">Chaîne</span>
                <span role="columnheader">Ajouté le</span>
                <span role="columnheader">Battlegrounds</span>
                <span role="columnheader">Discord</span>
                <span role="columnheader">Max</span>
                <span role="columnheader">Battletag</span>
                <span role="columnheader">Statut</span>
                <span role="columnheader" class="admin__head-actions">Actions</span>
              </div>

              <div
                v-for="channel in channels"
                :key="channel.twitchId"
                class="admin__row"
                :class="{ 'admin__row--confirm': confirmingChannelId === channel.twitchId }"
                role="row"
              >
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
                <span v-if="confirmingChannelId !== channel.twitchId" role="cell">
                  <span class="admin__status" :class="`admin__status--${channel.status}`">
                    {{ channel.status === "approved" ? "Approuvée" : "En attente" }}
                  </span>
                </span>
                <span class="admin__actions" role="cell">
                  <span v-if="confirmingChannelId === channel.twitchId" class="admin__confirm" @keydown.esc="cancelRemoval">
                    <span class="admin__question">Supprimer ?</span>
                    <button
                      type="button"
                      class="admin__yes"
                      :aria-label="`Oui, supprimer ${channel.login}`"
                      :disabled="busyChannelId !== ''"
                      @click="removeChannel(channel)"
                    >
                      Oui
                    </button>
                    <button ref="cancelButton" type="button" class="admin__cancel" :disabled="busyChannelId !== ''" @click="cancelRemoval">
                      Annuler
                    </button>
                  </span>
                  <span v-else class="admin__tools">
                    <RouterLink
                      v-if="channel.status === 'approved'"
                      :to="{ name: 'settings' }"
                      class="admin__tool"
                      data-tooltip="Modifier"
                      :aria-label="`Modifier ${channel.login}`"
                      @click="dashboard.selectChannel(channel.login)"
                    >
                      <svg width="12" height="12" viewBox="0 0 6 6" shape-rendering="crispEdges" aria-hidden="true">
                        <path d="M4 0h1v1h1v1H5v1H4v1H3v1H2v1H0V4h1V3h1V2h1V1h1z" fill="currentColor" />
                      </svg>
                    </RouterLink>
                    <button
                      v-if="channel.status === 'approved'"
                      type="button"
                      class="admin__tool"
                      data-tooltip="Bloquer"
                      :aria-label="`Bloquer ${channel.login}`"
                      :disabled="busyChannelId !== ''"
                      @click="setStatus(channel, 'pending')"
                    >
                      <svg width="12" height="12" viewBox="0 0 6 6" shape-rendering="crispEdges" aria-hidden="true">
                        <path d="M1 0h1v6H1zM4 0h1v6H4z" fill="currentColor" />
                      </svg>
                    </button>
                    <button
                      v-else
                      type="button"
                      class="admin__tool admin__tool--approve"
                      data-tooltip="Approuver"
                      :aria-label="`Approuver ${channel.login}`"
                      :disabled="busyChannelId !== ''"
                      @click="setStatus(channel, 'approved')"
                    >
                      <svg width="12" height="12" viewBox="0 0 6 6" shape-rendering="crispEdges" aria-hidden="true">
                        <path d="M5 1h1v1H5v1H4v1H3v1H2V4H1V3H0V2h1v1h1v1h1V3h1V2h1z" fill="currentColor" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      class="admin__tool admin__tool--danger"
                      data-tooltip="Supprimer"
                      :aria-label="`Supprimer ${channel.login}`"
                      :disabled="busyChannelId !== ''"
                      @click="askRemoval(channel)"
                    >
                      <svg width="12" height="12" viewBox="0 0 6 6" shape-rendering="crispEdges" aria-hidden="true">
                        <path d="M0 1h6v1H0zM2 0h2v1H2zM1 2h1v4H1zM4 2h1v4H4zM2 5h2v1H2z" fill="currentColor" />
                      </svg>
                    </button>
                  </span>
                </span>
              </div>
            </div>

            <p v-if="errorMessage" class="admin__error" role="alert">{{ errorMessage }}</p>
          </div>

          <div v-show="activeTab === 'patch'" id="panel-patch" role="tabpanel" aria-labelledby="tab-patch">
            <AdminPatch />
          </div>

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
import AdminPatch from "@/components/admin/AdminPatch.vue";
import SnakeLoader from "@/components/ui/SnakeLoader.vue";
import TabBar from "@/components/ui/TabBar.vue";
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

const TABS = [
  { id: "channels", label: "Chaînes" },
  { id: "patch", label: "Patch BG" },
];

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });

export default defineComponent({
  name: "SettingsAdminView",
  components: {
    AdminPatch,
    SnakeLoader,
    TabBar,
  },
  data() {
    return {
      user: null as DashboardUser | null,
      channels: [] as AdminChannel[],
      tabs: TABS,
      busyChannelId: "",
      confirmingChannelId: "",
      errorMessage: "",
    };
  },
  computed: {
    dashboard(): ReturnType<typeof useDashboardStore> {
      return useDashboardStore();
    },
    activeTab(): string {
      const tab = this.tabs.find((candidate) => this.$route.hash === `#${candidate.id}`);
      return tab?.id ?? "channels";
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
    selectTab(tabId: string): void {
      this.$router.replace({ hash: `#${tabId}` });
    },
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
    async askRemoval(channel: AdminChannel): Promise<void> {
      this.confirmingChannelId = channel.twitchId;
      await this.$nextTick();
      const cancelButtons = this.$refs["cancelButton"] as HTMLButtonElement[] | undefined;
      cancelButtons?.[0]?.focus();
    },
    cancelRemoval(): void {
      this.confirmingChannelId = "";
    },
    async removeChannel(channel: AdminChannel): Promise<void> {
      await this.runAction(channel, async () => {
        await this.requestAdmin("DELETE", channel.twitchId);
        this.channels = this.channels.filter((otherChannel) => otherChannel.twitchId !== channel.twitchId);
        this.confirmingChannelId = "";
      });
    },
  },
});
</script>

<style scoped>
.admin {
  width: 1000px;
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

.admin__tabs {
  max-width: 300px;
}

.admin__table {
  margin-top: 14px;
}

.admin__head,
.admin__row {
  display: grid;
  grid-template-columns: 1.5fr 1fr 0.9fr 0.7fr 0.5fr 1.1fr 1fr 100px;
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
  height: 46px;
  border-bottom: 1px solid var(--divider-color);
  color: var(--ink-color);
  font-size: 12px;
}

.admin__row:hover {
  background: rgb(232 100 60 / 0.08);
}

.admin__row--confirm,
.admin__row--confirm:hover {
  background: rgb(168 64 28 / 0.1);
}

.admin__row--confirm .admin__actions {
  grid-column: span 2;
}

.admin__head-actions {
  text-align: right;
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
}

.admin__tools {
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 5px;
  background: rgb(29 29 31 / 0.9);
}

.admin__tool {
  position: relative;
  display: grid;
  place-items: center;
  width: 28px;
  height: 26px;
  border: 0;
  border-radius: 3px;
  background: none;
  color: #ffffff;
}

.admin__tool:hover {
  background: var(--orange-color);
  color: var(--ink-color);
}

.admin__tool--approve {
  background: var(--orange-color);
  color: var(--ink-color);
}

.admin__tool--approve:hover {
  background: #ffffff;
}

.admin__tool--danger:hover {
  background: #a8401c;
  color: #ffffff;
}

.admin__tool::after {
  content: attr(data-tooltip);
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  z-index: 1;
  padding: 2px 7px;
  border-radius: 3px;
  background: var(--ink-color);
  color: #ffffff;
  font-size: 10px;
  line-height: 16px;
  white-space: nowrap;
  opacity: 0;
  transform: translateX(-50%);
  pointer-events: none;
  transition: opacity 120ms;
}

.admin__tool:hover::after,
.admin__tool:focus-visible::after {
  opacity: 1;
}

.admin__confirm {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.admin__question {
  color: #a8401c;
  font-size: 11px;
  font-weight: 700;
}

.admin__yes {
  height: 26px;
  padding: 0 10px;
  border: 0;
  border-radius: 4px;
  background: #a8401c;
  color: #ffffff;
  font-family: var(--font-tag);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.admin__yes:hover {
  background: var(--ink-color);
}

.admin__cancel {
  border: 0;
  background: none;
  color: var(--muted-dark-color);
  font-size: 11px;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.admin__cancel:hover {
  color: var(--ink-color);
}

.admin__tool:focus-visible,
.admin__yes:focus-visible,
.admin__cancel:focus-visible {
  outline: 2px solid var(--label-color);
  outline-offset: 2px;
}

.admin__tool:disabled,
.admin__yes:disabled,
.admin__cancel:disabled {
  opacity: 0.5;
  cursor: default;
}

.admin__error {
  margin: 12px 0 0;
  padding: 0 8px;
  color: #a8401c;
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
