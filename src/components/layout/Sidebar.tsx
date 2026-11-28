import {
  MessageCircle,
  Calendar,
  Users,
  Settings,
  Plus,
  BarChart2,
} from "lucide-react";
import { motion } from "framer-motion";

export type View = "compose" | "calendar" | "dashboard" | "accounts" | "settings";

interface SidebarProps {
  activeView: View;
  onViewChange: (view: View) => void;
  onNewPost: () => void;
}

const navItems: { id: View; label: string; icon: typeof MessageCircle }[] = [
  { id: "compose", label: "Compose", icon: MessageCircle },
  { id: "calendar", label: "Calendar", icon: Calendar },
  { id: "dashboard", label: "Dashboard", icon: BarChart2 },
  { id: "accounts", label: "Accounts", icon: Users },
  { id: "settings", label: "Settings", icon: Settings },
];

export function Sidebar({ activeView, onViewChange, onNewPost }: SidebarProps) {
  return (
    <div className="w-[72px] h-full flex flex-col items-center py-5 gap-1 relative z-10">
      {/* Titlebar spacer */}
      <div className="titlebar-drag h-8 w-full" />

      {/* Wordmark — serif initial */}
      <div className="mb-5 flex items-center justify-center w-10 h-10 rounded-2xl bg-accent/15">
        <span className="font-display text-xl text-accent italic">P</span>
      </div>

      {/* New post */}
      <motion.button
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.92 }}
        onClick={onNewPost}
        title="New post"
        className="w-10 h-10 rounded-2xl bg-accent text-bg-primary flex items-center justify-center mb-5 cursor-pointer"
        style={{ boxShadow: "0 0 24px rgba(60, 137, 133, 0.35)" }}
      >
        <Plus className="w-4.5 h-4.5" />
      </motion.button>

      <nav className="flex flex-col gap-1.5 flex-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <motion.button
              key={item.id}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onViewChange(item.id)}
              className={`
                w-10 h-10 rounded-2xl flex items-center justify-center
                transition-all duration-200 relative cursor-pointer
                ${
                  isActive
                    ? "bg-bg-elevated text-text-primary"
                    : "text-text-tertiary hover:text-text-secondary hover:bg-bg-hover"
                }
              `}
              title={item.label}
            >
              {isActive && (
                <motion.div
                  layoutId="sidebar-indicator"
                  className="absolute -left-1 w-[3px] h-5 bg-accent rounded-r-full"
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                />
              )}
              <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
            </motion.button>
          );
        })}
      </nav>
    </div>
  );
}
