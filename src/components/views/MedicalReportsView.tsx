import React, { useEffect, useState } from 'react';
import { Building2, Printer } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { Language, Patient } from '../../types.ts';
import { SectionHeader } from '../UiPrimitives.tsx';

export function MedicalReportsView({
  lang,
  initialPatientId,
}: {
  lang: Language;
  initialPatientId: number | null;
}) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(initialPatientId);
  const [reportType, setReportType] = useState<'summary' | 'sick_leave' | 'labs'>('summary');
  const [leaveDays, setLeaveDays] = useState('2');
  const [customNote, setCustomNote] = useState('');
  const [emr, setEmr] = useState<any>(null);

  useEffect(() => {
    apiFetch<{ patients: Patient[] }>('/api/patients').then((res) => {
      setPatients(res.patients || []);
      if (!selectedId && res.patients?.length > 0) {
        setSelectedId(res.patients[0].id);
      }
    });
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    apiFetch(`/api/patients/${selectedId}/emr`).then(setEmr).catch(() => {});
  }, [selectedId]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title={lang === 'ar' ? 'التقارير الطبية والطباعة (PDF)' : 'Medical Reports & PDF Print'}
        subtitle={
          lang === 'ar'
            ? 'إنشاء تقارير طبية رسمية معتمدة بصيغة PDF جاهزة للطباعة أو الحفظ'
            : 'Generate and print official Khalid Clinic medical reports as PDF'
        }
        action={
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>{lang === 'ar' ? 'طباعة / حفظ PDF' : 'Print / Save PDF'}</span>
          </button>
        }
      />

      {/* Controls (Hidden on Print) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs no-print">
        <div>
          <label className="block font-medium text-slate-700 mb-1">
            {lang === 'ar' ? 'المريض' : 'Patient'}
          </label>
          <select
            value={selectedId || ''}
            onChange={(e) => setSelectedId(Number(e.target.value))}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.mrn} · {lang === 'ar' ? p.full_name_ar : p.full_name_en}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-medium text-slate-700 mb-1">
            {lang === 'ar' ? 'نوع التقرير' : 'Report Type'}
          </label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as any)}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg"
          >
            <option value="summary">{lang === 'ar' ? 'تقرير طبي شامل' : 'Comprehensive Medical Report'}</option>
            <option value="sick_leave">{lang === 'ar' ? 'شهادة إجازة مرضية' : 'Medical Sick Leave Certificate'}</option>
            <option value="labs">{lang === 'ar' ? 'تقرير نتائج المختبر' : 'Laboratory Results Report'}</option>
          </select>
        </div>
        {reportType === 'sick_leave' ? (
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'عدد أيام الراحة' : 'Recommended Rest Days'}
            </label>
            <input
              type="number"
              min="1"
              value={leaveDays}
              onChange={(e) => setLeaveDays(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
            />
          </div>
        ) : (
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'توصية إضافية للطبيب' : 'Additional Physician Note'}
            </label>
            <input
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder={lang === 'ar' ? 'تكتب في التقرير...' : 'Optional note...'}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
        )}
      </div>

      {/* Printable Official Clinical Document */}
      {emr && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-4xl mx-auto space-y-6 print-container">
          {/* Letterhead */}
          <div className="flex items-start justify-between pb-5 border-b border-slate-300">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-lg bg-teal-700 flex items-center justify-center">
                <Building2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">عيادة خالد العنزي الطبية</h2>
                <p className="text-xs text-slate-500">Khalid Clinic Medical Center · Hafar Al-Batin, KSA</p>
              </div>
            </div>
            <div className="text-end text-xs text-slate-600 font-mono-num">
              <div>Date: {new Date().toISOString().slice(0, 10)}</div>
              <div>Ref: RPT-{emr.patient.mrn}</div>
            </div>
          </div>

          <div className="text-center">
            <h3 className="text-base font-bold text-slate-900">
              {reportType === 'sick_leave'
                ? lang === 'ar'
                  ? 'شهادة إجازة مرضية / Medical Sick Leave Certificate'
                  : 'Medical Sick Leave Certificate'
                : reportType === 'labs'
                ? lang === 'ar'
                  ? 'تقرير نتائج الفحوصات المخبرية / Laboratory Report'
                  : 'Laboratory Results Report'
                : lang === 'ar'
                ? 'تقرير طبي معتمد / Official Medical Report'
                : 'Official Medical Report'}
            </h3>
          </div>

          {/* Patient Details Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <div>
              <div className="text-slate-500">{lang === 'ar' ? 'اسم المريض' : 'Patient Name'}</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {lang === 'ar' ? emr.patient.full_name_ar : emr.patient.full_name_en}
              </div>
            </div>
            <div>
              <div className="text-slate-500">{lang === 'ar' ? 'رقم الملف' : 'MRN'}</div>
              <div className="font-mono-num font-semibold text-slate-900 mt-0.5">{emr.patient.mrn}</div>
            </div>
            <div>
              <div className="text-slate-500">{lang === 'ar' ? 'رقم الهوية' : 'National ID'}</div>
              <div className="font-mono-num text-slate-900 mt-0.5">{emr.patient.national_id}</div>
            </div>
            <div>
              <div className="text-slate-500">{lang === 'ar' ? 'تاريخ الميلاد / الفصيلة' : 'DOB / Blood'}</div>
              <div className="font-mono-num text-slate-900 mt-0.5">
                {emr.patient.dob} · {emr.patient.blood_type}
              </div>
            </div>
          </div>

          {reportType === 'sick_leave' ? (
            <div className="space-y-3 text-sm leading-relaxed text-slate-800 py-4">
              <p>
                {lang === 'ar'
                  ? `تشهد عيادة خالد العنزي بأن المريض/ة المذكورة بياناته أعلاه (${emr.patient.full_name_ar}) قد راجع العيادة اليوم وتم توقيع الكشف الطبي عليه/ا، وتبين حاجته/ا إلى راحة طبية لمدة (${leaveDays}) أيام اعتباراً من تاريخ ${new Date().toISOString().slice(0, 10)}.`
                  : `This is to certify that ${emr.patient.full_name_en} (MRN: ${emr.patient.mrn}) was examined at Khalid Clinic today and is advised medical rest for ${leaveDays} day(s) effective ${new Date().toISOString().slice(0, 10)}.`}
              </p>
              {emr.diagnoses[0] && (
                <p className="text-xs text-slate-600">
                  {lang === 'ar' ? 'التشخيص الرئيسي: ' : 'Primary Diagnosis: '}
                  {lang === 'ar' ? emr.diagnoses[0].title_ar : emr.diagnoses[0].title_en}
                </p>
              )}
            </div>
          ) : (
            <>
              {/* Latest Vitals */}
              {emr.vitals[0] && reportType === 'summary' && (
                <div className="space-y-2 text-xs">
                  <h4 className="font-semibold text-slate-900">
                    {lang === 'ar' ? 'آخر العلامات الحيوية' : 'Latest Vital Signs'}
                  </h4>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 font-mono-num">
                    <div className="p-2 border border-slate-200 rounded">BP: {emr.vitals[0].systolic_bp}/{emr.vitals[0].diastolic_bp}</div>
                    <div className="p-2 border border-slate-200 rounded">HR: {emr.vitals[0].heart_rate}</div>
                    <div className="p-2 border border-slate-200 rounded">Temp: {emr.vitals[0].temperature}°C</div>
                    <div className="p-2 border border-slate-200 rounded">SpO2: {emr.vitals[0].oxygen_saturation}%</div>
                    <div className="p-2 border border-slate-200 rounded">Wt: {emr.vitals[0].weight_kg}kg</div>
                    <div className="p-2 border border-slate-200 rounded">BMI: {emr.vitals[0].bmi}</div>
                  </div>
                </div>
              )}

              {/* Diagnoses */}
              {reportType === 'summary' && emr.diagnoses.length > 0 && (
                <div className="space-y-2 text-xs">
                  <h4 className="font-semibold text-slate-900">
                    {lang === 'ar' ? 'التشخيصات المسجلة' : 'Clinical Diagnoses'}
                  </h4>
                  <ul className="list-disc list-inside space-y-1 text-slate-700">
                    {emr.diagnoses.map((d: any) => (
                      <li key={d.id}>
                        <span className="font-mono-num text-teal-800">[{d.icd10_code}]</span>{' '}
                        {lang === 'ar' ? d.title_ar : d.title_en}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Lab Results */}
              {emr.labOrders.length > 0 && (
                <div className="space-y-2 text-xs">
                  <h4 className="font-semibold text-slate-900">
                    {lang === 'ar' ? 'نتائج المختبر' : 'Laboratory Results'}
                  </h4>
                  <table className="w-full border border-slate-200 text-start">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3 text-start">{lang === 'ar' ? 'التحليل' : 'Test'}</th>
                        <th className="py-2 px-3 text-start">{lang === 'ar' ? 'النتيجة' : 'Result'}</th>
                        <th className="py-2 px-3 text-start">{lang === 'ar' ? 'المرجعي' : 'Ref Range'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {emr.labOrders.map((l: any) => (
                        <tr key={l.id}>
                          <td className="py-2 px-3">{lang === 'ar' ? l.test_name_ar : l.test_name_en}</td>
                          <td className="py-2 px-3 font-mono-num font-semibold">
                            {l.result_value ? `${l.result_value} ${l.unit}` : 'Pending'}
                          </td>
                          <td className="py-2 px-3 font-mono-num text-slate-500">{l.reference_range || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Prescriptions */}
              {reportType === 'summary' && emr.prescriptions.length > 0 && (
                <div className="space-y-2 text-xs">
                  <h4 className="font-semibold text-slate-900">
                    {lang === 'ar' ? 'الأدوية الموصوفة' : 'Active Prescriptions'}
                  </h4>
                  <ul className="list-disc list-inside space-y-1 text-slate-700">
                    {emr.prescriptions.map((rx: any) => (
                      <li key={rx.id}>
                        <span className="font-semibold">{rx.medication_name}</span> — {rx.dosage} · {rx.frequency} ({rx.duration})
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {customNote && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                  <span className="font-semibold">{lang === 'ar' ? 'ملاحظات الطبيب: ' : 'Physician Note: '}</span>
                  {customNote}
                </div>
              )}
            </>
          )}

          {/* Signature Footer */}
          <div className="pt-8 mt-8 border-t border-slate-200 flex items-end justify-between text-xs text-slate-600">
            <div>
              <div className="font-semibold text-slate-900">د. خالد بن محمد العنزي</div>
              <div>Dr. Khalid M. Al-Enezi · Medical Director</div>
            </div>
            <div className="text-end">
              <div>{lang === 'ar' ? 'ختم العيادة المعتمد' : 'Official Clinic Stamp'}</div>
              <div className="font-mono-num text-[11px] text-slate-400">Khalid Clinic EMR · Verified</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
