import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface BrandContext {
  // Identity
  businessName: string;
  industry: string;
  tagline: string;

  // Audience
  audienceDescription: string;
  primaryAgeRange: string;
  primaryLocations: string;

  // Voice
  tonePersonality: string;
  tonePersonalityNotes: string;
  wordsToUse: string[];
  wordsToAvoid: string[];

  // Content strategy
  primaryGoals: string[];
  contentPillars: string[];
  hashtags: string[];
  defaultCta: string;
  websiteUrl: string;

  // Platform emphasis
  platformEmphasis: Record<string, "primary" | "secondary" | "off">;

  // Examples / inspiration
  exampleBrands: string;
  topPerformingPost: string;
  somethingToNeverSay: string;
}

const EMPTY_BRAND: BrandContext = {
  businessName: "",
  industry: "",
  tagline: "",
  audienceDescription: "",
  primaryAgeRange: "",
  primaryLocations: "",
  tonePersonality: "",
  tonePersonalityNotes: "",
  wordsToUse: [],
  wordsToAvoid: [],
  primaryGoals: [],
  contentPillars: [],
  hashtags: [],
  defaultCta: "",
  websiteUrl: "",
  platformEmphasis: {},
  exampleBrands: "",
  topPerformingPost: "",
  somethingToNeverSay: "",
};

interface OnboardingState {
  completed: boolean;
  brand: BrandContext;
  setBrand: (brand: Partial<BrandContext>) => void;
  markCompleted: () => void;
  reset: () => void;
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      completed: false,
      brand: EMPTY_BRAND,
      setBrand: (updates) =>
        set((state) => ({ brand: { ...state.brand, ...updates } })),
      markCompleted: () => set({ completed: true }),
      reset: () => set({ completed: false, brand: EMPTY_BRAND }),
    }),
    { name: "cicada-onboarding" },
  ),
);
