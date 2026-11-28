import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Link as LinkIcon, ExternalLink } from "lucide-react";
import {
  LinkedinIcon,
  FacebookIcon,
  TwitterIcon,
  InstagramIcon,
  TiktokIcon,
} from "@/components/ui/SocialIcons";
import type { ComponentType, SVGProps } from "react";
import { PLATFORM_LIST, type Platform } from "@/lib/platforms";
import { useAccountsStore } from "@/stores/accounts";
import { clearConnection } from "@/services/oauth";
import { Button } from "@/components/ui/Button";
import { ConnectModal } from "./ConnectModal";

const platformIcons: Record<Platform, ComponentType<SVGProps<SVGSVGElement>>> = {
  linkedin: LinkedinIcon,
  facebook: FacebookIcon,
  twitter: TwitterIcon,
  instagram: InstagramIcon,
  tiktok: TiktokIcon,
};

export function AccountsView() {
  const { accounts, removeAccount } = useAccountsStore();
  const [connectingPlatform, setConnectingPlatform] = useState<Platform | null>(
    null,
  );

  const getAccount = (platform: Platform) =>
    accounts.find((a) => a.platform === platform);

  const handleDisconnect = async (platform: Platform) => {
    removeAccount(platform);
    await clearConnection(platform);
  };

  return (
    <div className="h-full flex flex-col">
      {/* Title */}
      <div className="px-10 py-6 titlebar-drag flex-shrink-0">
        <div className="titlebar-no-drag max-w-3xl mx-auto">
          <h1 className="font-display text-[40px] text-text-primary leading-none mb-2">
            Your <em>accounts</em>
          </h1>
          <p className="text-[15px] text-text-secondary">
            Connect each platform once. We'll handle the rest.
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-10 pb-10">
        <div className="max-w-3xl mx-auto space-y-3">
          {PLATFORM_LIST.map((platform, i) => {
            const account = getAccount(platform.id);
            const Icon = platformIcons[platform.id];
            const connected = account?.connected;

            return (
              <motion.div
                key={platform.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className="glass rounded-3xl p-5 flex items-center gap-5"
              >
                {/* Platform avatar */}
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${platform.color}18` }}
                >
                  <Icon
                    className="w-6 h-6"
                    style={{ color: platform.color }}
                  />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2.5 mb-1">
                    <h3 className="font-display text-xl text-text-primary leading-none">
                      {platform.name}
                    </h3>
                    {connected && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-success">
                        <span className="w-1.5 h-1.5 rounded-full bg-success" />
                        Live
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-tertiary truncate">
                    {connected
                      ? `${account.name}${account.handle && account.handle !== account.name ? ` · ${account.handle}` : ""}`
                      : platform.schedulingNote}
                  </p>
                </div>

                {/* Action */}
                <div className="flex-shrink-0">
                  {connected ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDisconnect(platform.id)}
                    >
                      Disconnect
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setConnectingPlatform(platform.id)}
                    >
                      <LinkIcon className="w-3.5 h-3.5" />
                      Connect
                    </Button>
                  )}
                </div>
              </motion.div>
            );
          })}

          {/* Info card */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mt-10 px-6 py-5"
          >
            <h4 className="font-display text-lg text-text-primary mb-2">
              Bring-your-own developer app
            </h4>
            <p className="text-[13px] text-text-secondary leading-relaxed max-w-xl">
              Cicada uses your own developer credentials for each platform —
              no third-party backend sees your posts or tokens. The connect flow
              walks you through registering a free developer app on each
              platform (3–5 minutes). OAuth tokens live in your OS keychain.
            </p>
            <button
              onClick={() => {
                if (window.electronAPI) {
                  window.electronAPI.openExternal(
                    "https://developers.facebook.com/apps/",
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs text-accent hover:underline mt-3 cursor-pointer"
            >
              What's a developer app?
              <ExternalLink className="w-3 h-3" />
            </button>
          </motion.div>
        </div>
      </div>

      {connectingPlatform && (
        <ConnectModal
          platform={connectingPlatform}
          onClose={() => setConnectingPlatform(null)}
        />
      )}
    </div>
  );
}
