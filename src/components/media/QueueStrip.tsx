import { motion, AnimatePresence } from "framer-motion";
import { Film, FileText, X, Check, SkipForward } from "lucide-react";
import { useQueueStore } from "@/stores/queue";

export function QueueStrip() {
  const { items, activeId, removeItem } = useQueueStore();

  if (items.length === 0) return null;

  const pending = items.filter((i) => i.status === "pending").length;
  const done = items.filter((i) => i.status === "done").length;
  const total = items.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="px-6 py-3 border-b border-border-subtle glass-subtle"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="font-display text-lg text-text-primary">
              {total} in queue
            </span>
          </div>
          <span className="text-xs text-text-tertiary">
            · {done} done · {pending} to go
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-1 w-32 bg-bg-elevated rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-accent"
              animate={{ width: `${(done / total) * 100}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto">
        <AnimatePresence mode="popLayout">
          {items.map((item) => {
            const m = item.media[0];
            const isActive = item.id === activeId;
            const isDone = item.status === "done";
            const isSkipped = item.status === "skipped";

            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                className={`
                  relative flex-shrink-0 w-14 h-14 rounded-xl overflow-hidden
                  transition-all group
                  ${isActive ? "ring-2 ring-accent shadow-[0_0_20px_rgba(60,137,133,0.35)]" : ""}
                  ${isDone || isSkipped ? "opacity-50" : ""}
                `}
              >
                {m.type === "image" ? (
                  <img
                    src={m.url}
                    alt={m.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-bg-elevated flex items-center justify-center text-text-tertiary">
                    {m.type === "video" ? (
                      <Film className="w-4 h-4" />
                    ) : (
                      <FileText className="w-4 h-4" />
                    )}
                  </div>
                )}

                {/* Status overlay */}
                {isDone && (
                  <div className="absolute inset-0 bg-success/40 flex items-center justify-center backdrop-blur-sm">
                    <Check className="w-4 h-4 text-bg-primary" />
                  </div>
                )}
                {isSkipped && (
                  <div className="absolute inset-0 bg-bg-primary/50 flex items-center justify-center">
                    <SkipForward className="w-3.5 h-3.5 text-text-tertiary" />
                  </div>
                )}

                {/* Remove button */}
                <button
                  onClick={() => removeItem(item.id)}
                  className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-bg-primary/80 text-text-secondary
                    flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
