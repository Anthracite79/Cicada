import { create } from "zustand";
import type { MediaFile } from "./chat";

export interface QueueItem {
  id: string;
  media: MediaFile[];
  status: "pending" | "in_progress" | "done" | "skipped";
  bundleId?: string; // filled when a PostBundle is created for this item
  createdAt: number;
}

interface QueueState {
  items: QueueItem[];
  activeId: string | null;
  addItems: (items: QueueItem[]) => void;
  removeItem: (id: string) => void;
  setActive: (id: string | null) => void;
  markDone: (id: string, bundleId?: string) => void;
  markSkipped: (id: string) => void;
  nextPending: () => QueueItem | null;
  clear: () => void;
}

export const useQueueStore = create<QueueState>((set, get) => ({
  items: [],
  activeId: null,

  addItems: (items) =>
    set((state) => ({
      items: [...state.items, ...items],
      // If nothing is active, promote the first new one
      activeId: state.activeId || items[0]?.id || null,
    })),

  removeItem: (id) =>
    set((state) => {
      const newItems = state.items.filter((i) => i.id !== id);
      const newActive =
        state.activeId === id
          ? newItems.find((i) => i.status === "pending")?.id || null
          : state.activeId;
      return { items: newItems, activeId: newActive };
    }),

  setActive: (activeId) => set({ activeId }),

  markDone: (id, bundleId) =>
    set((state) => {
      const updated = state.items.map((i) =>
        i.id === id ? { ...i, status: "done" as const, bundleId } : i,
      );
      const nextPending = updated.find((i) => i.status === "pending");
      return {
        items: updated,
        activeId: nextPending?.id || null,
      };
    }),

  markSkipped: (id) =>
    set((state) => {
      const updated = state.items.map((i) =>
        i.id === id ? { ...i, status: "skipped" as const } : i,
      );
      const nextPending = updated.find((i) => i.status === "pending");
      return {
        items: updated,
        activeId: nextPending?.id || null,
      };
    }),

  nextPending: () => get().items.find((i) => i.status === "pending") || null,

  clear: () => set({ items: [], activeId: null }),
}));
