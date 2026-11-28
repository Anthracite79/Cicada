import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  ImagePlus,
  Sparkles,
  Loader2,
  Wand2,
  SkipForward,
  Check,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import { useChatStore, type ChatMessage } from "@/stores/chat";
import { useSettingsStore } from "@/stores/settings";
import { useOnboardingStore } from "@/stores/onboarding";
import { useQueueStore } from "@/stores/queue";
import { initClient } from "@/services/claude";
import { sendToClaude, parseCaptions, resolveClaudeSource, type ClaudeSource } from "@/services/claude-router";
import { usePostsStore } from "@/stores/posts";
import { PLATFORM_LIST, type Platform } from "@/lib/platforms";

interface ChatPanelProps {
  onCaptionsGenerated?: () => void;
}

export function ChatPanel({ onCaptionsGenerated }: ChatPanelProps) {
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const {
    messages,
    isLoading,
    addMessage,
    updateMessage,
    setLoading,
    clearChat,
  } = useChatStore();
  const { apiKey, model } = useSettingsStore();
  const [claudeSource, setClaudeSource] = useState<ClaudeSource>("none");
  const [captionsReady, setCaptionsReady] = useState(false);

  useEffect(() => {
    resolveClaudeSource(apiKey).then(setClaudeSource);
  }, [apiKey]);

  const hasClaude = claudeSource !== "none";
  const brand = useOnboardingStore((s) => s.brand);
  const { addBundle, bundles: allBundles } = usePostsStore();
  const starredPosts = allBundles.filter((b) => b.starred);
  const { items, activeId, setActive, markDone, markSkipped } = useQueueStore();

  const activeItem = items.find((i) => i.id === activeId) || null;

  // When active queue item changes, reset chat + seed with the media
  useEffect(() => {
    if (!activeItem) return;
    // If the most recent user message isn't for this item, seed
    const last = messages[messages.length - 1];
    const alreadySeeded =
      last?.role === "user" &&
      last.media?.some((m) => activeItem.media.some((a) => a.id === m.id));

    if (alreadySeeded) return;

    // If there are pre-existing messages for a different item, clear them first
    if (messages.length > 0) {
      clearChat();
    }

    // Fresh start with this item's media
    addMessage({
      id: crypto.randomUUID(),
      role: "user",
      content: "Let's make a post with this.",
      media: activeItem.media,
      timestamp: Date.now(),
    });
    if (hasClaude) {
      handleFirstResponse();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (apiKey) initClient(apiKey);
  }, [apiKey]);

  const handleFirstResponse = async () => {
    if (!hasClaude || !activeItem) return;
    const assistantId = crypto.randomUUID();
    addMessage({
      id: assistantId,
      role: "assistant",
      content: "",
      timestamp: Date.now(),
      isGenerating: true,
    });
    setLoading(true);
    try {
      const allMessages = useChatStore.getState().messages.filter((m) => !m.isGenerating);
      const { response } = await sendToClaude({
        messages: allMessages,
        brand,
        starredPosts,
        apiKey,
        model,
        onStream: (chunk) => updateMessage(assistantId, { content: chunk }),
      });
      updateMessage(assistantId, { content: response, isGenerating: false });
    } catch (err) {
      updateMessage(assistantId, {
        content: `Couldn't reach Claude: ${err instanceof Error ? err.message : "Unknown error"}`,
        isGenerating: false,
      });
    }
    setLoading(false);
  };

  const handleFilePicker = async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = "image/*,video/*,.pdf";
    input.onchange = async (e) => {
      const fileList = (e.target as HTMLInputElement).files;
      if (!fileList) return;
      const media = await Promise.all(Array.from(fileList).map(browserFileToMedia));
      // Add as queue items
      const addItems = useQueueStore.getState().addItems;
      addItems(
        media.map((m) => ({
          id: crypto.randomUUID(),
          media: [m],
          status: "pending" as const,
          createdAt: Date.now(),
        })),
      );
    };
    input.click();
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    if (!hasClaude) return;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
      timestamp: Date.now(),
    };
    addMessage(userMsg);
    setInput("");

    const assistantId = crypto.randomUUID();
    addMessage({
      id: assistantId,
      role: "assistant",
      content: "",
      timestamp: Date.now(),
      isGenerating: true,
    });
    setLoading(true);

    try {
      const all = [...useChatStore.getState().messages.filter((m) => !m.isGenerating)];
      const { response } = await sendToClaude({
        messages: all,
        brand,
        starredPosts,
        apiKey,
        model,
        onStream: (chunk) => updateMessage(assistantId, { content: chunk }),
      });
      updateMessage(assistantId, { content: response, isGenerating: false });

      const captions = parseCaptions(response);
      if (captions && activeItem) {
        const bundle = {
          id: crypto.randomUUID(),
          title: `Post ${new Date().toLocaleDateString()}`,
          media: activeItem.media,
          posts: PLATFORM_LIST.map((p) => ({
            platform: p.id as Platform,
            text: captions.captions[p.id as Platform]?.text || "",
            hashtags: captions.captions[p.id as Platform]?.hashtags || [],
            enabled: !!captions.captions[p.id as Platform]?.text,
          })),
          scheduledAt: null,
          status: "draft" as const,
          createdAt: Date.now(),
        };
        addBundle(bundle);
        markDone(activeItem.id, bundle.id);
        onCaptionsGenerated?.();
        setCaptionsReady(true);
        addMessage({
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Captions are ready on the right. Tell me what to change, or hit Schedule when you're happy.",
          timestamp: Date.now(),
        });
      }
    } catch (err) {
      updateMessage(assistantId, {
        content: `Error: ${err instanceof Error ? err.message : "Unknown"}`,
        isGenerating: false,
      });
    }
    setLoading(false);
  };

  const handleGenerateCaptions = async () => {
    if (!hasClaude) return;
    const prompt =
      "Generate final captions for all platforms using the JSON format.";
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: prompt,
      timestamp: Date.now(),
    };
    addMessage(userMsg);

    const assistantId = crypto.randomUUID();
    addMessage({
      id: assistantId,
      role: "assistant",
      content: "",
      timestamp: Date.now(),
      isGenerating: true,
    });
    setLoading(true);

    try {
      const all = useChatStore.getState().messages.filter((m) => !m.isGenerating);
      const { response } = await sendToClaude({
        messages: all,
        brand,
        starredPosts,
        apiKey,
        model,
        onStream: (chunk) => updateMessage(assistantId, { content: chunk }),
      });
      updateMessage(assistantId, { content: response, isGenerating: false });
      const captions = parseCaptions(response);
      if (captions && activeItem) {
        const bundle = {
          id: crypto.randomUUID(),
          title: `Post ${new Date().toLocaleDateString()}`,
          media: activeItem.media,
          posts: PLATFORM_LIST.map((p) => ({
            platform: p.id as Platform,
            text: captions.captions[p.id as Platform]?.text || "",
            hashtags: captions.captions[p.id as Platform]?.hashtags || [],
            enabled: !!captions.captions[p.id as Platform]?.text,
          })),
          scheduledAt: null,
          status: "draft" as const,
          createdAt: Date.now(),
        };
        addBundle(bundle);
        markDone(activeItem.id, bundle.id);
        onCaptionsGenerated?.();
        setCaptionsReady(true);
        addMessage({
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Captions are ready on the right. Tell me what to change, or hit Schedule when you're happy.",
          timestamp: Date.now(),
        });
      }
    } catch (err) {
      updateMessage(assistantId, {
        content: `Error: ${err instanceof Error ? err.message : "Unknown"}`,
        isGenerating: false,
      });
    }
    setLoading(false);
  };

  const handleSkip = () => {
    if (activeItem) {
      markSkipped(activeItem.id);
      clearChat();
      setCaptionsReady(false);
    }
  };

  const handleNext = () => {
    const next = items.find((i) => i.status === "pending");
    if (next) {
      setActive(next.id);
      clearChat();
      setCaptionsReady(false);
    }
  };

  const handleRefineChip = (prompt: string) => {
    setInput(prompt);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const hasMessages = messages.length > 0;
  const hasActiveQueue = !!activeItem;

  return (
    <div className="flex flex-col h-full relative">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-8 py-6">
        {!hasMessages && !hasActiveQueue && (
          <EmptyState hasClaude={hasClaude} source={claudeSource} />
        )}

        <div className="max-w-[640px] mx-auto space-y-3">
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
          </AnimatePresence>

          {isLoading && !messages.some((m) => m.isGenerating) && (
            <div className="flex justify-start">
              <div className="glass-subtle rounded-3xl rounded-bl-lg px-5 py-3">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary typing-dot" />
                  <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary typing-dot" />
                  <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary typing-dot" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Action strip */}
      {hasMessages && !isLoading && (
        <div className="px-8 pb-3 flex flex-col items-center gap-2">
          <AnimatePresence mode="wait">
            {captionsReady ? (
              /* Refinement chips */
              <motion.div
                key="refine"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="flex flex-wrap justify-center gap-2"
              >
                {[
                  "Make it more casual",
                  "Make it shorter",
                  "Stronger hook",
                  "More hashtags",
                  "Try a different angle",
                  "Rewrite for LinkedIn only",
                  "Rewrite for Instagram only",
                ].map((chip) => (
                  <button
                    key={chip}
                    onClick={() => handleRefineChip(chip)}
                    className="px-3 py-1.5 rounded-full text-xs text-text-tertiary hover:text-text-primary border border-border-subtle hover:border-border-default transition-all cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </motion.div>
            ) : (
              /* Pre-generation actions */
              <motion.div
                key="pre"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="flex items-center gap-2"
              >
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleGenerateCaptions}
                  disabled={isLoading}
                  className="flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 text-accent text-xs font-medium hover:bg-accent/20 transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Generate all captions
                </motion.button>

                {hasActiveQueue && (
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleSkip}
                    className="flex items-center gap-2 px-4 py-2 rounded-full text-text-tertiary hover:text-text-secondary text-xs font-medium transition-colors cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    Skip this one
                  </motion.button>
                )}

                {!hasActiveQueue && items.some((i) => i.status === "pending") && (
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleNext}
                    className="flex items-center gap-2 px-4 py-2 rounded-full bg-accent text-bg-primary text-xs font-medium transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Next in queue
                  </motion.button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Input */}
      <div className="px-8 pb-6 pt-2">
        <div className="max-w-[640px] mx-auto">
          <div className="glass rounded-3xl p-2 flex items-end gap-1.5">
            <button
              onClick={handleFilePicker}
              className="p-2.5 rounded-2xl text-text-tertiary hover:text-text-secondary hover:bg-bg-hover transition-colors cursor-pointer"
              title="Add media"
            >
              <ImagePlus className="w-5 h-5" />
            </button>

            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                apiKey
                  ? hasActiveQueue
                    ? "Reply to Claude, or add context…"
                    : "Drop photos anywhere, or describe what you want…"
                  : "Install Claude Code or add an API key in Settings"
              }
              disabled={!hasClaude}
              rows={1}
              className="flex-1 bg-transparent text-[15px] text-text-primary placeholder:text-text-quaternary resize-none outline-none py-2.5 px-2 max-h-32 leading-relaxed"
              style={{ minHeight: "2.5rem" }}
              onInput={(e) => {
                const t = e.target as HTMLTextAreaElement;
                t.style.height = "auto";
                t.style.height = Math.min(t.scrollHeight, 128) + "px";
              }}
            />

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
              className="w-10 h-10 rounded-2xl bg-accent text-bg-primary flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-opacity"
              style={{ boxShadow: isLoading ? "none" : "0 0 24px var(--color-accent-glow)" }}
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ hasClaude, source }: { hasClaude: boolean; source: ClaudeSource }) {
  return (
    <div className="h-full flex items-center justify-center relative">
      {/* Marginalia — floating Roman numeral */}
      <span className="absolute top-[18%] left-[10%] numeral text-[72px] opacity-40 select-none pointer-events-none">
        I
      </span>

      <div className="relative max-w-[560px] mx-auto px-10">
        {/* Kicker */}
        <p className="kicker reveal-1 mb-5 text-center">
          A conversation, not a form
        </p>

        {/* Display headline — asymmetric, editorial */}
        <h1 className="reveal-2 text-center mb-7">
          <span className="font-display-roman block text-[64px] text-text-display leading-[0.96]">
            Write something
          </span>
          <span className="font-display block text-[64px] leading-[0.96] mt-1" style={{ color: "var(--color-amber)" }}>
            worth reading.
          </span>
        </h1>

        {/* Body copy */}
        <p className="reveal-3 text-[15px] text-text-secondary leading-[1.75] text-center max-w-[440px] mx-auto">
          Drop your photos, videos or slides anywhere on the screen and I'll walk you through each one. We'll craft captions that sound unmistakably <em className="font-display-roman italic text-text-primary">like you</em>.
        </p>

        {/* Hairline */}
        <div className="reveal-4 hairline-thick my-10 mx-auto max-w-[280px]" />

        {/* Status */}
        {hasClaude ? (
          <div className="reveal-5 flex items-center justify-center gap-2.5 text-center">
            <span
              className="w-1.5 h-1.5 rounded-full bg-success"
              style={{ boxShadow: "0 0 12px rgba(127, 184, 154, 0.7)" }}
            />
            <span className="text-[11px] tracking-[0.18em] uppercase text-success font-medium">
              Connected · {source === "cli" ? "Claude Code" : "Anthropic API"}
            </span>
          </div>
        ) : (
          <p className="reveal-5 text-[11px] tracking-[0.18em] uppercase text-text-tertiary text-center font-medium">
            Install Claude Code · or add an API key
          </p>
        )}
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className={`flex ${isUser ? "justify-end" : "justify-start"}`}
    >
      <div
        className={`max-w-[70%] px-[18px] py-[11px] ${
          isUser
            ? "rounded-[22px] rounded-br-[6px] text-white"
            : "bg-bg-elevated rounded-[22px] rounded-bl-[6px] text-text-primary"
        }`}
        style={{
          background: isUser
            ? "linear-gradient(180deg, #4AA09B 0%, #3C8985 100%)"
            : undefined,
          boxShadow: isUser
            ? "0 1px 2px rgba(0,0,0,0.12), 0 4px 16px -8px rgba(60, 137, 133, 0.5)"
            : "0 1px 2px rgba(0,0,0,0.12), 0 4px 16px -10px rgba(0,0,0,0.5)",
        }}
      >
        {message.media && message.media.length > 0 && (
          <div className="flex gap-2 mb-3 flex-wrap">
            {message.media.map((m) => (
              <div
                key={m.id}
                className="w-28 h-28 rounded-2xl overflow-hidden bg-bg-primary"
              >
                {m.type === "image" ? (
                  <img
                    src={m.url}
                    alt={m.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-text-tertiary p-2 text-center">
                    {m.name}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className={`text-[15.5px] leading-[1.45] tracking-[-0.003em] prose prose-invert prose-sm max-w-none [&_p]:mb-2 last:[&_p]:mb-0 ${isUser ? "text-white" : "text-text-primary"}`}>
          {message.isGenerating && !message.content ? (
            <div className="flex gap-1 py-1">
              <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary typing-dot" />
              <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary typing-dot" />
              <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary typing-dot" />
            </div>
          ) : (
            <ReactMarkdown>{stripCaptionJson(message.content)}</ReactMarkdown>
          )}
        </div>
      </div>
    </motion.div>
  );
}

/**
 * Remove Claude's ```json``` caption payload from the message before rendering.
 * The captions live in the Composer panel on the right; the user doesn't need
 * to see the raw JSON in the chat.
 */
function stripCaptionJson(content: string): string {
  if (!content) return content;
  const stripped = content
    .replace(/```json\s*[\s\S]*?```/g, "")
    .replace(/```\s*\{[\s\S]*?"captions"[\s\S]*?\}\s*```/g, "")
    .trim();
  // If removing the block left an empty message, give a friendly placeholder
  if (!stripped) return "Captions ready. Check the Composer on the right, or tell me what to change.";
  return stripped;
}

async function browserFileToMedia(file: File): Promise<import("@/stores/chat").MediaFile> {
  const url = URL.createObjectURL(file);
  const type: "image" | "video" | "document" = file.type.startsWith("image/")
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
