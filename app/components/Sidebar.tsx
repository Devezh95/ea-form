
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
  Zap,
  ClipboardList,
  MessageCircle,
  BookOpen,
  Bot,
  Sparkles,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import LogoutButton from "./LogoutButton";

const navigationGroups = [
  {
    label: "РАБОЧЕЕ ПРОСТРАНСТВО",
    items: [
      {
        label: "Главная",
        icon: LayoutDashboard,
        href: "/",
        available: true,
      },
      {
        label: "Клиенты",
        icon: Users,
        href: "/clients",
        available: true,
      },
      {
        label: "Тренировки",
        icon: Dumbbell,
        href: "/workouts",
        available: true,
      },
    ],
  },
  {
    label: "ПЛАНИРОВАНИЕ",
    items: [
      {
        label: "Расписание",
        icon: CalendarDays,
        href: "/schedule",
        available: false,
      },
      {
        label: "Библиотека упражнений",
        icon: BookOpen,
        href: "/exercises",
        available: false,
      },
    ],
  },
  {
    label: "БИЗНЕС",
    items: [
      {
        label: "Финансы",
        icon: Wallet,
        href: "/finance",
        available: false,
      },
      {
        label: "Аналитика",
        icon: ChartNoAxesCombined,
        href: "/analytics",
        available: false,
      },
    ],
  },
];

export default function Sidebar() {
  const pathname = usePathname();

  const [trainerName, setTrainerName] = useState("Тренер");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadProfile() {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("id", user.id)
        .single();

      if (profile) {
        setTrainerName(profile.full_name || "Тренер");
        setAvatarUrl(profile.avatar_url || null);
      }

      setLoading(false);
    }

    loadProfile();
  }, []);

  const trainerInitial =
    trainerName.trim().charAt(0).toUpperCase() || "Т";

 

  return (
    <aside className="sidebar">
      {/* BRAND */}
      <Link href="/" className="brand">
        <span className="brand-mark">EA</span>
        <span className="brand-name">FORM</span>
        <small>YOUR FORM. YOUR RULES.</small>
      </Link>

      {/* MAIN NAVIGATION */}
      {navigationGroups.map((group) => (
        <div key={group.label}>
          <div className="sidebar-label">{group.label}</div>

          <nav className="navigation">
            {group.items.map((item) => {
              const Icon = item.icon;

              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

              if (!item.available) {
                return (
                  <div
                    key={item.href}
                    className="nav-item"
                    style={{
                      opacity: 0.45,
                      cursor: "not-allowed",
                    }}
                  >
                    <Icon size={19} />
                    <span>{item.label}</span>
                    <span className="ml-auto text-[9px]">
                      Скоро
                    </span>
                  </div>
                );
              }

              return (
                <Link
                  href={item.href}
                  key={item.href}
                  className={`nav-item ${isActive ? "active" : ""}`}
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      ))}

      {/* TOOLS */}
      <div className="sidebar-label tools-label">
        ИНСТРУМЕНТЫ
      </div>

      <nav className="navigation">
        <div
          className="nav-item"
          style={{ opacity: 0.45, cursor: "not-allowed" }}
        >
          <Bot size={19} />
          <span>AI Coach</span>
          <Sparkles size={14} />
        </div>

        <div
          className="nav-item"
          style={{ opacity: 0.45, cursor: "not-allowed" }}
        >
          <MessageCircle size={19} />
          <span>Сообщения</span>
          <span className="nav-badge">Скоро</span>
        </div>

        <div
          className="nav-item"
          style={{ opacity: 0.45, cursor: "not-allowed" }}
        >
          <ClipboardList size={19} />
          <span>Задачи</span>
          <span className="nav-badge">Скоро</span>
        </div>
      </nav>

      {/* TRAINER PROFILE */}
    {/* TRAINER PROFILE */}
<Link
  href="/settings/profile"
  className="profile !rounded-none !border-0 !bg-transparent !shadow-none"
  style={{
    padding: "14px 3px 0",
  }}
>
  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-violet-500/15 text-base font-semibold text-violet-300">
    {avatarUrl ? (
      <img
        src={avatarUrl}
        alt={trainerName}
        className="block h-full w-full rounded-full object-cover"
      />
    ) : (
      trainerInitial
    )}
  </div>

  <div className="profile-info">
    <strong className="!text-[14px]">
      {loading ? "Загрузка..." : trainerName}
    </strong>
    <span className="!text-[12px]">Личный профиль</span>
  </div>

  <Settings size={19} />
</Link>

      {/* LOGOUT */}
      <div className="mt-3 border-t border-white/10 pt-3">
        <LogoutButton />
      </div>

      {/* SPACER */}
      <div className="sidebar-spacer" />

      {/* PRO CARD */}
      <div className="pro-card">
        <div className="pro-card-icon">
          <Zap size={20} />
        </div>

        <strong>EA FORM PRO</strong>

        <p>
          Больше возможностей для управления фитнес-бизнесом.
        </p>

        <div className="pro-button">
          Скоро в EA FORM
          <ArrowUpRight size={14} />
        </div>
      </div>
    </aside>
  );
}
