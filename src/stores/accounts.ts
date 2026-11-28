import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Platform } from "@/lib/platforms";

export interface SocialAccount {
  platform: Platform;
  name: string;
  handle: string;
  avatar?: string;
  connected: boolean;
  tokenExpiry?: number;
}

interface AccountsState {
  accounts: SocialAccount[];
  setAccount: (account: SocialAccount) => void;
  removeAccount: (platform: Platform) => void;
  getConnectedPlatforms: () => Platform[];
}

export const useAccountsStore = create<AccountsState>()(
  persist(
    (set, get) => ({
      accounts: [],

      setAccount: (account) =>
        set((state) => {
          const existing = state.accounts.findIndex(
            (a) => a.platform === account.platform,
          );
          if (existing >= 0) {
            const updated = [...state.accounts];
            updated[existing] = account;
            return { accounts: updated };
          }
          return { accounts: [...state.accounts, account] };
        }),

      removeAccount: (platform) =>
        set((state) => ({
          accounts: state.accounts.filter((a) => a.platform !== platform),
        })),

      getConnectedPlatforms: () =>
        get()
          .accounts.filter((a) => a.connected)
          .map((a) => a.platform),
    }),
    {
      name: "cicada-accounts",
    },
  ),
);
