import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Printer } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { AuthUser, Language, Patient } from '../../types.ts';
import { SectionHeader, StatusTag } from '../UiPrimitives.tsx';

type EmrTab = 'visits' | 'vitals' | 'diagnoses' | 'prescriptions' | 'labs' | 'history' | 'referrals';

export function EmrChartView({
  user,
  lang,
  selectedPatientId,
  onSelectPatient,
  onPrintReport,
}: {
  user: AuthUser;
  lang: Language;
  selectedPatientId: number | null;
  onSelectPatient: (id: number) => void;
  onPrintReport: (patientId: number) => void;
}) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [emr, setEmr] = useState<any>(null);
  const [tab, setTab] = useState<EmrTab>('visits');
  const [loading, setLoading] = useState(true);

  const activePatientId =
    user.role === 'patient' ? user.patientId : selectedPatientId || patients[0]?.id || null;

  useEffect(() => {
    if (user.role !== 'patient') {
      apiFetch<{ patients: Patient[] }>('/api/patients').then((res) => {
        setPatients(res.patients || []);
        if (!selectedPatientId && res.patients?.length > 0) {
          onSelectPatient(res.patients[0].id);
        }
      });
    }
  }, [user.role, selectedPatientId, onSelectPatient]);

  const loadEmr = useCallback(async () => {
    if (!activePatientId) return;
    setLoading(true);
    try {
      const res = await apiFetch(`/api/patients/${activePatientId}/emr`);
      setEmr(res);
    } finally {
      setLoading(false);
    }
  }, [activePatientId]);

  useEffect(() => {
    void loadEmr();
  }, [loadEmr]);

  const allergies = (emr?.history || []).filter((h: any) => h.record_type === 'allergy' && h.status === 'active');

  return (
    <div className="space-y-6">
      <SectionHeader
        title={
          user.role === 'patient'
            ? lang === 'ar'
              ? 'سجلي الطبي الإلكتروني'
              : 'My Electronic Medical Record'
            : lang === 'ar'
            ? 'السجل الطبي الإلكتروني الموحد (EMR)'
            : 'Unified Electronic Medical Record'
        }
        subtitle={
          lang === 'ar'
            ? 'عرض شامل لتاريخ المريض، العلامات الحيوية، الزيارات، التشخيصات، الوصفات، والمختبر'
            : 'Complete longitudinal clinical record: vitals, visits, diagnoses, Rx, lab results, and referrals'
        }
        action={
          <div className="flex items-center gap-2.5 flex-wrap">
            {user.role !== 'patient' && (
              <select
                value={activePatientId || ''}
                onChange={(e) => onSelectPatient(Number(e.target.value))}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white font-medium"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.mrn} · {lang === 'ar' ? p.full_name_ar : p.full_name_en}
                  </option>
                ))}
              </select>
            )}
            {activePatientId && user.role !== 'patient' && (
              <button
                type="button"
                onClick={() => onPrintReport(activePatientId)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تقرير طبي PDF' : 'Medical Report PDF'}</span>
              </button>
            )}
          </div>
        }
      />

      {loading || !emr ? (
        <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
      ) : (
        <>
          {/* Patient Identity Banner */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
            <div className="md:col-span-2 space-y-1">
              <div className="text-[11px] font-mono-num font-semibold text-teal-700">
                {emr.patient.mrn} · {emr.patient.national_id}
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {lang === 'ar' ? emr.patient.full_name_ar : emr.patient.full_name_en}
              </h3>
              <p className="text-slate-500">
                {emr.medicalRecord
                  ? lang === 'ar'
                    ? emr.medicalRecord.summary_ar
                    : emr.medicalRecord.summary_en
                  : ''}
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="text-slate-500">
                {lang === 'ar' ? 'تاريخ الميلاد:' : 'DOB:'}{' '}
                <span className="font-mono-num text-slate-900 font-medium">{emr.patient.dob}</span>
              </div>
              <div className="text-slate-500">
                {lang === 'ar' ? 'فصيلة الدم:' : 'Blood Type:'}{' '}
                <span className="font-mono-num text-slate-900 font-semibold">{emr.patient.blood_type}</span>
              </div>
              <div className="text-slate-500">
                {lang === 'ar' ? 'الجوال:' : 'Phone:'}{' '}
                <span className="font-mono-num text-slate-900" dir="ltr">
                  {emr.patient.phone}
                </span>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-slate-500">
                {lang === 'ar' ? 'التأمين:' : 'Insurance:'}{' '}
                <span className="text-slate-900 font-medium">
                  {emr.patient.insurance_provider || (lang === 'ar' ? 'نقدي' : 'Self Pay')}
                </span>
              </div>
              <div className="text-slate-500">
                {lang === 'ar' ? 'رقم البوليصة:' : 'Policy #:'}{' '}
                <span className="font-mono-num text-slate-900">{emr.patient.insurance_number || '—'}</span>
              </div>
              <div className="text-slate-500">
                {lang === 'ar' ? 'الطوارئ:' : 'Emergency:'}{' '}
                <span className="text-slate-900">{emr.patient.emergency_contact_name || '—'}</span>
              </div>
            </div>
          </div>

          {/* Allergy Clinical Alert */}
          {allergies.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 flex items-center gap-3 text-xs text-rose-900">
              <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
              <div>
                <span className="font-semibold">
                  {lang === 'ar' ? 'تنبيه حساسية نشطة: ' : 'Active Allergy Alert: '}
                </span>
                {allergies
                  .map((a: any) => (lang === 'ar' ? a.title_ar : a.title_en))
                  .join(' · ')}
              </div>
            </div>
          )}

          {/* Sub-navigation Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                ['visits', lang === 'ar' ? 'الزيارات' : 'Visits', emr.visits.length],
                ['vitals', lang === 'ar' ? 'العلامات الحيوية' : 'Vitals', emr.vitals.length],
                ['diagnoses', lang === 'ar' ? 'التشخيصات' : 'Diagnoses', emr.diagnoses.length],
                ['prescriptions', lang === 'ar' ? 'الوصفات' : 'Prescriptions', emr.prescriptions.length],
                ['labs', lang === 'ar' ? 'المختبر' : 'Labs', emr.labOrders.length],
                ['history', lang === 'ar' ? 'التاريخ المرضي' : 'History', emr.history.length],
                ['referrals', lang === 'ar' ? 'التحويلات' : 'Referrals', emr.referrals.length],
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  tab === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label} <span className="font-mono-num text-slate-400">({count})</span>
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            {tab === 'visits' && (
              <div className="divide-y divide-slate-100 space-y-4">
                {emr.visits.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">
                    {lang === 'ar' ? 'لا توجد زيارات مسجلة' : 'No visits recorded'}
                  </p>
                ) : (
                  emr.visits.map((v: any) => (
                    <div key={v.id} className="pt-4 first:pt-0 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold text-slate-900">
                          {v.chief_complaint}
                        </div>
                        <div className="font-mono-num text-slate-500">
                          {v.visit_date} · {lang === 'ar' ? v.doctor_name_ar : v.doctor_name_en}
                        </div>
                      </div>
                      {v.clinical_notes && (
                        <p className="text-slate-600 leading-relaxed">{v.clinical_notes}</p>
                      )}
                      {v.treatment_plan && (
                        <div className="p-3 rounded-lg bg-slate-50 text-slate-700">
                          <span className="font-semibold">
                            {lang === 'ar' ? 'الخطة العلاجية: ' : 'Treatment Plan: '}
                          </span>
                          {v.treatment_plan}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'vitals' && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 text-start">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                      <th className="py-2 px-3 text-start">{lang === 'ar' ? 'الضغط' : 'BP'}</th>
                      <th className="py-2 px-3 text-start">{lang === 'ar' ? 'النبض' : 'HR'}</th>
                      <th className="py-2 px-3 text-start">{lang === 'ar' ? 'الحرارة' : 'Temp'}</th>
                      <th className="py-2 px-3 text-start">{lang === 'ar' ? 'الأكسجين' : 'SpO2'}</th>
                      <th className="py-2 px-3 text-start">{lang === 'ar' ? 'الطول/الوزن' : 'Ht/Wt'}</th>
                      <th className="py-2 px-3 text-start">BMI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono-num">
                    {emr.vitals.map((vt: any) => (
                      <tr key={vt.id}>
                        <td className="py-2.5 px-3 text-slate-600">{vt.recorded_at}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {vt.systolic_bp}/{vt.diastolic_bp}
                        </td>
                        <td className="py-2.5 px-3">{vt.heart_rate} bpm</td>
                        <td className="py-2.5 px-3">{vt.temperature}°C</td>
                        <td className="py-2.5 px-3">{vt.oxygen_saturation}%</td>
                        <td className="py-2.5 px-3">
                          {vt.height_cm}cm / {vt.weight_kg}kg
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-teal-800">{vt.bmi}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'diagnoses' && (
              <div className="divide-y divide-slate-100">
                {emr.diagnoses.map((d: any) => (
                  <div key={d.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {d.icd10_code && (
                          <span className="font-mono-num text-teal-700 me-2">[{d.icd10_code}]</span>
                        )}
                        {lang === 'ar' ? d.title_ar : d.title_en}
                      </div>
                      <div className="text-slate-500 mt-0.5">{d.notes}</div>
                    </div>
                    <StatusTag status={d.status} lang={lang} />
                  </div>
                ))}
              </div>
            )}

            {tab === 'prescriptions' && (
              <div className="divide-y divide-slate-100">
                {emr.prescriptions.map((rx: any) => (
                  <div key={rx.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">{rx.medication_name}</div>
                      <div className="text-slate-600 mt-0.5">
                        {rx.dosage} · {rx.frequency} · {rx.duration}
                      </div>
                      {rx.instructions && <div className="text-slate-500 mt-0.5">{rx.instructions}</div>}
                    </div>
                    <StatusTag status={rx.status} lang={lang} />
                  </div>
                ))}
              </div>
            )}

            {tab === 'labs' && (
              <div className="divide-y divide-slate-100">
                {emr.labOrders.map((l: any) => (
                  <div key={l.id} className="py-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-4">
                      <div className="font-semibold text-slate-900">
                        <span className="font-mono-num text-teal-700 me-2">{l.test_code}</span>
                        {lang === 'ar' ? l.test_name_ar : l.test_name_en}
                      </div>
                      <StatusTag status={l.status} lang={lang} />
                    </div>
                    {l.result_value && (
                      <div className="p-2.5 rounded-lg bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-num font-bold text-slate-900">
                          {l.result_value} {l.unit}
                        </span>
                        <span className="text-slate-500 font-mono-num">
                          {lang === 'ar' ? 'المرجعي:' : 'Ref:'} {l.reference_range}
                        </span>
                        <span className="text-slate-700">{l.interpretation}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {tab === 'history' && (
              <div className="divide-y divide-slate-100">
                {emr.history.map((h: any) => (
                  <div key={h.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {lang === 'ar' ? h.title_ar : h.title_en}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {h.record_type} · {h.onset_date} · {h.notes}
                      </div>
                    </div>
                    <StatusTag status={h.status} lang={lang} />
                  </div>
                ))}
              </div>
            )}

            {tab === 'referrals' && (
              <div className="divide-y divide-slate-100">
                {emr.referrals.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    {lang === 'ar' ? 'لا توجد تحويلات طبية' : 'No referrals recorded'}
                  </p>
                ) : (
                  emr.referrals.map((r: any) => (
                    <div key={r.id} className="py-3 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">
                          {lang === 'ar' ? r.to_specialty_ar : r.to_specialty_en} · {r.to_facility}
                        </span>
                        <span className="text-slate-500 font-mono-num">{r.referred_at}</span>
                      </div>
                      <p className="text-slate-600">{r.reason}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
