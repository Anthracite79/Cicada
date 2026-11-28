import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Star, TrendingUp, FileText, Clock, CheckCircle, AlertCircle, ChevronDown, ChevronUp } from "lucide-react";
import { usePostsStore, type PostBundle, type PostEngagement } from "@/stores/posts";
import { Button } from "@/components/ui/Button";
import { PLATFORMS } from "@/lib/platforms";

export function DashboardView() {
  const { bundles, starBundle, logEngagement } = usePostsStore();

  const posted = bundles.filter((b) => b.status === "posted");
  const scheduled = bundles.filter((b) => b.status === "scheduled");
  const drafts = bundles.filter((b) => b.status === "draft");
  const starred = bundles.filter((b) => b.starred);

  const totalEngagement = posted.reduce((acc, b) => {
    b.posts.forEach((p) => {
      if (p.engagement) {
        acc.likes += p.engagement.likes ?? 0;
        acc.comments += p.engagement.comments ?? 0;
        acc.shares += p.engagement.shares ?? 0;
        acc.impressions += p.engagement.impressions ?? 0;
      }
    });
    return acc;
  }, { likes: 0, comments: 0, shares: 0, impressions: 0 });

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-[900px] mx-auto px-10 py-10">
        {/* Header */}
        <div className="mb-10 titlebar-drag">
          <p className="titlebar-no-drag kicker mb-2">Your results</p>
          <h1 className="titlebar-no-drag font-display text-[52px] text-text-display leading-[0.94]">
            Dashboard
          </h1>
        </div>

        {/* Stat row */}
        <div className="grid grid-cols-4 gap-3 mb-10">
          <StatCard label="Posts published" value={posted.length} icon={<CheckCircle className="w-4 h-4" />} />
          <StatCard label="Scheduled" value={scheduled.length} icon={<Clock className="w-4 h-4" />} accent />
          <StatCard label="Drafts" value={drafts.length} icon={<FileText className="w-4 h-4" />} />
          <StatCard label="High performers" value={starred.length} icon={<Star className="w-4 h-4" />} gold />
        </div>

        {/* Engagement totals (only if any data) */}
        {totalEngagement.impressions > 0 && (
          <div className="glass rounded-[24px] p-7 mb-8">
            <div className="flex items-center gap-2 mb-5">
              <TrendingUp className="w-4 h-4 text-accent" />
              <p className="kicker">Total engagement</p>
            </div>
            <div className="grid grid-cols-4 gap-6">
              <EngagementStat label="Impressions" value={totalEngagement.impressions} />
              <EngagementStat label="Likes" value={totalEngagement.likes} />
              <EngagementStat label="Comments" value={totalEngagement.comments} />
              <EngagementStat label="Shares" value={totalEngagement.shares} />
            </div>
          </div>
        )}

        {/* High performers section */}
        {starred.length > 0 && (
          <div className="mb-8">
            <p className="kicker mb-4 flex items-center gap-2">
              <Star className="w-3.5 h-3.5" />
              Starred posts (AI learns from these)
            </p>
            <div className="space-y-3">
              {starred.map((b) => (
                <PostCard key={b.id} bundle={b} onStar={starBundle} onLogEngagement={logEngagement} />
              ))}
            </div>
          </div>
        )}

        {/* All published posts */}
        {posted.length > 0 && (
          <div className="mb-8">
            <p className="kicker mb-4">Published posts</p>
            <div className="space-y-3">
              {posted.map((b) => (
                <PostCard key={b.id} bundle={b} onStar={starBundle} onLogEngagement={logEngagement} />
              ))}
            </div>
          </div>
        )}

        {posted.length === 0 && starred.length === 0 && (
          <div className="glass rounded-[24px] p-14 text-center">
            <div className="w-14 h-14 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
              <TrendingUp className="w-6 h-6 text-accent" />
            </div>
            <h3 className="font-display text-3xl text-text-primary mb-2">Nothing published yet</h3>
            <p className="text-[14px] text-text-secondary max-w-sm mx-auto leading-relaxed">
              Once you've published posts, they'll appear here with engagement stats.
              Star your best ones and Cicada will learn from them.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  accent,
  gold,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  accent?: boolean;
  gold?: boolean;
}) {
  const color = gold
    ? "text-amber"
    : accent
    ? "text-accent"
    : "text-text-tertiary";

  return (
    <motion.div
      whileHover={{ y: -2 }}
      className="glass rounded-[20px] p-6"
    >
      <div className={`flex items-center gap-2 mb-3 ${color}`}>{icon}</div>
      <p className={`font-display text-4xl leading-none mb-1.5 ${gold ? "text-amber" : "text-text-primary"}`}>
        {value}
      </p>
      <p className="text-[11px] text-text-quaternary uppercase tracking-wider">{label}</p>
    </motion.div>
  );
}

function EngagementStat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-text-quaternary mb-1">{label}</p>
      <p className="font-display text-3xl text-text-primary">{value.toLocaleString()}</p>
    </div>
  );
}

