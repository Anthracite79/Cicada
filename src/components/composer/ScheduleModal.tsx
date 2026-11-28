import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Calendar, Clock } from "lucide-react";
import { format } from "date-fns";
import type { PostBundle } from "@/stores/posts";
import { usePostsStore } from "@/stores/posts";
import type { Platform } from "@/lib/platforms";
import { Button } from "@/components/ui/Button";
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

const platformColors: Record<Platform, string> = {
  linkedin: "#0A66C2",
  facebook: "#1877F2",
  twitter: "#F5F5F7",
  instagram: "#E1306C",
  tiktok: "#00F2EA",
};

interface ScheduleModalProps {
  bundle: PostBundle;
  onClose: () => void;
}

export function ScheduleModal({ bundle, onClose }: ScheduleModalProps) {
  const { updateBundle } = usePostsStore();
  const [date, setDate] = useState(
    format(new Date(), "yyyy-MM-dd"),
  );
  const [time, setTime] = useState("12:00");

  const enabledPosts = bundle.posts.filter((p) => p.enabled);

  const handleSchedule = () => {
    const scheduledAt = new Date(`${date}T${time}`).toISOString();
    updateBundle(bundle.id, {
      scheduledAt,
      status: "scheduled",
    });
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
          onClick={(e) => e.stopPropagation()}
          className="w-[420px] bg-bg-surface border border-border-subtle rounded-2xl shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
            <h2 className="text-base font-semibold text-text-primary">
              Schedule Post
            </h2>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-text-tertiary hover:text-text-secondary hover:bg-bg-hover transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="p-5 space-y-5">
            {/* Platforms */}
            <div>
              <label className="text-xs text-text-secondary mb-2 block">
                Posting to
              </label>
              <div className="flex gap-2">
                {enabledPosts.map((post) => {
                  const Icon = platformIcons[post.platform];
                  return (
                    <div
                      key={post.platform}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-bg-elevated border border-border-subtle"
                    >
                      <Icon
                        className="w-3.5 h-3.5"
                        style={{ color: platformColors[post.platform] }}
                      />
                      <span className="text-xs text-text-secondary capitalize">
                        {post.platform === "twitter" ? "X" : post.platform}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Date & Time */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-text-secondary mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-bg-primary border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary outline-none focus:border-accent/50 [color-scheme:dark]"
                />
              </div>
              <div>
                <label className="text-xs text-text-secondary mb-1.5 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Time
                </label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full bg-bg-primary border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary outline-none focus:border-accent/50 [color-scheme:dark]"
                />
              </div>
            </div>

            {/* Preview */}
            <div className="p-3 rounded-lg bg-bg-primary border border-border-subtle">
              <p className="text-xs text-text-tertiary">
                {enabledPosts.length} post{enabledPosts.length !== 1 ? "s" : ""}{" "}
                will be scheduled for{" "}
                <span className="text-text-secondary font-medium">
                  {format(new Date(`${date}T${time}`), "MMM d, yyyy 'at' h:mm a")}
                </span>
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-border-subtle">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={handleSchedule}>Schedule</Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
