import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch, exportRowsToExcel } from '../../lib/api.ts';
import type { Language } from '../../types.ts';
import { SectionHeader } from '../UiPrimitives.tsx';

export function AnalyticsView({ lang }: { lang: Language }) {
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/analytics')
      .then(setAnalytics)
      .finally(() => setLoading(false));
  }, []);

  const exportAppointmentsExcel = async () => {
    const res = await apiFetch('/api/appointments');
    const rows = (res.appointments || []).map((a: any) => ({
      Date: a.appointment_date,
      Time: a.appointment_time,
      Patient_MRN: a.mrn,
      Patient_AR: a.patient_name_ar,
      Patient_EN: a.patient_name_en,
      Doctor: lang === 'ar' ? a.doctor_name_ar : a.doctor_name_en,
      Status: a.status,
      Reason: a.reason,
    }));
    exportRowsToExcel('khalid_clinic_appointments_report', 'Appointments', rows);
  };

  const exportPatientsExcel = async () => {
    const res = await apiFetch('/api/patients');
    const rows = (res.patients || []).map((p: any) => ({
      MRN: p.mrn,
      Name_AR: p.full_name_ar,
      Name_EN: p.full_name_en,
      National_ID: p.national_id,
      DOB: p.dob,
      Gender: p.gender,
      Blood_Type: p.blood_type,
      Phone: p.phone,
      Insurance: p.insurance_provider,
    }));
    exportRowsToExcel('khalid_clinic_patients_report', 'Patients', rows);
  };

  const exportVisitsExcel = async () => {
    const res = await apiFetch('/api/visits');
    const rows = (res.visits || []).map((v: any) => ({
      Date: v.visit_date,
      Patient_MRN: v.mrn,
      Patient: lang === 'ar' ? v.patient_name_ar : v.patient_name_en,
      Doctor: lang === 'ar' ? v.doctor_name_ar : v.doctor_name_en,
      Chief_Complaint: v.chief_complaint,
      Treatment_Plan: v.treatment_plan,
    }));
    exportRowsToExcel('khalid_clinic_visits_report', 'Visits', rows);
  };

  if (loading || !analytics) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title={lang === 'ar' ? 'التقارير والإحصائيات' : 'Reports & Clinical Analytics'}
        subtitle={
          lang === 'ar'
            ? 'تقارير المواعيد اليومية والشهرية، تقارير المرضى، الزيارات الطبية، والتصدير بصيغة Excel وPDF'
            : 'Daily & monthly appointments, patient demographics, clinical visits, Excel & PDF exports'
        }
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => void exportAppointmentsExcel()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span>{lang === 'ar' ? 'تصدير المواعيد Excel' : 'Export Appts (.xlsx)'}</span>
            </button>
            <button
              type="button"
              onClick={() => void exportPatientsExcel()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span>{lang === 'ar' ? 'تصدير المرضى Excel' : 'Export Patients (.xlsx)'}</span>
            </button>
            <button
              type="button"
              onClick={() => void exportVisitsExcel()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span>{lang === 'ar' ? 'تصدير الزيارات Excel' : 'Export Visits (.xlsx)'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'طباعة / PDF' : 'Print / PDF'}</span>
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print-container">
        {/* Daily Appointments Chart */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            {lang === 'ar' ? 'تقرير المواعيد اليومي' : 'Daily Appointments Report'}
          </h3>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.appointmentsByDay || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="total" name="Total" fill="#0f766e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Visits by Physician */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            {lang === 'ar' ? 'تقرير الزيارات الطبية حسب الطبيب' : 'Clinical Visits by Physician'}
          </h3>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.visitsByDoctor || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey={lang === 'ar' ? 'name_ar' : 'name_en'} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="visits" name="Visits" fill="#0284c7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Diagnoses Table */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            {lang === 'ar' ? 'أكثر التشخيصات تسجيلاً' : 'Top Recorded Diagnoses'}
          </h3>
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2 px-3 text-start">ICD-10</th>
                <th className="py-2 px-3 text-start">{lang === 'ar' ? 'التشخيص' : 'Diagnosis'}</th>
                <th className="py-2 px-3 text-end">{lang === 'ar' ? 'الحالات' : 'Cases'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(analytics.topDiagnoses || []).map((d: any, idx: number) => (
                <tr key={idx}>
                  <td className="py-2.5 px-3 font-mono-num text-teal-800 font-semibold">{d.icd10_code || '—'}</td>
                  <td className="py-2.5 px-3 text-slate-900">{lang === 'ar' ? d.title_ar : d.title_en}</td>
                  <td className="py-2.5 px-3 text-end font-mono-num font-bold">{d.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Monthly & Revenue Breakdown */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            {lang === 'ar' ? 'ملخص الإيرادات والمواعيد الشهرية' : 'Monthly Volume & Revenue Breakdown'}
          </h3>
          <div className="space-y-2 text-xs">
            {(analytics.appointmentsByMonth || []).map((m: any) => (
              <div key={m.month} className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="font-mono-num text-slate-600">{m.month}</span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {m.total} {lang === 'ar' ? 'موعد' : 'appointments'}
                </span>
              </div>
            ))}
          </div>
          <div className="pt-2 space-y-2 text-xs">
            {(analytics.revenueSummary || []).map((r: any) => (
              <div key={r.status} className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-slate-700 font-medium">{r.status} ({r.count})</span>
                <span className="font-mono-num text-slate-900">
                  {r.collected} / {r.billed} SAR
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
