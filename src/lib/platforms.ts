export type Platform =
  | "linkedin"
  | "facebook"
  | "twitter"
  | "instagram"
  | "tiktok";

export interface PlatformConfig {
  id: Platform;
  name: string;
  icon: string;
  color: string;
  maxChars: number;
  maxHashtags: number;
  maxImages: number;
  supportsVideo: boolean;
  supportsCarousel: boolean;
  supportsDirect: boolean;
  schedulingNote: string;
}

export const PLATFORMS: Record<Platform, PlatformConfig> = {
  linkedin: {
    id: "linkedin",
    name: "LinkedIn",
    icon: "Linkedin",
    color: "#0A66C2",
    maxChars: 3000,
    maxHashtags: 5,
    maxImages: 20,
    supportsVideo: true,
    supportsCarousel: true,
    supportsDirect: true,
    schedulingNote: "Scheduled via LinkedIn Marketing API",
  },
  facebook: {
    id: "facebook",
    name: "Facebook",
    icon: "Facebook",
    color: "#1877F2",
    maxChars: 63206,
    maxHashtags: 10,
    maxImages: 10,
    supportsVideo: true,
    supportsCarousel: true,
    supportsDirect: true,
    schedulingNote: "Scheduled via Graph API (Pages only)",
  },
  twitter: {
    id: "twitter",
    name: "X",
    icon: "Twitter",
    color: "#F5F5F7",
    maxChars: 280,
    maxHashtags: 3,
    maxImages: 4,
    supportsVideo: true,
    supportsCarousel: false,
    supportsDirect: true,
    schedulingNote: "Scheduled via X API v2",
  },
  instagram: {
    id: "instagram",
    name: "Instagram",
    icon: "Instagram",
    color: "#E1306C",
    maxChars: 2200,
    maxHashtags: 30,
    maxImages: 10,
    supportsVideo: true,
    supportsCarousel: true,
    supportsDirect: false,
    schedulingNote: "Export bundle. Post via Meta Business Suite.",
  },
  tiktok: {
    id: "tiktok",
    name: "TikTok",
    icon: "Music2",
    color: "#00F2EA",
    maxChars: 2200,
    maxHashtags: 5,
    maxImages: 0,
    supportsVideo: true,
    supportsCarousel: false,
    supportsDirect: false,
    schedulingNote: "Export bundle. Post via TikTok desktop.",
  },
};

export const PLATFORM_LIST = Object.values(PLATFORMS);

export function getPlatformColor(platform: Platform): string {
  return PLATFORMS[platform].color;
}
