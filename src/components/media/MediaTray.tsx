import { motion, AnimatePresence } from "framer-motion";
import { X, Film, FileText, Image } from "lucide-react";
import type { MediaFile } from "@/stores/chat";

interface MediaTrayProps {
  media: MediaFile[];
  onRemove: (id: string) => void;
}

export function MediaTray({ media, onRemove }: MediaTrayProps) {
  return (
    <div className="px-4 pb-2">
      <div className="flex gap-2 overflow-x-auto py-2">
        <AnimatePresence>
          {media.map((file) => (
            <motion.div
              key={file.id}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="relative flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden bg-bg-elevated border border-border-subtle group"
            >
              {file.type === "image" ? (
                <img
                  src={file.url}
                  alt={file.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-text-tertiary">
                  {file.type === "video" ? (
                    <Film className="w-5 h-5" />
                  ) : (
                    <FileText className="w-5 h-5" />
                  )}
                  <span className="text-[9px] truncate max-w-[90%]">
                    {file.name}
                  </span>
                </div>
              )}

              <button
                onClick={() => onRemove(file.id)}
                className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-bg-primary/80 text-text-secondary
                  flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
