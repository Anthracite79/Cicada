import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar as CalendarIcon, Download, ChevronLeft, ChevronRight, Send, Loader2, Check, AlertCircle } from "lucide-react";
import { usePostsStore, type PostBundle } from "@/stores/posts";
import { PostPreviewCard } from "./PostPreviewCard";
import { Button } from "@/components/ui/Button";
import type { Platform } from "@/lib/platforms";
import { publishNow } from "@/services/scheduler";

interface ComposerPanelProps {
  onSchedule?: (bundle: PostBundle) => void;
}

export function ComposerPanel({ onSchedule }: ComposerPanelProps) {
  const { bundles, updatePost } = usePostsStore();
  const latestBundle = bundles[bundles.length - 1];
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<{ ok: boolean; message: string } | null>(null);

  const handlePostNow = async () => {
    if (!latestBundle) return;
    setPublishing(true);
    setPublishResult(null);
    const result = await publishNow(latestBundle.id);
    setPublishing(false);
    if (result.ok) {
      setPublishResult({ ok: true, message: "Posted!" });
    } else {
      const firstErr = result.results?.find((r) => !r.ok)?.error || result.error || "Failed";
      setPublishResult({ ok: false, message: firstErr });
    }
    setTimeout(() => setPublishResult(null), 6000);
  };
  const enabledPosts = latestBundle?.posts.filter((p) => p.enabled) || [];
  const [tabIndex, setTabIndex] = useState(0);

  const activePost = enabledPosts[tabIndex];

  if (!latestBundle || enabledPosts.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center p-10">
        <div className="w-14 h-14 rounded-3xl glass-subtle flex items-center justify-center mb-5">
          <div className="w-6 h-6 rounded-lg bg-text-quaternary/30" />
        </div>
        <h3 className="font-display text-2xl text-text-primary mb-2">
          Your posts appear here
        </h3>
        <p className="text-sm text-text-tertiary max-w-[260px] leading-relaxed">
          Finish the conversation with Claude and your platform-ready drafts will show up as cards here.
        </p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Platform tabs */}
      <div className="px-5 pt-3 pb-3 flex items-center justify-between border-b border-border-subtle flex-shrink-0">
        <div className="flex items-center gap-2">
          {enabledPosts.map((p, i) => (
            <button
              key={p.platform}
              onClick={() => setTabIndex(i)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                i === tabIndex
                  ? "bg-accent/15 text-accent"
                  : "text-text-tertiary hover:text-text-secondary"
              }`}
            >
              {p.platform === "twitter" ? "X" : p.platform.charAt(0).toUpperCase() + p.platform.slice(1)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setTabIndex((i) => Math.max(0, i - 1))}
            disabled={tabIndex === 0}
            className="w-7 h-7 rounded-lg text-text-tertiary hover:text-text-secondary hover:bg-bg-hover disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center justify-center"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() =>
              setTabIndex((i) => Math.min(enabledPosts.length - 1, i + 1))
            }
            disabled={tabIndex === enabledPosts.length - 1}
            className="w-7 h-7 rounded-lg text-text-tertiary hover:text-text-secondary hover:bg-bg-hover disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center justify-center"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Active preview */}
      <div className="flex-1 overflow-y-auto px-5 py-6">
        <AnimatePresence mode="wait">
          {activePost && (
            <motion.div
              key={activePost.platform}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
            >
              <PostPreviewCard
                post={activePost}
                media={latestBundle.media}
                onUpdate={(updates) =>
                  updatePost(
                    latestBundle.id,
                    activePost.platform as Platform,
                    updates,
                  )
                }
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Publish result banner */}
      {publishResult && (
        <div
          className={`px-5 py-3 border-t border-border-subtle text-xs flex items-start gap-2 flex-shrink-0 ${
            publishResult.ok ? "text-success" : "text-error"
          }`}
        >
          {publishResult.ok ? (
            <Check className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{publishResult.message}</span>
        </div>
      )}

      {/* Actions */}
      <div className="px-5 py-4 border-t border-border-subtle flex gap-2 flex-shrink-0">
        <Button
          variant="secondary"
          onClick={() => handleExport(latestBundle)}
          title="Export bundle"
        >
          <Download className="w-3.5 h-3.5" />
        </Button>
        <Button
          variant="secondary"
          className="flex-1"
          onClick={() => onSchedule?.(latestBundle)}
        >
          <CalendarIcon className="w-3.5 h-3.5" />
          Schedule
        </Button>
        <Button
          className="flex-1"
          onClick={handlePostNow}
          disabled={publishing}
        >
          {publishing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Send className="w-3.5 h-3.5" />
          )}
          {publishing ? "Posting..." : "Post now"}
        </Button>
      </div>
    </div>
  );
}

function handleExport(bundle: PostBundle) {
  const exportData = {
    title: bundle.title,
    createdAt: new Date(bundle.createdAt).toISOString(),
    posts: bundle.posts
      .filter((p) => p.enabled)
      .map((p) => ({
        platform: p.platform,
        caption: p.text,
        hashtags: p.hashtags,
      })),
  };

  const blob = new Blob([JSON.stringify(exportData, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cicada-${bundle.id.slice(0, 8)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
