import React from 'react';
import { Bell, Globe, LogOut, Menu } from 'lucide-react';
import { NAV_LABELS, ROLE_LABELS } from '../i18n.ts';
import type { AuthUser, Language, NavSection } from '../types.ts';

export function Header({
  user,
  lang,
  activeSection,
  onToggleLang,
  onOpenMobileMenu,
  onOpenNotifications,
  onLogout,
  unreadCount,
}: {
  user: AuthUser;
  lang: Language;
  activeSection: NavSection;
  onToggleLang: () => void;
  onOpenMobileMenu: () => void;
  onOpenNotifications: () => void;
  onLogout: () => void;
  unreadCount: number;
}) {
  const sectionTitle = lang === 'ar' ? NAV_LABELS[activeSection].ar : NAV_LABELS[activeSection].en;
  const userName = lang === 'ar' ? user.full_name_ar : user.full_name_en;
  const roleLabel = lang === 'ar' ? ROLE_LABELS[user.role].ar : ROLE_LABELS[user.role].en;

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 no-print">
      {/* Zone 1: Menu toggle + Section Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
            {sectionTitle}
          </h1>
          <p className="text-[11px] text-slate-500 hidden sm:block truncate">
            {lang === 'ar' ? 'عيادة خالد العنزي' : 'Khalid Clinic'} · {roleLabel}
          </p>
        </div>
      </div>

      {/* Zone 2 & 3: Language Switch, Notifications, User + Logout */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleLang}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Globe className="w-3.5 h-3.5 text-teal-700" />
          <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenNotifications}
          className="relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
          aria-label={lang === 'ar' ? 'الإشعارات' : 'Notifications'}
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-teal-700 text-white text-[10px] font-mono-num flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </button>

        <div className="hidden md:flex flex-col items-end text-end px-2">
          <span className="text-xs font-semibold text-slate-900 whitespace-nowrap">
            {userName}
          </span>
          <span className="text-[11px] text-slate-500 whitespace-nowrap">{user.email}</span>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{lang === 'ar' ? 'خروج' : 'Sign Out'}</span>
        </button>
      </div>
    </header>
  );
}
