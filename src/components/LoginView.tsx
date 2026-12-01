import React, { useState } from 'react';
import {
  Building2,
  Globe,
  Lock,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api.ts';
import type { AuthUser, Language } from '../types.ts';

export function LoginView({
  lang,
  onToggleLang,
  onLoginSuccess,
}: {
  lang: Language;
  onToggleLang: () => void;
  onLoginSuccess: (user: AuthUser) => void;
}) {
  // Staff & Management Login state (empty by default, no prefilled credentials)
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffError, setStaffError] = useState('');

  // Patient Portal Login state
  const [patientEmail, setPatientEmail] = useState('');
  const [patientPassword, setPatientPassword] = useState('');
  const [patientLoading, setPatientLoading] = useState(false);
  const [patientError, setPatientError] = useState('');

  const [imgFailed, setImgFailed] = useState(false);

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError('');
    setStaffLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: staffEmail,
          password: staffPassword,
          portal: 'staff',
        }),
      });
      setAuthToken(data.token);
      onLoginSuccess(data.user);
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.toLowerCase().includes('patient accounts')) {
        setStaffError(
          lang === 'ar'
            ? 'حسابات المرضى تسجل الدخول من قسم "بوابة دخول المرضى" بالأسفل.'
            : msg
        );
      } else {
        setStaffError(
          lang === 'ar'
            ? 'بيانات الدخول غير صحيحة. يرجى التحقق من البريد الإلكتروني وكلمة المرور.'
            : msg || 'Invalid credentials'
        );
      }
    } finally {
      setStaffLoading(false);
    }
  };

  const handlePatientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPatientError('');
    setPatientLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: patientEmail,
          password: patientPassword,
          portal: 'patient',
        }),
      });
      setAuthToken(data.token);
      onLoginSuccess(data.user);
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.toLowerCase().includes('staff and management')) {
        setPatientError(
          lang === 'ar'
            ? 'حسابات الموظفين والإدارة تسجل الدخول من قسم "دخول الموظفين والإدارة" بالأعلى.'
            : msg
        );
      } else {
        setPatientError(
          lang === 'ar'
            ? 'بيانات الدخول غير صحيحة. يرجى التحقق من البريد الإلكتروني وكلمة المرور.'
            : msg || 'Invalid credentials'
        );
      }
    } finally {
      setPatientLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Architectural Clinic Showcase Column */}
      <div className="relative lg:w-[44%] min-h-[260px] lg:min-h-screen bg-slate-900 overflow-hidden shrink-0">
        {!imgFailed ? (
          <img
            src="/src/assets/images/khalid_clinic_reception_1796113298564.jpg"
            alt={lang === 'ar' ? 'استقبال عيادة خالد العنزي' : 'Khalid Clinic Reception'}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-teal-900 via-slate-900 to-slate-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/45 to-slate-900/20" />
        <div className="relative z-10 h-full flex flex-col justify-between p-8 lg:p-12 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-600 flex items-center justify-center">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold leading-tight">
                  {lang === 'ar' ? 'عيادة خالد العنزي' : 'Khalid Clinic'}
                </h1>
                <p className="text-xs text-slate-300">
                  {lang === 'ar'
                    ? 'النظام المتكامل للسجل الطبي الإلكتروني'
                    : 'Integrated Electronic Medical Records'}
                </p>
              </div>
            </div>
          </div>

          <div className="max-w-md space-y-3 mt-12 lg:mt-0">
            <h2 className="text-2xl lg:text-3xl font-semibold leading-snug text-balance">
              {lang === 'ar'
                ? 'رعاية طبية دقيقة تبدأ من سجل إلكتروني موحّد وآمن'
                : 'Precision clinical care powered by unified electronic medical records'}
            </h2>
            <p className="text-sm text-slate-200 leading-relaxed">
              {lang === 'ar'
                ? 'إدارة متكاملة للمرضى، المواعيد، قوائم الانتظار، المختبر، الوصفات الطبية، الفواتير، وبوابة المرضى في حفر الباطن.'
                : 'Unified scheduling, queue triage, clinical charting, lab diagnostics, prescriptions, billing, and patient portal in Hafar Al-Batin.'}
            </p>
            <div className="pt-2 flex items-center gap-3 text-xs text-slate-300">
              <span>{lang === 'ar' ? 'حفر الباطن' : 'Hafar Al-Batin'}</span>
              <span aria-hidden="true">·</span>
              <span>{lang === 'ar' ? 'عربي / English' : 'Arabic / English'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Dual Authentication Column (Top: Staff & Management | Bottom: Patient Portal) */}
      <div className="flex-1 flex flex-col justify-center px-6 py-8 sm:px-10 lg:px-14">
        <div className="w-full max-w-lg mx-auto space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {lang === 'ar' ? 'تسجيل الدخول إلى النظام' : 'Sign in to Khalid Clinic EMR'}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {lang === 'ar'
                  ? 'عيادة خالد العنزي · حفر الباطن'
                  : 'Khalid Clinic · Hafar Al-Batin'}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <Globe className="w-4 h-4 text-teal-700" />
              <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
            </button>
          </div>

          {/* 1. TOP SECTION: Staff & Management Login */}
          <form
            onSubmit={handleStaffSubmit}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-start gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-lg bg-teal-50 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-teal-700" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === 'ar' ? 'دخول الموظفين والإدارة' : 'Staff & Management Login'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === 'ar'
                    ? 'للمدير (المسؤول)، الطبيب، الممرض، وموظف الاستقبال'
                    : 'For System Admin, Physicians, Nurses, and Receptionists'}
                </p>
              </div>
            </div>

            {staffError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {staffError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                {lang === 'ar' ? 'البريد الإلكتروني الوظيفي' : 'Staff Email Address'}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  className="w-full ps-9 pe-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  placeholder="name@khalidclinic.sa"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                {lang === 'ar' ? 'كلمة المرور' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  className="w-full ps-9 pe-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  placeholder="••••••••"
                  dir="ltr"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={staffLoading}
              className="w-full py-2.5 px-4 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors"
            >
              {staffLoading
                ? lang === 'ar'
                  ? 'جاري التحقق والدخول...'
                  : 'Signing in...'
                : lang === 'ar'
                ? 'دخول الموظفين والإدارة'
                : 'Sign In to Staff Portal'}
            </button>
          </form>

          {/* 2. BOTTOM SECTION: Patient Portal Login */}
          <form
            onSubmit={handlePatientSubmit}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-start gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                <UserRound className="w-5 h-5 text-slate-700" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === 'ar' ? 'بوابة دخول المرضى' : 'Patient Portal Login'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === 'ar'
                    ? 'للدخول إلى ملفك الطبي الشخصي، مواعيدك، الوصفات، ونتائج التحاليل'
                    : 'Access your personal medical chart, appointments, prescriptions, and lab results'}
                </p>
              </div>
            </div>

            {patientError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {patientError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                {lang === 'ar' ? 'البريد الإلكتروني للمريض' : 'Patient Email Address'}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={patientEmail}
                  onChange={(e) => setPatientEmail(e.target.value)}
                  className="w-full ps-9 pe-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-700"
                  placeholder="patient@example.com"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                {lang === 'ar' ? 'كلمة المرور' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={patientPassword}
                  onChange={(e) => setPatientPassword(e.target.value)}
                  className="w-full ps-9 pe-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-700"
                  placeholder="••••••••"
                  dir="ltr"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={patientLoading}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors"
            >
              {patientLoading
                ? lang === 'ar'
                  ? 'جاري الدخول لبوابة المريض...'
                  : 'Signing in...'
                : lang === 'ar'
                ? 'دخول المريض إلى ملفه الطبي'
                : 'Sign In to Patient Portal'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