function PostCard({
  bundle,
  onStar,
  onLogEngagement,
}: {
  bundle: PostBundle;
  onStar: (id: string, note?: string) => void;
  onLogEngagement: (bundleId: string, platform: string, eng: PostEngagement) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [noteInput, setNoteInput] = useState(bundle.performanceNote ?? "");
  const [engInputs, setEngInputs] = useState<Record<string, PostEngagement>>({});

  const enabledPosts = bundle.posts.filter((p) => p.enabled && p.text);

  return (
    <div className={`glass rounded-[20px] transition-all ${bundle.starred ? "ring-1 ring-amber/30" : ""}`}>
      <div
        className="flex items-center justify-between gap-4 p-5 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3 min-w-0">
          <motion.button
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 0.9 }}
            onClick={(e) => {
              e.stopPropagation();
              onStar(bundle.id, noteInput || undefined);
            }}
            className="flex-none cursor-pointer"
          >
            <Star
              className="w-4 h-4"
              fill={bundle.starred ? "var(--color-amber)" : "none"}
              stroke={bundle.starred ? "var(--color-amber)" : "var(--color-text-quaternary)"}
            />
          </motion.button>
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-text-primary truncate">{bundle.title}</p>
            <p className="text-[11px] text-text-quaternary">
              {new Date(bundle.createdAt).toLocaleDateString("en-GB", {
                day: "numeric", month: "short", year: "numeric",
              })}
              {" · "}
              {enabledPosts.length} platform{enabledPosts.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-none">
          <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-lg ${
            bundle.status === "posted"
              ? "bg-success/10 text-success"
              : bundle.status === "scheduled"
              ? "bg-accent/10 text-accent"
              : "bg-bg-elevated text-text-quaternary"
          }`}>
            {bundle.status}
          </span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-text-quaternary" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-text-quaternary" />
          )}
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-border-subtle"
          >
            <div className="p-5 space-y-4">
              {/* Post texts */}
              {enabledPosts.map((p) => (
                <div key={p.platform} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] uppercase tracking-wider text-text-quaternary">
                      {PLATFORMS[p.platform]?.name ?? p.platform}
                    </p>
                  </div>
                  <p className="text-[13px] text-text-secondary leading-relaxed line-clamp-3">
                    {p.text}
                  </p>
                  {/* Engagement input */}
                  <div className="flex gap-2 flex-wrap">
                    {(["likes", "comments", "shares", "impressions"] as const).map((field) => (
                      <div key={field} className="flex flex-col gap-1">
                        <label className="text-[10px] text-text-quaternary uppercase tracking-wider">
                          {field}
                        </label>
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          defaultValue={p.engagement?.[field] ?? ""}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10) || 0;
                            setEngInputs((prev) => ({
                              ...prev,
                              [p.platform]: { ...(prev[p.platform] ?? {}), [field]: val },
                            }));
                          }}
                          className="w-20 bg-bg-primary/50 border border-border-subtle rounded-lg px-2.5 py-1.5 text-[12px] text-text-primary outline-none focus:border-accent/40"
                        />
                      </div>
                    ))}
                    <div className="flex items-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const eng = engInputs[p.platform];
                          if (eng) onLogEngagement(bundle.id, p.platform, eng);
                        }}
                      >
                        Save stats
                      </Button>
                    </div>
                  </div>
                </div>
              ))}

              {/* Performance note */}
              <div>
                <p className="text-[11px] uppercase tracking-wider text-text-quaternary mb-2">
                  Why it worked (AI learns from this)
                </p>
                <div className="flex gap-2">
                  <input
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="e.g. Personal story format, posted on Monday morning..."
                    className="flex-1 bg-bg-primary/50 border border-border-subtle rounded-xl px-4 py-2.5 text-[13px] text-text-primary placeholder:text-text-quaternary outline-none focus:border-accent/40"
                  />
                  <Button
                    variant="secondary"
                    onClick={() => onStar(bundle.id, noteInput)}
                  >
                    {bundle.starred ? "Update" : "Star"}
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
