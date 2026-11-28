import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ChevronRight,
  ChevronLeft,
  ExternalLink,
  Loader2,
  Check,
  AlertCircle,
  Copy,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/Button";
import type { Platform } from "@/lib/platforms";
import { PLATFORMS } from "@/lib/platforms";
import { OAUTH_CONFIGS } from "@/services/oauth-configs";
import { connectPlatform } from "@/services/oauth";
import { useAccountsStore } from "@/stores/accounts";
import { useOnboardingStore } from "@/stores/onboarding";
import {
  LinkedinIcon,
  FacebookIcon,
  TwitterIcon,
  InstagramIcon,
  TiktokIcon,
} from "@/components/ui/SocialIcons";
import type { ComponentType, SVGProps } from "react";

const platformIcons: Record<Platform, ComponentType<SVGProps<SVGSVGElement>>> = {
  linkedin: LinkedinIcon,
  facebook: FacebookIcon,
  twitter: TwitterIcon,
  instagram: InstagramIcon,
  tiktok: TiktokIcon,
};

interface ConnectModalProps {
  platform: Platform;
  onClose: () => void;
}

type Phase = "walkthrough" | "credentials" | "connecting" | "success" | "error";

export function ConnectModal({ platform, onClose }: ConnectModalProps) {
  const config = OAUTH_CONFIGS[platform];
  const platformMeta = PLATFORMS[platform];
  const Icon = platformIcons[platform];

  const [phase, setPhase] = useState<Phase>("walkthrough");
  const [step, setStep] = useState(0);
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [error, setError] = useState("");
  const [copiedRedirect, setCopiedRedirect] = useState(false);

  const { setAccount } = useAccountsStore();
  const websiteUrl = useOnboardingStore((s) => s.brand.websiteUrl);

  // Derive the redirect URI the same way the Electron main process does
  const redirectUri = (() => {
    const trimmed = (websiteUrl || "").trim();
    if (!trimmed) return "http://localhost:4873/callback";
    try {
      const u = new URL(trimmed);
      if (!/^https?:$/.test(u.protocol)) return "http://localhost:4873/callback";
      const protocol = u.hostname === "localhost" ? u.protocol : "https:";
      return `${protocol}//${u.host}/cicada-auth.html`;
    } catch {
      return "http://localhost:4873/callback";
    }
  })();
  const usingCustomDomain = redirectUri !== "http://localhost:4873/callback";

  const totalSteps = config.walkthrough.length;
  const currentStep = config.walkthrough[step];

  const handleOpenUrl = async (url: string) => {
    // Special marker: trigger "save cicada-auth.html" dialog instead of a URL
    if (url === "CICADA_AUTH_FILE") {
      if (window.electronAPI?.saveCicadaAuthFile) {
        await window.electronAPI.saveCicadaAuthFile();
      }
      return;
    }
    if (window.electronAPI) {
      window.electronAPI.openExternal(url);
    } else {
      window.open(url, "_blank");
    }
  };

  const handleCopyRedirect = async () => {
    await navigator.clipboard.writeText(redirectUri);
    setCopiedRedirect(true);
    setTimeout(() => setCopiedRedirect(false), 2000);
  };

  const handleConnect = async () => {
    setPhase("connecting");
    setError("");
    try {
      const profile = await connectPlatform(
        platform,
        {
          clientId: clientId.trim(),
          clientSecret: clientSecret.trim(),
        },
        websiteUrl,
      );
      setAccount({
        platform,
        name: profile.name,
        handle: profile.handle,
        avatar: profile.avatar,
        connected: true,
        tokenExpiry: Date.now() + 60 * 24 * 60 * 60 * 1000,
      });
      setPhase("success");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
      setPhase("error");
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-6"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
          onClick={(e) => e.stopPropagation()}
          className="w-[560px] max-h-[85vh] bg-bg-surface border border-border-subtle rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle flex-shrink-0">
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: `${platformMeta.color}15` }}
              >
                <Icon className="w-4 h-4" style={{ color: platformMeta.color }} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-text-primary">
                  Connect {platformMeta.name}
                </h2>
                {phase === "walkthrough" && (
                  <p className="text-xs text-text-tertiary">
                    Step {step + 1} of {totalSteps}
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-text-tertiary hover:text-text-secondary hover:bg-bg-hover transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto">
            <AnimatePresence mode="wait">
              {phase === "walkthrough" && (
                <motion.div
                  key={`walk-${step}`}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                  className="p-6"
                >
                  {/* Progress */}
                  <div className="flex gap-1 mb-5">
                    {Array.from({ length: totalSteps }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-1 flex-1 rounded-full transition-colors ${
                          i <= step ? "bg-accent" : "bg-bg-elevated"
                        }`}
                      />
                    ))}
                  </div>

                  <h3 className="text-lg font-semibold text-text-primary mb-2">
                    {currentStep.title}
                  </h3>
                  <div className="text-sm text-text-secondary leading-relaxed prose prose-invert prose-sm max-w-none [&_code]:bg-bg-elevated [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-accent [&_code]:text-xs [&_code]:font-mono [&_strong]:text-text-primary [&_a]:text-accent">
                    <ReactMarkdown>{currentStep.body}</ReactMarkdown>
                  </div>

                  {currentStep.action && (
                    <div className="mt-4">
                      <Button
                        variant="secondary"
                        onClick={() => handleOpenUrl(currentStep.action!.url)}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        {currentStep.action.label}
                      </Button>
                    </div>
                  )}

                  {/* Redirect URI helper — shown on steps that mention redirect/callback */}
                  {(currentStep.body.toLowerCase().includes("redirect") ||
                    currentStep.body.includes("localhost:4873") ||
                    currentStep.body.includes("cicada-auth")) && (
                    <div className="mt-4 space-y-2">
                      {usingCustomDomain ? (
                        <p className="text-[11px] text-text-tertiary">
                          Register this redirect URI (uses your brand's website):
                        </p>
                      ) : (
                        <p className="text-[11px] text-text-tertiary">
                          Register this redirect URI. <span className="text-amber">Tip: add your website in Settings → Brand to use a professional domain instead of localhost.</span>
                        </p>
                      )}
                      <div className="p-3 bg-bg-elevated border border-border-subtle rounded-lg flex items-center justify-between gap-3">
                        <code className="text-xs text-accent font-mono flex-1 truncate">
                          {redirectUri}
                        </code>
                      <button
                        onClick={handleCopyRedirect}
                        className="flex items-center gap-1 px-2 py-1 rounded text-xs text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors cursor-pointer"
                      >
                        {copiedRedirect ? (
                          <>
                            <Check className="w-3 h-3 text-success" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Copy
                          </>
                        )}
                      </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {phase === "credentials" && (
                <motion.div
                  key="creds"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className="p-6"
                >
                  <h3 className="text-lg font-semibold text-text-primary mb-2">
                    Paste your credentials
                  </h3>
                  <p className="text-sm text-text-secondary mb-5">
                    From the developer app you just created. Stored securely in your OS keychain.
                  </p>

                  <div className="space-y-4">
                    <div>
                      <label className="text-xs text-text-secondary mb-1.5 block font-medium">
                        {platform === "tiktok" ? "Client Key" : "Client ID / App ID"}
                      </label>
                      <input
                        type="text"
                        value={clientId}
                        onChange={(e) => setClientId(e.target.value)}
                        placeholder="Paste here"
                        className="w-full bg-bg-primary border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-tertiary outline-none focus:border-accent/50 font-mono"
                      />
                    </div>
                    {config.requiresClientSecret && (
                      <div>
                        <label className="text-xs text-text-secondary mb-1.5 block font-medium">
                          Client Secret / App Secret
                        </label>
                        <input
                          type="password"
                          value={clientSecret}
                          onChange={(e) => setClientSecret(e.target.value)}
                          placeholder="Paste here"
                          className="w-full bg-bg-primary border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-tertiary outline-none focus:border-accent/50 font-mono"
                        />
                      </div>
                    )}
                  </div>

                  <div className="mt-5 p-3 bg-accent/5 border border-accent/20 rounded-lg flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-accent flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-text-secondary leading-relaxed">
                      Next, a browser window will open so you can authorise Cicada on your {platformMeta.name} account. Come back to this app after you approve.
                    </p>
                  </div>
                </motion.div>
              )}

              {phase === "connecting" && (
                <motion.div
                  key="connecting"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="p-12 text-center"
                >
                  <Loader2 className="w-10 h-10 text-accent mx-auto animate-spin mb-4" />
                  <h3 className="text-base font-semibold text-text-primary mb-1">
                    Waiting for {platformMeta.name}
                  </h3>
                  <p className="text-sm text-text-tertiary">
                    Complete the login in your browser. We'll detect it automatically.
                  </p>
                </motion.div>
              )}

              {phase === "success" && (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 20 }}
                  className="p-12 text-center"
                >
                  <div className="w-14 h-14 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4">
                    <Check className="w-7 h-7 text-success" />
                  </div>
                  <h3 className="text-base font-semibold text-text-primary mb-1">
                    {platformMeta.name} connected!
                  </h3>
                  <p className="text-sm text-text-tertiary">
                    You can now schedule posts from Cicada.
                  </p>
                </motion.div>
              )}

              {phase === "error" && (
                <motion.div
                  key="error"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="p-6"
                >
                  <div className="w-12 h-12 rounded-full bg-error/10 flex items-center justify-center mx-auto mb-4">
                    <AlertCircle className="w-6 h-6 text-error" />
                  </div>
                  <h3 className="text-base font-semibold text-text-primary text-center mb-2">
                    Connection failed
                  </h3>
                  <p className="text-sm text-text-tertiary text-center mb-4 max-w-sm mx-auto">
                    Check your credentials and redirect URL, then try again.
                  </p>
                  <div className="p-3 bg-bg-elevated border border-border-subtle rounded-lg text-xs text-text-secondary font-mono max-h-32 overflow-y-auto">
                    {error}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-2 px-5 py-4 border-t border-border-subtle flex-shrink-0">
            {phase === "walkthrough" && (
              <>
                <Button
                  variant="ghost"
                  onClick={() => (step > 0 ? setStep(step - 1) : onClose())}
                  disabled={phase !== "walkthrough"}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  {step > 0 ? "Back" : "Cancel"}
                </Button>
                <Button
                  onClick={() => {
                    if (step < totalSteps - 1) {
                      setStep(step + 1);
                    } else {
                      setPhase("credentials");
                    }
                  }}
                >
                  {step < totalSteps - 1 ? "Next" : "I've done this"}
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </>
            )}

            {phase === "credentials" && (
              <>
                <Button
                  variant="ghost"
                  onClick={() => setPhase("walkthrough")}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Back
                </Button>
                <Button
                  onClick={handleConnect}
                  disabled={
                    !clientId.trim() ||
                    (config.requiresClientSecret && !clientSecret.trim())
                  }
                >
                  Authorise with {platformMeta.name}
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </>
            )}

            {phase === "connecting" && (
              <div className="w-full text-center">
                <Button variant="ghost" size="sm" onClick={onClose}>
                  Cancel
                </Button>
              </div>
            )}

            {phase === "success" && (
              <div className="w-full flex justify-end">
                <Button onClick={onClose}>Done</Button>
              </div>
            )}

            {phase === "error" && (
              <>
                <Button variant="ghost" onClick={onClose}>
                  Close
                </Button>
                <Button onClick={() => setPhase("credentials")}>
                  Try again
                </Button>
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
