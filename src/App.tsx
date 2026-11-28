import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sidebar, type View } from "@/components/layout/Sidebar";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { ComposerPanel } from "@/components/composer/ComposerPanel";
import { CalendarView } from "@/components/calendar/CalendarView";
import { AccountsView } from "@/components/accounts/AccountsView";
import { SettingsView } from "@/components/accounts/SettingsView";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { ScheduleModal } from "@/components/composer/ScheduleModal";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { DropZone } from "@/components/media/DropZone";
import { QueueStrip } from "@/components/media/QueueStrip";
import { useChatStore } from "@/stores/chat";
import { useOnboardingStore } from "@/stores/onboarding";
import { useQueueStore } from "@/stores/queue";
import type { PostBundle } from "@/stores/posts";
import { startScheduler, stopScheduler } from "@/services/scheduler";

export default function App() {
  useEffect(() => {
    startScheduler();
    return () => stopScheduler();
  }, []);

  const [activeView, setActiveView] = useState<View>("compose");
  const [schedulingBundle, setSchedulingBundle] = useState<PostBundle | null>(
    null,
  );
  const [showOnboarding, setShowOnboarding] = useState(false);
  const clearChat = useChatStore((s) => s.clearChat);
  const clearQueue = useQueueStore((s) => s.clear);
  const onboardingComplete = useOnboardingStore((s) => s.completed);

  const handleNewPost = () => {
    clearChat();
    clearQueue();
    setActiveView("compose");
  };

  const shouldShowOnboarding = !onboardingComplete || showOnboarding;

  if (shouldShowOnboarding) {
    return <Onboarding onComplete={() => setShowOnboarding(false)} />;
  }

  return (
    <DropZone>
      <div className="h-screen flex">
        <Sidebar
          activeView={activeView}
          onViewChange={setActiveView}
          onNewPost={handleNewPost}
        />

        <main className="flex-1 flex overflow-hidden">
          <AnimatePresence mode="wait">
            {activeView === "compose" && (
              <motion.div
                key="compose"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex-1 flex flex-col"
              >
                <QueueStrip />
                <div className="flex-1 flex overflow-hidden">
                  <div className="flex-1 flex flex-col border-r border-border-subtle">
                    <div className="titlebar-drag h-12 flex items-end px-6 pb-3 flex-shrink-0">
                      <span className="titlebar-no-drag text-[11px] text-text-tertiary font-medium uppercase tracking-wider">
                        Conversation
                      </span>
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <ChatPanel onCaptionsGenerated={() => {}} />
                    </div>
                  </div>

                  <div className="w-[440px] flex-shrink-0 flex flex-col">
                    <div className="titlebar-drag h-12 flex items-end px-6 pb-3 flex-shrink-0">
                      <span className="titlebar-no-drag text-[11px] text-text-tertiary font-medium uppercase tracking-wider">
                        Previews
                      </span>
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <ComposerPanel
                        onSchedule={(bundle) => setSchedulingBundle(bundle)}
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeView === "calendar" && (
              <motion.div
                key="calendar"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex-1 relative"
              >
                <CalendarView />
              </motion.div>
            )}

            {activeView === "dashboard" && (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex-1"
              >
                <DashboardView />
              </motion.div>
            )}

            {activeView === "accounts" && (
              <motion.div
                key="accounts"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex-1"
              >
                <AccountsView />
              </motion.div>
            )}

            {activeView === "settings" && (
              <motion.div
                key="settings"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex-1"
              >
                <SettingsView onOpenOnboarding={() => setShowOnboarding(true)} />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {schedulingBundle && (
          <ScheduleModal
            bundle={schedulingBundle}
            onClose={() => setSchedulingBundle(null)}
          />
        )}
      </div>
    </DropZone>
  );
}
