import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  LinkedinIcon,
  FacebookIcon,
  TwitterIcon,
  InstagramIcon,
  TiktokIcon,
} from "@/components/ui/SocialIcons";
import type { ComponentType, SVGProps } from "react";
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
  isSameDay,
  isToday,
  addMonths,
  subMonths,
  parseISO,
} from "date-fns";
import { usePostsStore, type PostBundle } from "@/stores/posts";
import type { Platform } from "@/lib/platforms";

const platformIcons: Record<Platform, ComponentType<SVGProps<SVGSVGElement>>> = {
  linkedin: LinkedinIcon,
  facebook: FacebookIcon,
  twitter: TwitterIcon,
  instagram: InstagramIcon,
  tiktok: TiktokIcon,
};

const platformColors: Record<Platform, string> = {
  linkedin: "#4A8ECF",
  facebook: "#5E92E8",
  twitter: "#E8EAE5",
  instagram: "#D4798E",
  tiktok: "#6FC7B8",
};

export function CalendarView() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const { bundles } = usePostsStore();
  const [selectedBundle, setSelectedBundle] = useState<PostBundle | null>(null);

  const days = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const start = startOfWeek(monthStart, { weekStartsOn: 1 });
    const end = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const getBundlesForDay = (day: Date) =>
    bundles.filter(
      (b) => b.scheduledAt && isSameDay(parseISO(b.scheduledAt), day),
    );

  const scheduledCount = bundles.filter((b) => b.status === "scheduled").length;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-10 py-6 titlebar-drag flex items-end justify-between flex-shrink-0">
        <div className="titlebar-no-drag">
          <h1 className="font-display text-[40px] text-text-primary leading-none mb-2">
            <em>Calendar</em>
          </h1>
          <p className="text-[15px] text-text-secondary">
            {scheduledCount === 0
              ? "No posts scheduled yet."
              : `${scheduledCount} post${scheduledCount !== 1 ? "s" : ""} scheduled.`}
          </p>
        </div>

        <div className="titlebar-no-drag flex items-center gap-3">
          <button
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            className="w-9 h-9 rounded-2xl text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors cursor-pointer flex items-center justify-center"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-display text-xl text-text-primary min-w-[180px] text-center">
            {format(currentMonth, "MMMM yyyy")}
          </span>
          <button
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            className="w-9 h-9 rounded-2xl text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors cursor-pointer flex items-center justify-center"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 px-10 pt-2 flex-shrink-0">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
          <div
            key={day}
            className="text-[11px] font-medium uppercase tracking-wider text-text-tertiary text-center pb-3"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Grid */}
      <div className="flex-1 grid grid-cols-7 gap-2 px-10 pb-10 auto-rows-fr">
        {days.map((day) => {
          const dayBundles = getBundlesForDay(day);
          const inMonth = isSameMonth(day, currentMonth);
          const today = isToday(day);

          return (
            <motion.div
              key={day.toISOString()}
              whileHover={{ scale: 1.01 }}
              className={`
                p-3 rounded-2xl min-h-[96px] transition-all relative
                ${inMonth ? "glass-subtle" : "opacity-30"}
                ${today ? "ring-1 ring-accent/40" : ""}
              `}
            >
              <div className="flex items-center justify-between mb-2">
                <span
                  className={`
                    text-sm font-medium inline-flex items-center justify-center w-7 h-7 rounded-full
                    ${today ? "bg-accent text-bg-primary" : inMonth ? "text-text-secondary" : "text-text-quaternary"}
                  `}
                >
                  {format(day, "d")}
                </span>
                {today && (
                  <span className="text-[9px] font-medium uppercase tracking-wider text-accent">
                    Today
                  </span>
                )}
              </div>

              <div className="space-y-1">
                {dayBundles.slice(0, 2).map((bundle) => (
                  <motion.button
                    key={bundle.id}
                    whileHover={{ scale: 1.02 }}
                    onClick={() => setSelectedBundle(bundle)}
                    className="w-full flex items-center gap-1.5 px-2 py-1 rounded-lg bg-accent/10 text-left truncate cursor-pointer"
                  >
                    <div className="flex -space-x-1">
                      {bundle.posts
                        .filter((p) => p.enabled)
                        .slice(0, 3)
                        .map((p) => {
                          const Icon = platformIcons[p.platform];
                          return (
                            <Icon
                              key={p.platform}
                              className="w-3 h-3"
                              style={{ color: platformColors[p.platform] }}
                            />
                          );
                        })}
                    </div>
                    <span className="text-[11px] text-text-secondary truncate">
                      {bundle.title}
                    </span>
                  </motion.button>
                ))}
                {dayBundles.length > 2 && (
                  <span className="text-[10px] text-text-tertiary px-2">
                    +{dayBundles.length - 2} more
                  </span>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Selected bundle drawer */}
      <AnimatePresence>
        {selectedBundle && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="absolute bottom-6 right-6 w-96 glass rounded-3xl p-5 z-30"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="font-display text-lg text-text-primary leading-none mb-1">
                  {selectedBundle.title}
                </p>
                {selectedBundle.scheduledAt && (
                  <p className="text-[11px] text-text-tertiary font-mono">
                    {format(
                      parseISO(selectedBundle.scheduledAt),
                      "MMM d · h:mm a",
                    )}
                  </p>
                )}
              </div>
              <button
                onClick={() => setSelectedBundle(null)}
                className="w-7 h-7 rounded-lg text-text-tertiary hover:text-text-secondary hover:bg-bg-hover cursor-pointer flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {selectedBundle.posts
                .filter((p) => p.enabled)
                .map((p) => {
                  const Icon = platformIcons[p.platform];
                  return (
                    <div key={p.platform} className="flex items-start gap-3">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: `${platformColors[p.platform]}18` }}
                      >
                        <Icon
                          className="w-3.5 h-3.5"
                          style={{ color: platformColors[p.platform] }}
                        />
                      </div>
                      <p className="text-xs text-text-secondary leading-relaxed line-clamp-3">
                        {p.text}
                      </p>
                    </div>
                  );
                })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
