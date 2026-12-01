import React from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  ClipboardList,
  CreditCard,
  FileHeart,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  History,
  LayoutDashboard,
  ListOrdered,
  Pill,
  Settings,
  ShieldAlert,
  Stethoscope,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { getAllowedSections, NAV_LABELS, ROLE_LABELS } from '../i18n.ts';
import type { AuthUser, Language, NavSection } from '../types.ts';

const SECTION_ICONS: Record<NavSection, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  queue: ListOrdered,
  patients: Users,
  appointments: Calendar,
  emr: FileHeart,
  visits: Stethoscope,
  diagnoses: ClipboardList,
  prescriptions: FileText,
  medications: Pill,
  labs: FlaskConical,
  vitals: Activity,
  history: History,
  medical_reports: FileSpreadsheet,
  referrals: Building2,
  billing: CreditCard,
  doctors: Stethoscope,
  staff: UserCog,
  notifications: Bell,
  analytics: BarChart3,
  audit_logs: ShieldAlert,
  settings: Settings,
};

export function Sidebar({
  user,
  lang,
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
  unreadCount,
}: {
  user: AuthUser;
  lang: Language;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  unreadCount: number;
}) {
  const allowed = getAllowedSections(user.role, user.permissions);

  const navContent = (
    <div className="flex flex-col h-full bg-white border-e border-slate-200 w-[264px]">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-teal-700 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 truncate">
              {lang === 'ar' ? 'عيادة خالد العنزي' : 'Khalid Clinic'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {lang === 'ar' ? ROLE_LABELS[user.role].ar : ROLE_LABELS[user.role].en}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {allowed.map((sec) => {
          const Icon = SECTION_ICONS[sec];
          const active = activeSection === sec;
          const label = lang === 'ar' ? NAV_LABELS[sec].ar : NAV_LABELS[sec].en;
          return (
            <button
              key={sec}
              type="button"
              onClick={() => {
                onSelectSection(sec);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-xs transition-colors ${
                active
                  ? 'bg-teal-50 text-teal-800 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-teal-700' : 'text-slate-400'
                  }`}
                />
                <span className="truncate whitespace-nowrap">{label}</span>
              </span>
              {sec === 'notifications' && unreadCount > 0 && (
                <span className="text-[11px] font-mono-num text-teal-700 font-semibold shrink-0">
                  {unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block shrink-0 no-print">{navContent}</aside>

      {/* Mobile overlay drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
