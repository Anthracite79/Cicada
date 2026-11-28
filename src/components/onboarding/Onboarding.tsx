import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Sparkles, Check, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useOnboardingStore, type BrandContext } from "@/stores/onboarding";
import { useSettingsStore } from "@/stores/settings";
import { PLATFORM_LIST } from "@/lib/platforms";
import { analyseBrandUrls } from "@/services/brand-analysis";
import { sendMessage, initClient } from "@/services/claude";
import {
  LinkedinIcon,
  FacebookIcon,
  TwitterIcon,
  InstagramIcon,
  TiktokIcon,
} from "@/components/ui/SocialIcons";
import type { ComponentType, SVGProps } from "react";

const platformIcons: Record<string, ComponentType<SVGProps<SVGSVGElement>>> = {
  linkedin: LinkedinIcon,
  facebook: FacebookIcon,
  twitter: TwitterIcon,
  instagram: InstagramIcon,
  tiktok: TiktokIcon,
};

type InputKind =
  | "text"
  | "textarea"
  | "tone-picker"
  | "goal-picker"
  | "platforms"
  | "comma-list"
  | "greeting"
  | "brand-urls"
  | "done";

interface Question {
  id: string;
  claude: (brand: Partial<BrandContext>) => string;
  field: keyof BrandContext | null;
  placeholder?: string;
  input: InputKind;
  optional?: boolean;
}

const QUESTIONS: Question[] = [
  {
    id: "hello",
    claude: () =>
      "Hi. I'm Claude, and I'll be writing your social posts with you. Before we begin, I'd love to learn a little about your business. A few questions, a few minutes, and every caption from here on will sound unmistakably like you.",
    field: null,
    input: "greeting",
  },
  {
    id: "businessName",
    claude: () => "First things first: what should I call your business?",
    field: "businessName",
    placeholder: "e.g. Acme Coffee Roasters",
    input: "text",
  },
  {
    id: "industry",
    claude: (b) => `${b.businessName}. Lovely. What do you actually do?`,
    field: "industry",
    placeholder: "e.g. Speciality coffee roasting",
    input: "text",
  },
  {
    id: "tagline",
    claude: () =>
      "If you had one line to describe the business on a billboard, what would it be?",
    field: "tagline",
    placeholder: "e.g. Slow-roasted beans from independent farms",
    input: "text",
    optional: true,
  },
  {
    id: "audience",
    claude: () =>
      "Now the people. Who's your ideal customer? Be as specific as you want: who they are, what they care about, what they spend.",
    field: "audienceDescription",
    placeholder: "Tell me about them: age, location, interests, habits…",
    input: "textarea",
  },
  {
    id: "tone",
    claude: () => "How do you sound when you talk to them? Pick the one that fits.",
    field: "tonePersonality",
    input: "tone-picker",
  },
  {
    id: "toneNotes",
    claude: () =>
      "Anything else about your voice I should know? Quirks, rules, things you say a lot.",
    field: "tonePersonalityNotes",
    placeholder: "e.g. We use British spelling, swear occasionally, avoid jargon",
    input: "textarea",
    optional: true,
  },
  {
    id: "avoidWords",
    claude: () =>
      "What words or phrases should I never use? Corporate clichés, competitor names, pet hates.",
    field: "wordsToAvoid",
    placeholder: "synergy, leverage, disrupt",
    input: "comma-list",
    optional: true,
  },
  {
    id: "goals",
    claude: () => "What are you trying to achieve on social? Pick any that apply.",
    field: "primaryGoals",
    input: "goal-picker",
  },
  {
    id: "hashtags",
    claude: () =>
      "Any hashtags you use often? I'll weave them in naturally where they fit.",
    field: "hashtags",
    placeholder: "specialitycoffee, ukcoffee, slowroasted",
    input: "comma-list",
    optional: true,
  },
  {
    id: "cta",
    claude: () =>
      "What's your usual call-to-action? The thing you want people to do after reading.",
    field: "defaultCta",
    placeholder: "e.g. Shop our new spring blend, link in bio",
    input: "text",
    optional: true,
  },
  {
    id: "platforms",
    claude: () =>
      "Where does your audience actually live? Mark the platforms that matter.",
    field: "platformEmphasis" as keyof BrandContext,
    input: "platforms",
  },
  {
    id: "exampleBrands",
    claude: () =>
      "Any brands you look up to on social? I'll study how they sound.",
    field: "exampleBrands",
    placeholder: "e.g. @duolingo, @notion. Tell me what you like about them.",
    input: "textarea",
    optional: true,
  },
  {
    id: "neverSay",
    claude: () =>
      "Almost there. Anything we should absolutely never do? A line you don't want to cross.",
    field: "somethingToNeverSay",
    placeholder: "e.g. Never use emojis, never mention competitors",
    input: "textarea",
    optional: true,
  },
  {
    id: "brandUrls",
    claude: () =>
      "One last thing. If you have existing social profiles or a website, share the URLs and I'll read your past content. I can then match your existing voice exactly rather than starting from scratch.",
    field: null,
    placeholder: "https://instagram.com/yourbrand, https://yourbrand.com",
    input: "brand-urls",
    optional: true,
  },
  {
    id: "done",
    claude: () =>
      "That's everything I need. I've got a feel for you now. Let's make something beautiful.",
    field: null,
    input: "done",
  },
];

