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

            <component
              :is="channel.status === 'approved' ? 'RouterLink' : 'div'"
              v-for="channel in channels"
              :key="channel.login"
              :to="channel.status === 'approved' ? { name: 'settings' } : undefined"
              class="admin__row"
              :class="{ 'admin__row--link': channel.status === 'approved' }"
              role="row"
              @click="channel.status === 'approved' && dashboard.selectChannel(channel.login)"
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
              <span role="cell">
                <span class="admin__status" :class="`admin__status--${channel.status}`">
                  {{ channel.status === "approved" ? "Approuvée" : "En attente" }}
                </span>
              </span>
              <span class="admin__go" role="cell">{{ channel.status === "approved" ? "Modifier →" : "" }}</span>
            </component>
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
import SnakeLoader from "@/components/ui/SnakeLoader.vue";
import { useDashboardStore, type DashboardUser } from "@/stores/dashboard";

interface AdminChannel {
  login: string;
  avatarUrl: string | null;
  createdAt: string;
  status: "pending" | "approved";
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

.admin__table {
  margin-top: 18px;
}

.admin__head,
.admin__row {
  display: grid;
  grid-template-columns: 1.6fr 1fr 1.1fr 0.7fr 0.5fr 1.2fr 1fr 80px;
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
  text-decoration: none;
}

.admin__row--link:hover {
  background: rgb(232 100 60 / 0.08);
}

.admin__row--link:hover .admin__go {
  color: var(--ink-color);
  text-decoration-color: currentColor;
}

.admin__row--link:focus-visible {
  outline: 2px solid var(--label-color);
  outline-offset: -2px;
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

.admin__go {
  color: var(--muted-color);
  font-size: 11px;
  text-align: right;
  text-decoration: underline transparent;
  text-underline-offset: 3px;
  transition: var(--hover-fade);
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
    min-width: 840px;
  }
}
</style>
