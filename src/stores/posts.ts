import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Platform } from "@/lib/platforms";
import type { MediaFile } from "./chat";

export interface PostEngagement {
  likes?: number;
  comments?: number;
  shares?: number;
  impressions?: number;
  clicks?: number;
  reach?: number;
}

export interface PlatformPost {
  platform: Platform;
  text: string;
  hashtags: string[];
  enabled: boolean;
  engagement?: PostEngagement;
}

export interface PostBundle {
  id: string;
  title: string;
  media: MediaFile[];
  posts: PlatformPost[];
  scheduledAt: string | null;
  status: "draft" | "scheduled" | "posted" | "failed";
  createdAt: number;
  /** User has marked this as a high-performing post to learn from */
  starred?: boolean;
  /** Brief note on what made it work — fed back into AI context */
  performanceNote?: string;
}

interface PostsState {
  bundles: PostBundle[];
  addBundle: (bundle: PostBundle) => void;
  updateBundle: (id: string, updates: Partial<PostBundle>) => void;
  updatePost: (
    bundleId: string,
    platform: Platform,
    updates: Partial<PlatformPost>,
  ) => void;
  removeBundle: (id: string) => void;
  starBundle: (id: string, note?: string) => void;
  logEngagement: (bundleId: string, platform: Platform, engagement: PostEngagement) => void;
}

export const usePostsStore = create<PostsState>()(
  persist(
    (set) => ({
      bundles: [],

      addBundle: (bundle) =>
        set((state) => ({ bundles: [...state.bundles, bundle] })),

      updateBundle: (id, updates) =>
        set((state) => ({
          bundles: state.bundles.map((b) =>
            b.id === id ? { ...b, ...updates } : b,
          ),
        })),

      updatePost: (bundleId, platform, updates) =>
        set((state) => ({
          bundles: state.bundles.map((b) =>
            b.id === bundleId
              ? {
                  ...b,
                  posts: b.posts.map((p) =>
                    p.platform === platform ? { ...p, ...updates } : p,
                  ),
                }
              : b,
          ),
        })),

      removeBundle: (id) =>
        set((state) => ({
          bundles: state.bundles.filter((b) => b.id !== id),
        })),

      starBundle: (id, note) =>
        set((state) => ({
          bundles: state.bundles.map((b) =>
            b.id === id
              ? { ...b, starred: !b.starred, performanceNote: note ?? b.performanceNote }
              : b,
          ),
        })),

      logEngagement: (bundleId, platform, engagement) =>
        set((state) => ({
          bundles: state.bundles.map((b) =>
            b.id === bundleId
              ? {
                  ...b,
                  posts: b.posts.map((p) =>
                    p.platform === platform ? { ...p, engagement } : p,
                  ),
                }
              : b,
          ),
        })),
    }),
    {
      name: "cicada-posts",
    },
  ),
);
