import { BarChart3, History, LayoutDashboard, Library, Megaphone, MessageSquareHeart, Plug, Users } from "lucide-react";

export const ADMIN_SECTIONS = [
  { tab: "overview", label: "admin_tab_overview", icon: LayoutDashboard },
  { tab: "users", label: "admin_tab_users", icon: Users },
  { tab: "topics", label: "admin_tab_topics", icon: Library },
  { tab: "providers", label: "admin_tab_providers", icon: Plug },
  { tab: "audit", label: "admin_tab_audit", icon: History },
  { tab: "feedback", label: "admin_tab_feedback", icon: MessageSquareHeart },
  { tab: "usage", label: "admin_tab_usage", icon: BarChart3 },
  { tab: "notify", label: "admin_tab_notify", icon: Megaphone },
] as const;
export type AdminTab = (typeof ADMIN_SECTIONS)[number]["tab"];
