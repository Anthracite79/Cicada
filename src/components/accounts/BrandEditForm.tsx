import { useState } from "react";
import { motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { useOnboardingStore, type BrandContext } from "@/stores/onboarding";
import { Button } from "@/components/ui/Button";
import { PLATFORM_LIST } from "@/lib/platforms";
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

interface BrandEditFormProps {
  onClose: () => void;
}

export function BrandEditForm({ onClose }: BrandEditFormProps) {
  const { brand, setBrand } = useOnboardingStore();
  const [draft, setDraft] = useState<Partial<BrandContext>>({ ...brand });
  const [saved, setSaved] = useState(false);

  const update = <K extends keyof BrandContext>(key: K, value: BrandContext[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    setBrand(draft);
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 800);
  };

  const toggleGoal = (goal: string) => {
    const goals = draft.primaryGoals ?? [];
    update(
      "primaryGoals",
      goals.includes(goal) ? goals.filter((g) => g !== goal) : [...goals, goal],
    );
  };

  const cyclePlatform = (id: string) => {
    const current = draft.platformEmphasis?.[id] ?? "off";
    const next =
      current === "primary" ? "secondary" : current === "secondary" ? "off" : "primary";
    update("platformEmphasis", { ...(draft.platformEmphasis ?? {}), [id]: next });
  };

  const platformColor = (state: string) => {
    if (state === "primary") return "ring-1 ring-accent/60 bg-accent/10 text-text-primary";
    if (state === "secondary") return "ring-1 ring-border-default bg-bg-elevated text-text-secondary";
    return "text-text-quaternary";
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      {/* Identity */}
      <Section title="Identity">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Business name">
            <input
              value={draft.businessName ?? ""}
              onChange={(e) => update("businessName", e.target.value)}
              className={inputCls}
              placeholder="Acme Coffee Roasters"
            />
          </Field>
          <Field label="Industry">
            <input
              value={draft.industry ?? ""}
              onChange={(e) => update("industry", e.target.value)}
              className={inputCls}
              placeholder="Speciality coffee roasting"
            />
          </Field>
        </div>
        <Field label="Tagline">
          <input
            value={draft.tagline ?? ""}
            onChange={(e) => update("tagline", e.target.value)}
            className={inputCls}
            placeholder="Slow-roasted beans from independent farms"
          />
        </Field>
        <Field label="Website">
          <input
            value={draft.websiteUrl ?? ""}
            onChange={(e) => update("websiteUrl", e.target.value)}
            className={inputCls}
            placeholder="https://yourbrand.com"
          />
        </Field>
      </Section>

      {/* Audience */}
      <Section title="Audience">
        <Field label="Ideal customer">
          <textarea
            value={draft.audienceDescription ?? ""}
            onChange={(e) => update("audienceDescription", e.target.value)}
            className={`${inputCls} resize-none h-20`}
            placeholder="Age, location, interests, habits..."
          />
        </Field>
      </Section>

      {/* Voice */}
      <Section title="Voice">
        <Field label="Tone">
          <div className="flex flex-wrap gap-2">
            {TONE_OPTIONS.map((t) => (
              <button
                key={t}
                onClick={() => update("tonePersonality", t)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  draft.tonePersonality === t
                    ? "ring-1 ring-accent/60 bg-accent/10 text-text-primary"
                    : "ring-1 ring-border-subtle text-text-tertiary hover:text-text-secondary"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Voice notes">
          <textarea
            value={draft.tonePersonalityNotes ?? ""}
            onChange={(e) => update("tonePersonalityNotes", e.target.value)}
            className={`${inputCls} resize-none h-16`}
            placeholder="Quirks, rules, things you say a lot..."
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Words to avoid">
            <input
              value={(draft.wordsToAvoid ?? []).join(", ")}
              onChange={(e) =>
                update(
                  "wordsToAvoid",
                  e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                )
              }
              className={inputCls}
              placeholder="synergy, leverage, disrupt"
            />
          </Field>
          <Field label="Never say">
            <input
              value={draft.somethingToNeverSay ?? ""}
              onChange={(e) => update("somethingToNeverSay", e.target.value)}
              className={inputCls}
              placeholder="Never mention competitors"
            />
          </Field>
        </div>
      </Section>

      {/* Strategy */}
      <Section title="Strategy">
        <Field label="Goals">
          <div className="flex flex-wrap gap-2">
            {GOAL_OPTIONS.map((g) => {
              const active = (draft.primaryGoals ?? []).includes(g);
              return (
                <button
                  key={g}
                  onClick={() => toggleGoal(g)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "ring-1 ring-accent/60 bg-accent/10 text-text-primary"
                      : "ring-1 ring-border-subtle text-text-tertiary hover:text-text-secondary"
                  }`}
                >
                  {active && <Check className="w-3 h-3 inline mr-1" />}
                  {g}
                </button>
              );
            })}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Hashtags">
            <input
              value={(draft.hashtags ?? []).join(", ")}
              onChange={(e) =>
                update(
                  "hashtags",
                  e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                )
              }
              className={inputCls}
              placeholder="specialitycoffee, ukcoffee"
            />
          </Field>
          <Field label="Default CTA">
            <input
              value={draft.defaultCta ?? ""}
              onChange={(e) => update("defaultCta", e.target.value)}
              className={inputCls}
              placeholder="Shop now, link in bio"
            />
          </Field>
        </div>
      </Section>

      {/* Platforms */}
      <Section title="Platforms">
        <div className="flex gap-3 flex-wrap">
          {PLATFORM_LIST.map((p) => {
            const Icon = platformIcons[p.id];
            const state = draft.platformEmphasis?.[p.id] ?? "off";
            return (
              <button
                key={p.id}
                onClick={() => cyclePlatform(p.id)}
                title="Click to cycle: primary → secondary → off"
                className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-medium transition-all cursor-pointer ${platformColor(state)}`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" />}
                {p.name}
                {state !== "off" && (
                  <span className="text-[10px] opacity-60">{state}</span>
                )}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-text-quaternary mt-2">Click to cycle: primary, secondary, off</p>
      </Section>

      {/* Actions */}
      <div className="flex gap-2 pt-2">
        <Button onClick={handleSave}>
          {saved ? <Check className="w-4 h-4" /> : "Save changes"}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          <X className="w-4 h-4" />
          Cancel
        </Button>
      </div>
    </motion.div>
  );
}

const inputCls =
  "w-full bg-bg-primary/50 border border-border-subtle rounded-xl px-4 py-2.5 text-[13px] text-text-primary placeholder:text-text-quaternary outline-none focus:border-accent/40";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass rounded-[24px] p-6 space-y-4">
      <p className="kicker">{title}</p>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-text-quaternary mb-2">{label}</p>
      {children}
    </div>
  );
}
