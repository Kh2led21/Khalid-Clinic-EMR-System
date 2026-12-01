import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Calendar,
  CreditCard,
  FileHeart,
  FlaskConical,
  Stethoscope,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { hasSectionAccess } from '../../i18n.ts';
import { apiFetch } from '../../lib/api.ts';
import type { AuthUser, Language, NavSection } from '../../types.ts';
import { StatusTag } from '../UiPrimitives.tsx';

export function DashboardView({
  user,
  lang,
  onNavigate,
  onOpenEmr,
}: {
  user: AuthUser;
  lang: Language;
  onNavigate: (sec: NavSection) => void;
  onOpenEmr: (patientId: number) => void;
}) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [portraitErr, setPortraitErr] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch('/api/dashboard/summary')
      .then((res: any) => {
        if (active) setData(res);
      })
      .catch((e: Error) => {
        if (active) setErr(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (err || !data) {
    return (
      <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
        {err || (lang === 'ar' ? 'تعذر تحميل بيانات لوحة التحكم' : 'Failed to load dashboard')}
      </div>
    );
  }

  // PATIENT PORTAL DASHBOARD
  if (user.role === 'patient') {
    const p = data.patient;
    const vitals = data.latestVitals;
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-500">
              {lang === 'ar' ? 'بوابة المريض الإلكترونية' : 'Patient Health Portal'} ·{' '}
              <span className="font-mono-num text-teal-700 font-semibold">{p?.mrn}</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              {lang === 'ar' ? `مرحباً، ${p?.full_name_ar}` : `Welcome, ${p?.full_name_en}`}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-1">
              <span>{lang === 'ar' ? `فصيلة الدم: ${p?.blood_type}` : `Blood: ${p?.blood_type}`}</span>
              <span aria-hidden="true">·</span>
              <span>{lang === 'ar' ? `الهوية: ${p?.national_id}` : `ID: ${p?.national_id}`}</span>
              <span aria-hidden="true">·</span>
              <span>{p?.insurance_provider || (lang === 'ar' ? 'دفع مباشر' : 'Self Pay')}</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              {lang === 'ar' ? 'طلب حجز موعد' : 'Book Appointment'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('emr')}
              className="px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap"
            >
              {lang === 'ar' ? 'سجلي الطبي' : 'My Medical Record'}
            </button>
          </div>
        </div>

        {/* Patient KPI Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label={lang === 'ar' ? 'مواعيدي' : 'My Appointments'}
            value={String(data.stats.appointmentsCount)}
            icon={<Calendar className="w-4 h-4 text-teal-700" />}
            onClick={() => onNavigate('appointments')}
          />
          <StatCard
            label={lang === 'ar' ? 'الوصفات النشطة' : 'Active Prescriptions'}
            value={String(data.stats.activePrescriptions)}
            icon={<FileHeart className="w-4 h-4 text-teal-700" />}
            onClick={() => onNavigate('prescriptions')}
          />
          <StatCard
            label={lang === 'ar' ? 'نتائج المختبر الجاهزة' : 'Lab Results Ready'}
            value={String(data.stats.completedLabs)}
            icon={<FlaskConical className="w-4 h-4 text-teal-700" />}
            onClick={() => onNavigate('labs')}
          />
          <StatCard
            label={lang === 'ar' ? 'الرصيد المستحق (ر.س)' : 'Balance Due (SAR)'}
            value={Number(data.stats.unpaidBalance).toFixed(0)}
            icon={<CreditCard className="w-4 h-4 text-teal-700" />}
            onClick={() => onNavigate('billing')}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Upcoming Appointments */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'ar' ? 'مواعيدي القادمة والسابقة' : 'My Appointments'}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-xs text-teal-700 hover:underline font-medium"
              >
                {lang === 'ar' ? 'عرض الكل' : 'View all'}
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {data.upcomingAppointments.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  {lang === 'ar' ? 'لا توجد مواعيد مسجلة حالياً' : 'No appointments scheduled'}
                </p>
              ) : (
                data.upcomingAppointments.map((a: any) => (
                  <div key={a.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {lang === 'ar' ? a.doctor_name_ar : a.doctor_name_en}
                      </div>
                      <div className="text-xs text-slate-500 font-mono-num mt-0.5">
                        {a.appointment_date} · {a.appointment_time} ·{' '}
                        {lang === 'ar' ? a.specialty_ar : a.specialty_en}
                      </div>
                    </div>
                    <StatusTag status={a.status} lang={lang} />
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Latest Vitals Snapshot */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === 'ar' ? 'آخر قراءة للعلامات الحيوية' : 'Latest Vital Signs'}
            </h3>
            {vitals ? (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <VitalMini label={lang === 'ar' ? 'ضغط الدم' : 'Blood Pressure'} value={`${vitals.systolic_bp}/${vitals.diastolic_bp}`} unit="mmHg" />
                <VitalMini label={lang === 'ar' ? 'النبض' : 'Heart Rate'} value={`${vitals.heart_rate}`} unit="bpm" />
                <VitalMini label={lang === 'ar' ? 'الحرارة' : 'Temp'} value={`${vitals.temperature}`} unit="°C" />
                <VitalMini label={lang === 'ar' ? 'الأكسجين' : 'SpO2'} value={`${vitals.oxygen_saturation}`} unit="%" />
                <VitalMini label={lang === 'ar' ? 'الوزن' : 'Weight'} value={`${vitals.weight_kg}`} unit="kg" />
                <VitalMini label={lang === 'ar' ? 'مؤشر الكتلة' : 'BMI'} value={`${vitals.bmi}`} unit="kg/m²" />
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-6 text-center">
                {lang === 'ar' ? 'لا توجد قياسات مسجلة بعد' : 'No vitals recorded yet'}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // CLINICAL STAFF / ADMIN / DOCTOR / RECEPTIONIST DASHBOARD
  const s = data.stats;
  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={lang === 'ar' ? 'إجمالي المرضى المسجلين' : 'Registered Patients'}
          value={String(s.totalPatients)}
          icon={<Users className="w-4 h-4 text-teal-700" />}
          onClick={() => onNavigate('patients')}
        />
        <StatCard
          label={lang === 'ar' ? 'مواعيد اليوم' : "Today's Appointments"}
          value={String(s.todayAppointments)}
          icon={<Calendar className="w-4 h-4 text-teal-700" />}
          onClick={() => onNavigate('appointments')}
        />
        <StatCard
          label={lang === 'ar' ? 'في قائمة الانتظار / الكشف' : 'Waiting & In-Consult'}
          value={`${s.waitingCount} / ${s.inConsultationCount}`}
          icon={<Activity className="w-4 h-4 text-teal-700" />}
          onClick={() => onNavigate('queue')}
        />
        <StatCard
          label={
            !hasSectionAccess(user, 'billing')
              ? lang === 'ar'
                ? 'تحاليل بانتظار النتيجة'
                : 'Pending Lab Orders'
              : lang === 'ar'
              ? 'إجمالي التحصيل (ر.س)'
              : 'Collected Revenue (SAR)'
          }
          value={
            !hasSectionAccess(user, 'billing')
              ? String(s.pendingLabs)
              : Number(s.totalRevenue).toLocaleString('en-US')
          }
          icon={
            !hasSectionAccess(user, 'billing') ? (
              <FlaskConical className="w-4 h-4 text-teal-700" />
            ) : (
              <CreditCard className="w-4 h-4 text-teal-700" />
            )
          }
          onClick={() =>
            onNavigate(hasSectionAccess(user, 'billing') ? 'billing' : 'labs')
          }
        />
      </div>

      {/* Main Analytics + Clinic Lead Physician */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'ar' ? 'حركة المواعيد اليومية' : 'Appointment Activity Trend'}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'ar' ? 'إحصائيات حقيقية من قاعدة البيانات' : 'Live counts from clinic database'}
              </p>
            </div>
            {hasSectionAccess(user, 'analytics') && (
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
              >
                <span>{lang === 'ar' ? 'التقارير الكاملة' : 'Full Analytics'}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="h-60 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.dailyTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="appointments"
                  stroke="#0f766e"
                  fill="#ccfbf1"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Clinic Lead Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {!portraitErr ? (
              <img
                src="/src/assets/images/dr_khalid_portrait_1796113301175.jpg"
                alt="Dr. Khalid Al-Enezi"
                referrerPolicy="no-referrer"
                onError={() => setPortraitErr(true)}
                className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-teal-50 flex items-center justify-center shrink-0">
                <Stethoscope className="w-6 h-6 text-teal-700" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {lang === 'ar' ? 'د. خالد بن محمد العنزي' : 'Dr. Khalid M. Al-Enezi'}
              </div>
              <div className="text-xs text-slate-500 truncate">
                {lang === 'ar' ? 'المدير الطبي · استشاري الباطنية' : 'Medical Director · Internal Medicine'}
              </div>
            </div>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            <div className="py-2 flex items-center justify-between">
              <span className="text-slate-500">{lang === 'ar' ? 'الأطباء المناوبون' : 'Active Physicians'}</span>
              <span className="font-mono-num font-semibold text-slate-900">{s.activeDoctors}</span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-slate-500">{lang === 'ar' ? 'إجمالي الزيارات السريرية' : 'Recorded Clinical Visits'}</span>
              <span className="font-mono-num font-semibold text-slate-900">{s.totalVisits}</span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-slate-500">{lang === 'ar' ? 'تحاليل قيد الإجراء' : 'Pending Lab Tests'}</span>
              <span className="font-mono-num font-semibold text-slate-900">{s.pendingLabs}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('queue')}
            className="w-full py-2 px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors"
          >
            {lang === 'ar' ? 'فتح شاشة الانتظار والعيادات' : 'Open Clinic Queue Board'}
          </button>
        </div>
      </div>

      {/* Today's Queue Snapshot Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            {lang === 'ar' ? 'قائمة انتظار اليوم' : "Today's Clinic Queue"}
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('queue')}
            className="text-xs font-medium text-teal-700 hover:underline"
          >
            {lang === 'ar' ? 'إدارة الطابور والغرف' : 'Manage Queue & Rooms'}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 text-start font-medium">{lang === 'ar' ? 'رقم الدور' : 'Queue'}</th>
                <th className="py-2.5 px-4 text-start font-medium">{lang === 'ar' ? 'المريض' : 'Patient'}</th>
                <th className="py-2.5 px-4 text-start font-medium">{lang === 'ar' ? 'الطبيب' : 'Physician'}</th>
                <th className="py-2.5 px-4 text-start font-medium">{lang === 'ar' ? 'الغرفة' : 'Room'}</th>
                <th className="py-2.5 px-4 text-start font-medium">{lang === 'ar' ? 'الوقت' : 'Time'}</th>
                <th className="py-2.5 px-4 text-start font-medium">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                {hasSectionAccess(user, 'emr') && (
                  <th className="py-2.5 px-4 text-end font-medium">{lang === 'ar' ? 'الملف' : 'Chart'}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentQueue.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    {lang === 'ar' ? 'لا توجد مواعيد مسجلة لهذا اليوم' : 'No appointments in queue today'}
                  </td>
                </tr>
              ) : (
                data.recentQueue.map((q: any) => (
                  <tr key={q.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono-num font-semibold text-slate-900">
                      {q.queue_number ? `#${q.queue_number}` : '—'}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">
                        {lang === 'ar' ? q.patient_name_ar : q.patient_name_en}
                      </div>
                      <div className="text-[11px] font-mono-num text-slate-500">{q.mrn}</div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">
                      {lang === 'ar' ? q.doctor_name_ar : q.doctor_name_en}
                    </td>
                    <td className="py-2.5 px-4 font-mono-num text-slate-600">
                      {q.room_number || '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono-num text-slate-600">{q.appointment_time}</td>
                    <td className="py-2.5 px-4">
                      <StatusTag status={q.status} lang={lang} />
                    </td>
                    {hasSectionAccess(user, 'emr') && (
                      <td className="py-2.5 px-4 text-end">
                        <button
                          type="button"
                          onClick={() => onOpenEmr(q.patient_id)}
                          className="text-teal-700 hover:underline font-medium"
                        >
                          {lang === 'ar' ? 'فتح السجل' : 'Open EMR'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  onClick,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-start bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-4 transition-colors flex flex-col justify-between gap-3"
    >
      <div className="flex items-center justify-between w-full">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <span className="p-1.5 rounded-lg bg-teal-50">{icon}</span>
      </div>
      <div className="text-2xl font-bold text-slate-900 font-mono-num">{value}</div>
    </button>
  );
}

function VitalMini({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="text-sm font-bold text-slate-900 font-mono-num mt-0.5">
        {value} <span className="text-[11px] font-normal text-slate-500">{unit}</span>
      </div>
    </div>
  );
}