const TONE_OPTIONS = [
  "Professional & authoritative",
  "Warm & conversational",
  "Playful & witty",
  "Bold & provocative",
  "Minimal & understated",
  "Inspirational & uplifting",
  "Educational & informative",
  "Cheeky & self-aware",
];

const GOAL_OPTIONS = [
  "Drive website traffic",
  "Generate leads",
  "Build brand awareness",
  "Grow community",
  "Sell products directly",
  "Recruit talent",
  "Share thought leadership",
  "Entertain & engage",
];

interface Turn {
  role: "claude" | "user";
  content: React.ReactNode;
  plain?: string;
}

export function Onboarding({ onComplete }: { onComplete: () => void }) {
  const { brand, setBrand, markCompleted } = useOnboardingStore();
  const { apiKey } = useSettingsStore();
  const [qIndex, setQIndex] = useState(0);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [isTyping, setIsTyping] = useState(true);
  const [draft, setDraft] = useState("");
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const currentQ = QUESTIONS[qIndex];

  // Auto-scroll
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [turns, isTyping]);

  // Show Claude's typing indicator then the message
  useEffect(() => {
    if (qIndex >= QUESTIONS.length) return;

    setIsTyping(true);
    const t = setTimeout(() => {
      setTurns((prev) => [
        ...prev,
        {
          role: "claude",
          content: currentQ.claude(brand),
          plain: currentQ.claude(brand),
        },
      ]);
      setIsTyping(false);
    }, 900 + Math.min(currentQ.claude(brand).length * 8, 1200));

    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qIndex]);

  const recordAnswer = (plain: string, node?: React.ReactNode) => {
    setTurns((prev) => [
      ...prev,
      {
        role: "user",
        content: node || plain,
        plain,
      },
    ]);
    setDraft("");
  };

  const advance = (delay = 400) => {
    setTimeout(() => setQIndex((i) => i + 1), delay);
  };

  const handleTextSubmit = () => {
    const value = draft.trim();
    if (!value && !currentQ.optional) return;
    if (currentQ.field && value) {
      setBrand({ [currentQ.field]: value } as Partial<BrandContext>);
    }
    recordAnswer(value || "(skip)");
    advance();
  };

  const handleCommaSubmit = () => {
    const items = draft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (items.length === 0 && !currentQ.optional) return;
    if (currentQ.field) {
      setBrand({ [currentQ.field]: items } as Partial<BrandContext>);
    }
    recordAnswer(
      items.length ? items.join(", ") : "(skip)",
    );
    advance();
  };

  const handleSkip = () => {
    recordAnswer("(skip)");
    advance();
  };

  const handleTonePick = (tone: string) => {
    setBrand({ tonePersonality: tone });
    recordAnswer(tone);
    advance();
  };

  const handleGoalsSubmit = (goals: string[]) => {
    setBrand({ primaryGoals: goals });
    recordAnswer(goals.join(" · "));
    advance();
  };

  const handlePlatformsSubmit = (
    emphasis: Record<string, "primary" | "secondary" | "off">,
  ) => {
    setBrand({ platformEmphasis: emphasis });
    const primary = Object.entries(emphasis)
      .filter(([, v]) => v === "primary")
      .map(([k]) => k);
    recordAnswer(primary.length ? primary.join(" · ") : "All equal");
    advance();
  };

  const handleBrandUrlsSubmit = async () => {
    const urls = draft
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter((s) => s.startsWith("http"));

    if (urls.length === 0) {
      handleSkip();
      return;
    }

    recordAnswer(urls.join(", "));
    setIsAnalysing(true);
    setAnalysisStatus("Fetching your profiles...");

    try {
      if (apiKey) initClient(apiKey);

      const result = await analyseBrandUrls(urls, brand, async (prompt) => {
        setAnalysisStatus("Analysing your voice...");
        return await sendMessage(
          [{ id: "a1", role: "user", content: prompt, timestamp: Date.now() }],
          undefined,
          undefined,
          undefined,
        );
      });

      if (Object.keys(result.insights).length > 0) {
        setBrand(result.insights);
      }

      setTurns((prev) => [
        ...prev,
        { role: "claude", content: result.summary, plain: result.summary },
      ]);
    } catch {
      setTurns((prev) => [
        ...prev,
        { role: "claude", content: "Could not analyse the URLs, but no worries — I'll use what you've told me.", plain: "" },
      ]);
    } finally {
      setIsAnalysing(false);
      setAnalysisStatus("");
      advance(600);
    }
  };

  const handleFinish = () => {
    markCompleted();
    onComplete();
  };

  const isLast = qIndex >= QUESTIONS.length - 1;
  const progress = (qIndex / (QUESTIONS.length - 1)) * 100;

  return (
    <div className="fixed inset-0 z-40 flex flex-col">
      {/* Titlebar drag */}
      <div className="titlebar-drag h-10 flex-shrink-0" />

      {/* Top bar */}
      <div className="flex items-center justify-between px-8 pb-4 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-accent" />
          </div>
          <div>
            <p className="font-display-roman text-[18px] text-text-display leading-none">Claude</p>
            <p className="kicker mt-1" style={{ color: "var(--color-text-tertiary)" }}>In conversation</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-32 h-[2px] bg-bg-elevated rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-accent"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
            />
          </div>
        </div>
      </div>

      {/* Conversation */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-8 pb-8"
      >
        <div className="max-w-[640px] mx-auto space-y-4 pt-6">
          <AnimatePresence initial={false}>
            {turns.map((turn, i) => (
              <Bubble key={i} role={turn.role}>
                {turn.content}
              </Bubble>
            ))}
          </AnimatePresence>

          {isTyping && (
            <Bubble role="claude">
              <div className="flex items-center gap-1 py-1">
                <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary typing-dot" />
                <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary typing-dot" />
                <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary typing-dot" />
              </div>
            </Bubble>
          )}

          {/* Inline rich input based on current question */}
          {!isTyping && currentQ && (
            <motion.div
              key={`input-${currentQ.id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
              className="pt-2"
            >
              {currentQ.input === "greeting" && (
                <div className="flex justify-end">
                  <Button onClick={() => advance(100)}>
                    Let's do this
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}

              {currentQ.input === "tone-picker" && (
                <TonePicker onPick={handleTonePick} />
              )}

              {currentQ.input === "goal-picker" && (
                <GoalPicker
                  onSubmit={handleGoalsSubmit}
                  initial={brand.primaryGoals || []}
                />
              )}

              {currentQ.input === "platforms" && (
                <PlatformPicker
                  onSubmit={handlePlatformsSubmit}
                  initial={brand.platformEmphasis || {}}
                />
              )}

              {currentQ.input === "brand-urls" && isAnalysing && (
                <div className="flex items-center gap-3 text-text-tertiary text-sm">
                  <Loader2 className="w-4 h-4 animate-spin text-accent" />
                  {analysisStatus}
                </div>
              )}

              {currentQ.input === "done" && (
                <div className="flex justify-end">
                  <Button onClick={handleFinish}>
                    Take me in
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>

      {/* Text input bar — for text/textarea/comma-list/brand-urls questions */}
      {!isTyping &&
        !isAnalysing &&
        currentQ &&
        (currentQ.input === "text" ||
          currentQ.input === "textarea" ||
          currentQ.input === "comma-list" ||
          currentQ.input === "brand-urls") && (
          <div className="flex-shrink-0 px-8 pb-8">
            <div className="max-w-[640px] mx-auto">
              <div className="glass rounded-3xl p-3 flex items-end gap-2">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (currentQ.input === "comma-list") {
                        handleCommaSubmit();
                      } else if (currentQ.input === "brand-urls") {
                        handleBrandUrlsSubmit();
                      } else {
                        handleTextSubmit();
                      }
                    }
                  }}
                  rows={1}
                  placeholder={currentQ.placeholder || "Type your answer…"}
                  autoFocus
                  className="flex-1 bg-transparent text-[15px] text-text-primary placeholder:text-text-quaternary resize-none outline-none py-2.5 px-3 max-h-36 leading-relaxed"
                  onInput={(e) => {
                    const t = e.target as HTMLTextAreaElement;
                    t.style.height = "auto";
                    t.style.height = Math.min(t.scrollHeight, 144) + "px";
                  }}
                />

                {currentQ.optional && !draft.trim() && (
                  <button
                    onClick={handleSkip}
                    className="text-xs text-text-tertiary hover:text-text-secondary px-3 py-2 cursor-pointer transition-colors"
                  >
                    Skip
                  </button>
                )}

                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    if (currentQ.input === "comma-list") handleCommaSubmit();
                    else if (currentQ.input === "brand-urls") handleBrandUrlsSubmit();
                    else handleTextSubmit();
                  }}
                  disabled={!draft.trim() && !currentQ.optional}
                  className="w-10 h-10 rounded-2xl bg-accent text-bg-primary flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-opacity"
                  style={{ boxShadow: "0 0 24px var(--color-accent-glow)" }}
                >
                  <Send className="w-4 h-4" />
                </motion.button>
              </div>
              <p className="text-[11px] text-text-quaternary mt-2 text-center">
                {currentQ.input === "brand-urls"
                  ? "Paste URLs separated by commas or spaces"
                  : isLast
                  ? ""
                  : "Press Enter to send · Shift+Enter for a new line"}
              </p>
            </div>
          </div>
        )}
    </div>
  );
}

function Bubble({
  role,
  children,
}: {
  role: "claude" | "user";
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className={`w-full flex ${role === "user" ? "justify-end" : "justify-start"}`}
    >
      <div
        className={`max-w-[70%] px-[18px] py-[11px] text-[15.5px] leading-[1.45] tracking-[-0.003em] ${
          role === "claude"
            ? "bg-bg-elevated text-text-primary rounded-[22px] rounded-bl-[6px]"
            : "text-white rounded-[22px] rounded-br-[6px]"
        }`}
        style={{
          background:
            role === "user"
              ? "linear-gradient(180deg, #4AA09B 0%, #3C8985 100%)"
              : undefined,
          boxShadow:
            role === "user"
              ? "0 1px 2px rgba(0,0,0,0.12), 0 4px 16px -8px rgba(60, 137, 133, 0.5)"
              : "0 1px 2px rgba(0,0,0,0.12), 0 4px 16px -10px rgba(0,0,0,0.5)",
        }}
      >
        {children}
      </div>
    </motion.div>
  );
}

function TonePicker({ onPick }: { onPick: (tone: string) => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.2 }}
      className="grid grid-cols-2 gap-2.5 mt-2 ml-auto max-w-[85%]"
    >
      {TONE_OPTIONS.map((tone, i) => (
        <motion.button
          key={tone}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.03 }}
          whileHover={{ scale: 1.02, y: -1 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onPick(tone)}
          className="glass-subtle hover:bg-accent/10 rounded-2xl px-4 py-3 text-left text-sm text-text-primary transition-all cursor-pointer"
        >
          {tone}
        </motion.button>
      ))}
    </motion.div>
  );
}

function GoalPicker({
  onSubmit,
  initial,
}: {
  onSubmit: (goals: string[]) => void;
  initial: string[];
}) {
  const [selected, setSelected] = useState<string[]>(initial);
  const toggle = (g: string) =>
    setSelected((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g],
    );

  return (
    <div className="ml-auto max-w-[85%]">
      <div className="grid grid-cols-2 gap-2.5">
        {GOAL_OPTIONS.map((g, i) => {
          const active = selected.includes(g);
          return (
            <motion.button
              key={g}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => toggle(g)}
              className={`rounded-2xl px-4 py-3 text-left text-sm transition-all cursor-pointer flex items-center gap-2.5 ${
                active
                  ? "bg-accent/15 text-text-primary border border-accent/30"
                  : "glass-subtle text-text-primary hover:bg-accent/5"
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full border flex-shrink-0 flex items-center justify-center transition-colors ${
                  active
                    ? "bg-accent border-accent"
                    : "border-border-default"
                }`}
              >
                {active && <Check className="w-3 h-3 text-bg-primary" />}
              </div>
              {g}
            </motion.button>
          );
        })}
      </div>
      <div className="flex justify-end mt-4">
        <Button onClick={() => onSubmit(selected)} disabled={!selected.length}>
          Continue
          <ArrowRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}

function PlatformPicker({
  onSubmit,
  initial,
}: {
  onSubmit: (e: Record<string, "primary" | "secondary" | "off">) => void;
  initial: Record<string, "primary" | "secondary" | "off">;
}) {
  const [emphasis, setEmphasis] = useState<
    Record<string, "primary" | "secondary" | "off">
  >(initial);
  const set = (id: string, v: "primary" | "secondary" | "off") =>
    setEmphasis((e) => ({ ...e, [id]: v }));

  return (
    <div className="ml-auto max-w-[85%] space-y-2">
      {PLATFORM_LIST.map((p, i) => {
        const Icon = platformIcons[p.id];
        const current = emphasis[p.id] || "secondary";
        return (
          <motion.div
            key={p.id}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.05 }}
            className="glass-subtle rounded-2xl px-4 py-3 flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: `${p.color}18` }}
              >
                <Icon className="w-4 h-4" style={{ color: p.color }} />
              </div>
              <span className="text-sm text-text-primary">{p.name}</span>
            </div>
            <div className="flex gap-1">
              {(
                [
                  ["primary", "Main"],
                  ["secondary", "Sometimes"],
                  ["off", "Skip"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => set(p.id, val)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                    current === val
                      ? "bg-accent/20 text-accent"
                      : "text-text-tertiary hover:text-text-secondary"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </motion.div>
        );
      })}
      <div className="flex justify-end pt-3">
        <Button onClick={() => onSubmit(emphasis)}>
          Continue
          <ArrowRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}
