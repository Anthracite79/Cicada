import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SettingsState {
  apiKey: string;
  model: "claude-sonnet-4-5-20250514" | "claude-opus-4-0-20250514";
  exportDirectory: string;
  setApiKey: (key: string) => void;
  setModel: (model: SettingsState["model"]) => void;
  setExportDirectory: (dir: string) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      apiKey: "",
      model: "claude-sonnet-4-5-20250514",
      exportDirectory: "",
      setApiKey: (apiKey) => set({ apiKey }),
      setModel: (model) => set({ model }),
      setExportDirectory: (exportDirectory) => set({ exportDirectory }),
    }),
    {
      name: "cicada-settings",
    },
  ),
);
