import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { UploadCloud } from "lucide-react";
import type { MediaFile } from "@/stores/chat";
import { useQueueStore, type QueueItem } from "@/stores/queue";

/**
 * App-wide drag-and-drop zone.
 * Uses element-attached handlers for reliability across Electron/browser.
 */
export function DropZone({ children }: { children: React.ReactNode }) {
  const [isDragging, setIsDragging] = useState(false);
  const dragDepth = useRef(0);
  const addItems = useQueueStore((s) => s.addItems);

  const onDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.dataTransfer.types.includes("Files")) return;
    dragDepth.current++;
    setIsDragging(true);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current--;
    if (dragDepth.current <= 0) {
      dragDepth.current = 0;
      setIsDragging(false);
    }
  };

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current = 0;
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;

    const items: QueueItem[] = [];
    for (const file of Array.from(files)) {
      try {
        const media = await fileToMedia(file);
        items.push({
          id: crypto.randomUUID(),
          media: [media],
          status: "pending",
          createdAt: Date.now(),
        });
      } catch (err) {
        console.error("Failed to process file", file.name, err);
      }
    }

    if (items.length) {
      addItems(items);
    }
  };

  return (
    <div
      className="h-full w-full"
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {children}

      <AnimatePresence>
        {isDragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center"
          >
            <div
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(circle at 50% 50%, rgba(60, 137, 133, 0.22), rgba(12, 14, 14, 0.85) 60%)",
                backdropFilter: "blur(14px)",
                WebkitBackdropFilter: "blur(14px)",
              }}
            />
            <motion.div
              initial={{ scale: 0.94, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
              className="relative glass rounded-[36px] px-16 py-14 flex flex-col items-center gap-6 max-w-lg mx-6"
            >
              <div className="w-20 h-20 rounded-full bg-accent/15 flex items-center justify-center float">
                <UploadCloud className="w-10 h-10 text-accent" strokeWidth={1.5} />
              </div>
              <div className="text-center">
                <h2 className="font-display text-4xl text-text-primary mb-3 leading-[1.02]">
                  Drop them right <em>here</em>
                </h2>
                <p className="text-[15px] text-text-secondary leading-relaxed max-w-sm">
                  Photos, videos, or slides. I'll queue them up and we'll craft each post together.
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

async function fileToMedia(file: File): Promise<MediaFile> {
  const url = URL.createObjectURL(file);
  const type: MediaFile["type"] = file.type.startsWith("image/")
    ? "image"
    : file.type.startsWith("video/")
      ? "video"
      : "document";

  let base64: string | undefined;
  if (type === "image") {
    base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(",")[1]);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  return {
    id: crypto.randomUUID(),
    path: file.name,
    name: file.name,
    type,
    url,
    base64,
    mimeType: file.type,
  };
}
