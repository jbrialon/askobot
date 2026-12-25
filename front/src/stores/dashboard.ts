import { defineStore } from "pinia";

export interface DashboardUser {
  twitchId: string;
  login: string;
  isAdmin: boolean;
  channels: string[];
}

const SELECTED_CHANNEL_KEY = "askobot.selectedChannel";

export const useDashboardStore = defineStore("dashboard", {
  state: () => ({
    user: null as DashboardUser | null,
    selectedChannel: window.sessionStorage.getItem(SELECTED_CHANNEL_KEY) ?? "",
  }),
  getters: {
    channel(state): string {
      if (!state.user) {
        return "";
      }
      if (state.user.channels.includes(state.selectedChannel)) {
        return state.selectedChannel;
      }
      return state.user.channels.includes(state.user.login) ? state.user.login : (state.user.channels[0] ?? "");
    },
    isOtherChannel(): boolean {
      return this.user !== null && this.channel !== this.user.login;
    },
  },
  actions: {
    async loadUser(): Promise<DashboardUser | null> {
      const response = await fetch("/api/auth/me");
      this.user = response.ok ? ((await response.json()) as DashboardUser) : null;
      return this.user;
    },
    selectChannel(login: string): void {
      this.selectedChannel = login;
      window.sessionStorage.setItem(SELECTED_CHANNEL_KEY, login);
    },
    clearSelectedChannel(): void {
      this.selectedChannel = "";
      window.sessionStorage.removeItem(SELECTED_CHANNEL_KEY);
    },
    async logout(): Promise<void> {
      await fetch("/api/auth/logout", { method: "POST" });
      this.user = null;
      this.clearSelectedChannel();
    },
  },
});
