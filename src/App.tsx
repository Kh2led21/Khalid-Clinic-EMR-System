/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Header } from './components/Header.tsx';
import { LoginView } from './components/LoginView.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import {
  AuditLogsView,
  NotificationsView,
  SettingsView,
} from './components/views/AdminSystemView.tsx';
import { AnalyticsView } from './components/views/AnalyticsView.tsx';
import { AppointmentsView } from './components/views/AppointmentsView.tsx';
import { BillingView } from './components/views/BillingView.tsx';
import { ClinicQueueView } from './components/views/ClinicQueueView.tsx';
import {
  DiagnosesView,
  HistoryView,
  LabsView,
  MedicationsView,
  PrescriptionsView,
  ReferralsView,
  VisitsView,
  VitalsView,
} from './components/views/ClinicalOpsViews.tsx';
import { DashboardView } from './components/views/DashboardView.tsx';
import { DoctorsView, StaffView } from './components/views/DirectoryView.tsx';
import { EmrChartView } from './components/views/EmrChartView.tsx';
import { MedicalReportsView } from './components/views/MedicalReportsView.tsx';
import { PatientsView } from './components/views/PatientsView.tsx';
import { getAllowedSections } from './i18n.ts';
import { apiFetch, setAuthToken } from './lib/api.ts';
import type { AuthUser, Language, NavSection, NotificationItem } from './types.ts';

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const refreshUnread = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ notifications: NotificationItem[] }>('/api/notifications');
      const unread = (res.notifications || []).filter((n) => n.is_read === 0).length;
      setUnreadCount(unread);
    } catch {
      // ignore transient error
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void refreshUnread();
    } else {
      setUnreadCount(0);
    }
  }, [user, refreshUnread]);

  const handleToggleLang = () => {
    setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
  };

  const handleLoginSuccess = (loggedInUser: AuthUser) => {
    setUser(loggedInUser);
    setActiveSection('dashboard');
    setSelectedPatientId(loggedInUser.patientId ?? null);
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // proceed with client sign-out
    }
    setAuthToken(null);
    setUser(null);
    setActiveSection('dashboard');
    setSelectedPatientId(null);
  };

  const handleOpenEmr = (patientId: number) => {
    setSelectedPatientId(patientId);
    setActiveSection('emr');
  };

  const handleOpenMedicalReport = (patientId: number) => {
    setSelectedPatientId(patientId);
    setActiveSection('medical_reports');
  };

  if (!user) {
    return (
      <LoginView
        lang={lang}
        onToggleLang={handleToggleLang}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  const allowedSections = getAllowedSections(user.role, user.permissions);
  const effectiveSection: NavSection = allowedSections.includes(activeSection)
    ? activeSection
    : 'dashboard';

  const renderSection = () => {
    switch (effectiveSection) {
      case 'dashboard':
        return (
          <DashboardView
            user={user}
            lang={lang}
            onNavigate={setActiveSection}
            onOpenEmr={handleOpenEmr}
          />
        );
      case 'queue':
        return <ClinicQueueView user={user} lang={lang} onOpenEmr={handleOpenEmr} />;
      case 'patients':
        return <PatientsView user={user} lang={lang} onOpenEmr={handleOpenEmr} />;
      case 'appointments':
        return <AppointmentsView user={user} lang={lang} />;
      case 'emr':
        return (
          <EmrChartView
            user={user}
            lang={lang}
            selectedPatientId={selectedPatientId}
            onSelectPatient={setSelectedPatientId}
            onPrintReport={handleOpenMedicalReport}
          />
        );
      case 'visits':
        return <VisitsView user={user} lang={lang} />;
      case 'diagnoses':
        return <DiagnosesView user={user} lang={lang} />;
      case 'prescriptions':
        return <PrescriptionsView user={user} lang={lang} />;
      case 'medications':
        return <MedicationsView user={user} lang={lang} />;
      case 'labs':
        return <LabsView user={user} lang={lang} />;
      case 'vitals':
        return <VitalsView user={user} lang={lang} />;
      case 'history':
        return <HistoryView user={user} lang={lang} />;
      case 'medical_reports':
        return <MedicalReportsView lang={lang} initialPatientId={selectedPatientId} />;
      case 'referrals':
        return <ReferralsView user={user} lang={lang} />;
      case 'billing':
        return <BillingView user={user} lang={lang} />;
      case 'doctors':
        return <DoctorsView user={user} lang={lang} />;
      case 'staff':
        return <StaffView user={user} lang={lang} onManagePermissions={() => setActiveSection('settings')} />;
      case 'notifications':
        return <NotificationsView lang={lang} onNotificationsUpdated={refreshUnread} />;
      case 'analytics':
        return <AnalyticsView lang={lang} />;
      case 'audit_logs':
        return <AuditLogsView lang={lang} />;
      case 'settings':
        return <SettingsView lang={lang} />;
      default:
        return (
          <DashboardView
            user={user}
            lang={lang}
            onNavigate={setActiveSection}
            onOpenEmr={handleOpenEmr}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        user={user}
        lang={lang}
        activeSection={effectiveSection}
        onSelectSection={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        unreadCount={unreadCount}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          user={user}
          lang={lang}
          activeSection={effectiveSection}
          onToggleLang={handleToggleLang}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenNotifications={() => setActiveSection('notifications')}
          onLogout={() => void handleLogout()}
          unreadCount={unreadCount}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {renderSection()}
        </main>
      </div>
    </div>
  );
}
