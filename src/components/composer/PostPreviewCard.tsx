import { useState } from "react";
import { motion } from "framer-motion";
import { Hash, Check, Copy } from "lucide-react";
import type { PlatformPost } from "@/stores/posts";
import type { MediaFile } from "@/stores/chat";
import { PLATFORMS, type Platform } from "@/lib/platforms";
import {
  LinkedinIcon,
  FacebookIcon,
  TwitterIcon,
  InstagramIcon,
  TiktokIcon,
} from "@/components/ui/SocialIcons";
import type { ComponentType, SVGProps } from "react";

const platformIcons: Record<Platform, ComponentType<SVGProps<SVGSVGElement>>> = {
  linkedin: LinkedinIcon,
  facebook: FacebookIcon,
  twitter: TwitterIcon,
  instagram: InstagramIcon,
  tiktok: TiktokIcon,
};

interface PostPreviewCardProps {
  post: PlatformPost;
  media: MediaFile[];
  onUpdate: (updates: Partial<PlatformPost>) => void;
}

export function PostPreviewCard({ post, media, onUpdate }: PostPreviewCardProps) {
  const [copied, setCopied] = useState(false);
  const platform = PLATFORMS[post.platform];
  const Icon = platformIcons[post.platform];
  const charCount = post.text.length;
  const isOverLimit = charCount > platform.maxChars;
  const pct = Math.min(100, (charCount / platform.maxChars) * 100);

  const handleCopy = async () => {
    const full =
      post.text +
      (post.hashtags.length
        ? "\n\n" + post.hashtags.map((h) => `#${h}`).join(" ")
        : "");
    await navigator.clipboard.writeText(full);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div className="glass rounded-3xl overflow-hidden">
      {/* Preview header — mimics actual platform */}
      <div className="p-5 border-b border-border-subtle">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: `${platform.color}18` }}
          >
            <Icon className="w-5 h-5" style={{ color: platform.color }} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-text-primary">
              {platform.name}
            </p>
            <p className="text-[11px] text-text-tertiary">
              {platform.schedulingNote}
            </p>
          </div>
          <button
            onClick={handleCopy}
            className="w-8 h-8 rounded-lg text-text-tertiary hover:text-text-secondary hover:bg-bg-hover transition-colors cursor-pointer flex items-center justify-center"
            title="Copy caption"
          >
            {copied ? (
              <Check className="w-4 h-4 text-success" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Media preview */}
      {media.length > 0 && (
        <div className="px-5 pt-5">
          <div className="aspect-square rounded-2xl overflow-hidden bg-bg-primary">
            {media[0].type === "image" ? (
              <img
                src={media[0].url}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-text-tertiary text-sm">
                {media[0].name}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Caption editor */}
      <div className="p-5">
        <textarea
          value={post.text}
          onChange={(e) => {
            const text = e.target.value;
            // Pull any #word tokens out and keep the pills below in sync
            const foundTags = Array.from(text.matchAll(/#([A-Za-z0-9_]+)/g)).map((m) => m[1]);
            onUpdate({ text, ...(foundTags.length > 0 ? { hashtags: foundTags } : {}) });
          }}
          disabled={!post.enabled}
          rows={5}
          className="w-full bg-transparent text-[14px] text-text-primary placeholder:text-text-quaternary resize-none outline-none leading-[1.55]"
          placeholder={`Write your ${platform.name} caption…`}
        />

        {post.hashtags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {post.hashtags.map((tag, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-0.5 text-[11px] px-2 py-0.5 rounded-md bg-accent/10 text-accent font-medium"
              >
                <Hash className="w-2.5 h-2.5" />
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Character meter */}
        <div className="mt-4 flex items-center gap-3">
          <div className="flex-1 h-1 bg-bg-elevated rounded-full overflow-hidden">
            <motion.div
              className={`h-full rounded-full ${isOverLimit ? "bg-error" : "bg-accent"}`}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
          <span
            className={`text-[11px] font-mono ${
              isOverLimit ? "text-error" : "text-text-tertiary"
            }`}
          >
            {charCount.toLocaleString()} / {platform.maxChars.toLocaleString()}
          </span>
        </div>
      </div>
    </motion.div>
  );
}
