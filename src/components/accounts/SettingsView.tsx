import { useState, useEffect } from "react";
import {
  Check,
  Eye,
  EyeOff,
  Edit3,
  Sparkles,
  FolderOpen,
  User,
  Cpu,
  HardDrive,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useSettingsStore } from "@/stores/settings";
import { useOnboardingStore } from "@/stores/onboarding";
import { detectClaudeDesktop } from "@/services/claude-desktop";
import { Button } from "@/components/ui/Button";
import { BrandEditForm } from "./BrandEditForm";

interface SettingsViewProps {
  onOpenOnboarding?: () => void;
}

type Tab = "brand" | "ai" | "exports";

const TABS: { id: Tab; label: string; icon: typeof User }[] = [
  { id: "brand", label: "Brand Voice", icon: User },
  { id: "ai", label: "AI Setup", icon: Cpu },
  { id: "exports", label: "Exports", icon: HardDrive },
];

export function SettingsView({ onOpenOnboarding }: SettingsViewProps) {
  const { apiKey, model, exportDirectory, setApiKey, setModel, setExportDirectory } =
    useSettingsStore();
  const brand = useOnboardingStore((s) => s.brand);

  const [activeTab, setActiveTab] = useState<Tab>("brand");
  const [editingBrand, setEditingBrand] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [keyInput, setKeyInput] = useState(apiKey);
  const [saved, setSaved] = useState(false);
  const [claudeDesktopAvailable, setClaudeDesktopAvailable] = useState(false);

  useEffect(() => {
    detectClaudeDesktop().then(setClaudeDesktopAvailable);
  }, []);

  const handleSaveKey = () => {
    setApiKey(keyInput);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleSelectExportDir = async () => {
    if (window.electronAPI) {
      const dir = await window.electronAPI.selectDirectory();
      if (dir) setExportDirectory(dir);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Compact header */}
      <div className="px-10 pt-10 pb-0 titlebar-drag flex-none">
        <div className="flex items-end justify-between mb-6">
          <div className="titlebar-no-drag">
            <p className="kicker mb-2">Your preferences</p>
            <h1 className="font-display text-[52px] text-text-display leading-[0.94]">
              Settings
            </h1>
          </div>
        </div>

        {/* Tab bar */}
        <div className="titlebar-no-drag flex gap-1 border-b border-border-subtle">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-5 py-3 text-[13px] font-medium transition-all relative cursor-pointer ${
                  active
                    ? "text-text-primary"
                    : "text-text-tertiary hover:text-text-secondary"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
                {active && (
                  <motion.div
                    layoutId="tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-px bg-accent"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto px-10 py-8">
        <AnimatePresence mode="wait">
          {activeTab === "brand" && (
            <motion.div
              key="brand"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <AnimatePresence mode="wait">
                {editingBrand ? (
                  <BrandEditForm key="edit" onClose={() => setEditingBrand(false)} />
                ) : brand.businessName ? (
                  <motion.div
                    key="summary"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="glass rounded-[28px] p-8"
                  >
                    <div className="flex items-start justify-between gap-8 mb-6">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-text-tertiary mb-1.5">
                          Business
                        </p>
                        <h3 className="font-display text-4xl text-text-primary leading-none">
                          {brand.businessName}
                        </h3>
                        {brand.tagline && (
                          <p className="text-[14px] text-text-secondary mt-2 italic font-display">
                            "{brand.tagline}"
                          </p>
                        )}
                      </div>
                      <Button variant="secondary" onClick={() => setEditingBrand(true)}>
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                    </div>

                    <div className="grid grid-cols-3 gap-6 pt-6 border-t border-border-subtle">
                      <Stat label="Tone" value={brand.tonePersonality || "Not set"} />
                      <Stat label="Audience" value={brand.audienceDescription ? "Set" : "Not set"} />
                      <Stat label="Industry" value={brand.industry || "Not set"} />
                      <Stat
                        label="Goals"
                        value={brand.primaryGoals?.length ? `${brand.primaryGoals.length} set` : "None"}
                      />
                      <Stat
                        label="Hashtags"
                        value={brand.hashtags?.length ? `${brand.hashtags.length} saved` : "None"}
                      />
                      <Stat
                        label="Avoid words"
                        value={brand.wordsToAvoid?.length ? `${brand.wordsToAvoid.length} set` : "None"}
                      />
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="glass rounded-[28px] p-12 text-center"
                  >
                    <div className="w-14 h-14 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
                      <Sparkles className="w-6 h-6 text-accent" />
                    </div>
                    <h3 className="font-display text-3xl text-text-primary mb-2">
                      Teach me about your brand
                    </h3>
                    <p className="text-[14px] text-text-secondary max-w-sm mx-auto mb-6 leading-relaxed">
                      Spend a few minutes answering some questions so every caption
                      I write sounds like you.
                    </p>
                    <Button onClick={onOpenOnboarding}>
                      <Sparkles className="w-4 h-4" />
                      Start the setup
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {activeTab === "ai" && (
            <motion.div
              key="ai"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-3"
            >
              {/* Desktop + API key side by side */}
              <div className="grid grid-cols-2 gap-3">
                {/* Claude Desktop */}
                <div className="glass rounded-[28px] p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div
                      className={`w-2 h-2 rounded-full flex-none ${
                        claudeDesktopAvailable ? "bg-success" : "bg-text-quaternary"
                      }`}
                      style={{
                        boxShadow: claudeDesktopAvailable
                          ? "0 0 10px rgba(143, 188, 154, 0.5)"
                          : "none",
                      }}
                    />
                    <p className="font-display text-xl text-text-primary leading-none">
                      Claude Desktop
                    </p>
                  </div>
                  <p className="text-xs text-text-tertiary mb-4 leading-relaxed">
                    {claudeDesktopAvailable
                      ? "Detected. We'll use your local app."
                      : "Install Claude Desktop for a zero-config setup."}
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => detectClaudeDesktop().then(setClaudeDesktopAvailable)}
                  >
                    Refresh
                  </Button>
                </div>

                {/* API key */}
                <div className="glass rounded-[28px] p-6">
                  <div className="flex items-baseline justify-between mb-4">
                    <p className="font-display text-xl text-text-primary leading-none">
                      API Key
                    </p>
                    <a
                      href="https://console.anthropic.com/settings/keys"
                      onClick={(e) => {
                        if (window.electronAPI) {
                          e.preventDefault();
                          window.electronAPI.openExternal(
                            "https://console.anthropic.com/settings/keys",
                          );
                        }
                      }}
                      className="text-[11px] text-accent hover:underline cursor-pointer"
                    >
                      Get one →
                    </a>
                  </div>
                  <p className="text-xs text-text-tertiary mb-3">
                    Direct to the source. Fastest, most reliable.
                  </p>
                  <div className="flex gap-2">
                    <div className="flex-1 relative">
                      <input
                        type={showKey ? "text" : "password"}
                        value={keyInput}
                        onChange={(e) => setKeyInput(e.target.value)}
                        placeholder="sk-ant-…"
                        className="w-full bg-bg-primary/50 border border-border-subtle rounded-xl px-4 py-2.5 text-[13px] text-text-primary placeholder:text-text-quaternary outline-none focus:border-accent/40 font-mono"
                      />
                      <button
                        onClick={() => setShowKey(!showKey)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-text-tertiary hover:text-text-secondary cursor-pointer"
                      >
                        {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <Button onClick={handleSaveKey}>
                      {saved ? <Check className="w-4 h-4" /> : "Save"}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Model picker */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  {
                    id: "claude-sonnet-4-5-20250514" as const,
                    name: "Sonnet",
                    desc: "Everyday writing. Fast, warm, spot-on.",
                    tag: "Recommended",
                  },
                  {
                    id: "claude-opus-4-0-20250514" as const,
                    name: "Opus",
                    desc: "For your most important posts.",
                    tag: "Flagship",
                  },
                ].map((m) => (
                  <motion.button
                    key={m.id}
                    whileHover={{ y: -2 }}
                    onClick={() => setModel(m.id)}
                    className={`glass rounded-[28px] p-6 text-left transition-all cursor-pointer ${
                      model === m.id ? "ring-1 ring-accent/50" : ""
                    }`}
                  >
                    <div className="flex items-baseline justify-between mb-1.5">
                      <p className="font-display text-2xl text-text-primary leading-none">
                        {m.name}
                      </p>
                      <span
                        className={`text-[10px] uppercase tracking-wider font-medium ${
                          model === m.id ? "text-accent" : "text-text-quaternary"
                        }`}
                      >
                        {m.tag}
                      </span>
                    </div>
                    <p className="text-xs text-text-tertiary leading-relaxed">{m.desc}</p>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === "exports" && (
            <motion.div
              key="exports"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <div className="glass rounded-[28px] p-8">
                <div className="flex items-center gap-4 mb-5">
                  <div className="w-11 h-11 rounded-2xl bg-accent/10 flex items-center justify-center">
                    <FolderOpen className="w-5 h-5 text-accent" strokeWidth={1.5} />
                  </div>
                  <div>
                    <p className="font-display text-xl text-text-primary leading-none mb-1">
                      Export folder
                    </p>
                    <p className="text-xs text-text-tertiary">
                      {exportDirectory || "Not yet chosen"}
                    </p>
                  </div>
                </div>
                <p className="text-[13px] text-text-secondary leading-relaxed mb-5 max-w-md">
                  For Instagram and TikTok, Cicada prepares ready-to-post folders
                  containing your media and captions.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={exportDirectory}
                    readOnly
                    placeholder="Choose a folder…"
                    className="flex-1 bg-bg-primary/50 border border-border-subtle rounded-xl px-4 py-2.5 text-[13px] text-text-secondary placeholder:text-text-quaternary outline-none font-mono"
                  />
                  <Button variant="secondary" onClick={handleSelectExportDir}>
                    Browse
                  </Button>
                </div>
              </div>

              <p className="text-[11px] text-text-quaternary font-mono mt-6">
                v1.0.0 · Everything lives locally on your Mac
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-text-quaternary mb-1.5">
        {label}
      </p>
      <p className="text-sm text-text-primary truncate">{value}</p>
    </div>
  );
}
