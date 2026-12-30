
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  Dumbbell,
  Wallet,
  ChartNoAxesCombined,
  Settings,
  ArrowUpRight,
  MoreHorizontal,
  Zap,
  ClipboardList,
  MessageCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import LogoutButton from "./LogoutButton";
import styles from "./Sidebar.module.css";

const navigation = [
  { label: "Главная", icon: LayoutDashboard, href: "/" },
  { label: "Клиенты", icon: Users, href: "/clients" },
  { label: "Расписание", icon: CalendarDays, href: "/schedule" },
  { label: "Тренировки", icon: Dumbbell, href: "/workouts" },
  { label: "Финансы", icon: Wallet, href: "/finance" },
  { label: "Аналитика", icon: ChartNoAxesCombined, href: "/analytics" },
];

export default function Sidebar() {
  const pathname = usePathname();

  const [trainerName, setTrainerName] = useState("Тренер");

  useEffect(() => {
    async function loadProfile() {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .single();

      if (profile?.full_name) {
        setTrainerName(profile.full_name);
      }
    }

    loadProfile();
  }, []);

  const trainerInitial =
    trainerName.trim().charAt(0).toUpperCase() || "Т";

  return (
    <aside className="sidebar">
      <Link href="/" className="brand">
        <span className="brand-mark">EA</span>
        <span className="brand-name">FORM</span>
        <small>YOUR FORM. YOUR RULES.</small>
      </Link>

      <div className="sidebar-label">WORKSPACE</div>

      <nav className="navigation">
        {navigation.map((item) => {
          const Icon = item.icon;

          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href ||
                pathname.startsWith(`${item.href}/`);

          return (
            <Link
              href={item.href}
              key={item.label}
              className={`nav-item ${isActive ? "active" : ""}`}
            >
              <Icon size={19} />
              <span>{item.label}</span>
              {isActive && <span className="active-indicator" />}
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-label tools-label">TOOLS</div>

      <nav className="navigation">
        <a href="#" className="nav-item">
          <MessageCircle size={19} />
          <span>Сообщения</span>
          <span className="nav-badge">3</span>
        </a>

        <a href="#" className="nav-item">
          <ClipboardList size={19} />
          <span>Задачи</span>
        </a>

        <a href="#" className="nav-item">
          <Settings size={19} />
          <span>Настройки</span>
        </a>
      </nav>

      <div className="sidebar-spacer" />

      <div className="pro-card">
        <div className="pro-card-icon">
          <Zap size={20} />
        </div>
        <strong>EA FORM PRO</strong>
        <p>Больше возможностей для вашего фитнес-бизнеса</p>
        <button className="pro-button">
          Узнать больше <ArrowUpRight size={14} />
        </button>
      </div>

      <div className="profile">
        <div className="profile-avatar">{trainerInitial}</div>

        <div className="profile-info">
          <strong>{trainerName}</strong>
          <span>Персональный тренер</span>
        </div>

        <MoreHorizontal size={19} />
      </div>

      <div className="sidebar-logout">
        <LogoutButton />
      </div>
    </aside>
  );
}
