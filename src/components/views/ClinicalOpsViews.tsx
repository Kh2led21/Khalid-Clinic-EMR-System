import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Printer, Search } from 'lucide-react';
import { hasSectionAccess } from '../../i18n.ts';
import { apiFetch } from '../../lib/api.ts';
import type {
  AuthUser,
  Diagnosis,
  LabOrder,
  Language,
  MedicalHistoryEntry,
  Medication,
  Patient,
  Prescription,
  Referral,
  Visit,
  Vital,
} from '../../types.ts';
import { Modal, SectionHeader, StatusTag } from '../UiPrimitives.tsx';

// 1. VISITS VIEW
export function VisitsView({ user, lang }: { user: AuthUser; lang: Language }) {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    patient_id: '',
    visit_date: new Date().toISOString().slice(0, 10),
    chief_complaint: '',
    clinical_notes: '',
    examination_findings: '',
    treatment_plan: '',
    visible_to_patient: true,
  });

  const load = useCallback(async () => {
    const reqs: Promise<any>[] = [apiFetch('/api/visits')];
    if (user.role !== 'patient') reqs.push(apiFetch('/api/patients'));
    const [vRes, pRes] = await Promise.all(reqs);
    setVisits(vRes.visits || []);
    if (pRes) {
      setPatients(pRes.patients || []);
      setForm((f) => ({ ...f, patient_id: f.patient_id || String(pRes.patients?.[0]?.id || '') }));
    }
  }, [user.role]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/visits', {
      method: 'POST',
      body: JSON.stringify({ ...form, patient_id: Number(form.patient_id) }),
    });
    setOpen(false);
    setForm((f) => ({
      ...f,
      chief_complaint: '',
      clinical_notes: '',
      examination_findings: '',
      treatment_plan: '',
    }));
    await load();
  };

  const filtered = visits.filter((v) =>
    !search
      ? true
      : (v.patient_name_ar || '').includes(search) ||
        (v.chief_complaint || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'الزيارات الطبية' : 'Clinical Visits'}
        subtitle={lang === 'ar' ? 'توثيق الكشوفات والملاحظات السريرية والخطط العلاجية' : 'Clinical encounter notes, exams, and treatment plans'}
        action={
          user.role !== 'patient' && hasSectionAccess(user, 'visits') && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تسجيل زيارة طبية' : 'Record Visit'}</span>
            </button>
          )
        }
      />

      <div className="bg-white border border-slate-200 rounded-xl p-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'بحث بالشكوى أو اسم المريض...' : 'Search complaint or patient...'}
            className="w-full ps-9 pe-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((v) => (
          <div key={v.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-sm text-slate-900">
                {lang === 'ar' ? v.patient_name_ar : v.patient_name_en}{' '}
                <span className="font-mono-num text-teal-700 text-xs ms-1">({v.mrn})</span>
              </div>
              <div className="font-mono-num text-slate-500">
                {v.visit_date} · {lang === 'ar' ? v.doctor_name_ar : v.doctor_name_en}
              </div>
            </div>
            <div className="font-medium text-slate-800">
              {lang === 'ar' ? 'الشكوى الرئيسية: ' : 'Chief Complaint: '}
              {v.chief_complaint}
            </div>
            {v.clinical_notes && <p className="text-slate-600">{v.clinical_notes}</p>}
            {v.treatment_plan && (
              <div className="p-3 rounded-lg bg-slate-50 text-slate-700">
                <span className="font-semibold">{lang === 'ar' ? 'الخطة العلاجية: ' : 'Treatment Plan: '}</span>
                {v.treatment_plan}
              </div>
            )}
          </div>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={lang === 'ar' ? 'تسجيل زيارة طبية' : 'Record Clinical Visit'}>
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'المريض *' : 'Patient *'}</label>
              <select
                required
                value={form.patient_id}
                onChange={(e) => setForm({ ...form, patient_id: e.target.value })}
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
              <label className="block font-medium mb-1">{lang === 'ar' ? 'تاريخ الزيارة' : 'Visit Date'}</label>
              <input
                type="date"
                value={form.visit_date}
                onChange={(e) => setForm({ ...form, visit_date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'الشكوى الرئيسية *' : 'Chief Complaint *'}</label>
            <input
              required
              value={form.chief_complaint}
              onChange={(e) => setForm({ ...form, chief_complaint: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'الملاحظات السريرية' : 'Clinical Notes'}</label>
            <textarea
              rows={2}
              value={form.clinical_notes}
              onChange={(e) => setForm({ ...form, clinical_notes: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'نتائج الفحص السريري' : 'Examination Findings'}</label>
            <textarea
              rows={2}
              value={form.examination_findings}
              onChange={(e) => setForm({ ...form, examination_findings: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'الخطة العلاجية' : 'Treatment Plan'}</label>
            <textarea
              rows={2}
              value={form.treatment_plan}
              onChange={(e) => setForm({ ...form, treatment_plan: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <label className="flex items-center gap-2 text-slate-700">
            <input
              type="checkbox"
              checked={form.visible_to_patient}
              onChange={(e) => setForm({ ...form, visible_to_patient: e.target.checked })}
            />
            <span>{lang === 'ar' ? 'إتاحة هذه الزيارة في بوابة المريض' : 'Visible to patient in portal'}</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg">
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button type="submit" className="px-4 py-2 bg-teal-700 text-white rounded-lg font-medium">
              {lang === 'ar' ? 'حفظ الزيارة' : 'Save Visit'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// 2. DIAGNOSES VIEW
export function DiagnosesView({ user, lang }: { user: AuthUser; lang: Language }) {
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    patient_id: '',
    icd10_code: '',
    title_ar: '',
    title_en: '',
    severity: 'moderate',
    status: 'active',
    notes: '',
  });

  const load = useCallback(async () => {
    const reqs: Promise<any>[] = [apiFetch('/api/diagnoses')];
    if (user.role !== 'patient') reqs.push(apiFetch('/api/patients'));
    const [dRes, pRes] = await Promise.all(reqs);
    setDiagnoses(dRes.diagnoses || []);
    if (pRes) {
      setPatients(pRes.patients || []);
      setForm((f) => ({ ...f, patient_id: f.patient_id || String(pRes.patients?.[0]?.id || '') }));
    }
  }, [user.role]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/diagnoses', {
      method: 'POST',
      body: JSON.stringify({ ...form, patient_id: Number(form.patient_id) }),
    });
    setOpen(false);
    setForm((f) => ({ ...f, icd10_code: '', title_ar: '', title_en: '', notes: '' }));
    await load();
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'التشخيصات الطبية' : 'Clinical Diagnoses'}
        subtitle={lang === 'ar' ? 'إدارة التشخيصات ورموز ICD-10 للمرضى' : 'ICD-10 coded clinical diagnoses'}
        action={
          user.role !== 'patient' && hasSectionAccess(user, 'diagnoses') && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إضافة تشخيص' : 'Add Diagnosis'}</span>
            </button>
          )
        }
      />
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-xs text-start">
          <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4 text-start">ICD-10</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المريض' : 'Patient'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التشخيص' : 'Diagnosis'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الطبيب' : 'Doctor'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {diagnoses.map((d) => (
              <tr key={d.id}>
                <td className="py-3 px-4 font-mono-num font-semibold text-teal-800">{d.icd10_code || '—'}</td>
                <td className="py-3 px-4 font-medium text-slate-900">
                  {lang === 'ar' ? d.patient_name_ar : d.patient_name_en}
                </td>
                <td className="py-3 px-4">
                  <div className="font-medium text-slate-900">{lang === 'ar' ? d.title_ar : d.title_en}</div>
                  <div className="text-[11px] text-slate-500">{d.notes}</div>
                </td>
                <td className="py-3 px-4 text-slate-600">{lang === 'ar' ? d.doctor_name_ar : d.doctor_name_en}</td>
                <td className="py-3 px-4">
                  <StatusTag status={d.status} lang={lang} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={lang === 'ar' ? 'إضافة تشخيص جديد' : 'New Diagnosis'}>
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'المريض *' : 'Patient *'}</label>
              <select
                required
                value={form.patient_id}
                onChange={(e) => setForm({ ...form, patient_id: e.target.value })}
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
              <label className="block font-medium mb-1">ICD-10</label>
              <input
                value={form.icd10_code}
                onChange={(e) => setForm({ ...form, icd10_code: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
                placeholder="J06.9"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'التشخيص (عربي) *' : 'Diagnosis (Arabic) *'}</label>
            <input
              required
              value={form.title_ar}
              onChange={(e) => setForm({ ...form, title_ar: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'التشخيص (إنجليزي)' : 'Diagnosis (English)'}</label>
            <input
              value={form.title_en}
              onChange={(e) => setForm({ ...form, title_en: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'الشدة' : 'Severity'}</label>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                <option value="mild">{lang === 'ar' ? 'بسيط' : 'Mild'}</option>
                <option value="moderate">{lang === 'ar' ? 'متوسط' : 'Moderate'}</option>
                <option value="severe">{lang === 'ar' ? 'شديد' : 'Severe'}</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'الحالة' : 'Status'}</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                <option value="active">{lang === 'ar' ? 'نشط' : 'Active'}</option>
                <option value="chronic">{lang === 'ar' ? 'مزمن' : 'Chronic'}</option>
                <option value="resolved">{lang === 'ar' ? 'تم الشفاء' : 'Resolved'}</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'ملاحظات' : 'Notes'}</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg">
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button type="submit" className="px-4 py-2 bg-teal-700 text-white rounded-lg font-medium">
              {lang === 'ar' ? 'حفظ' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// 3. PRESCRIPTIONS & 4. MEDICATIONS
export function PrescriptionsView({ user, lang }: { user: AuthUser; lang: Language }) {
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [meds, setMeds] = useState<Medication[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    patient_id: '',
    medication_id: '',
    medication_name: '',
    dosage: '500 mg',
    frequency: 'مرتين يومياً / BID',
    duration: '7 أيام / 7 Days',
    route: 'Oral',
    instructions: '',
  });

  const load = useCallback(async () => {
    const reqs: Promise<any>[] = [apiFetch('/api/prescriptions'), apiFetch('/api/medications')];
    if (user.role !== 'patient') reqs.push(apiFetch('/api/patients'));
    const [rxRes, mRes, pRes] = await Promise.all(reqs);
    setPrescriptions(rxRes.prescriptions || []);
    setMeds(mRes.medications || []);
    if (pRes) {
      setPatients(pRes.patients || []);
      setForm((f) => ({ ...f, patient_id: f.patient_id || String(pRes.patients?.[0]?.id || '') }));
    }
  }, [user.role]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSelectMed = (medId: string) => {
    const found = meds.find((m) => String(m.id) === medId);
    setForm((f) => ({
      ...f,
      medication_id: medId,
      medication_name: found ? `${found.name_en} (${found.name_ar})` : f.medication_name,
      dosage: found?.strength || f.dosage,
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/prescriptions', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        patient_id: Number(form.patient_id),
        medication_id: form.medication_id ? Number(form.medication_id) : null,
      }),
    });
    setOpen(false);
    await load();
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'الوصفات الطبية' : 'Prescriptions'}
        subtitle={lang === 'ar' ? 'إصدار وطباعة الوصفات الطبية الإلكترونية' : 'Electronic prescriptions and medication instructions'}
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'طباعة' : 'Print'}</span>
            </button>
            {user.role !== 'patient' && hasSectionAccess(user, 'prescriptions') && (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إصدار وصفة' : 'Write Rx'}</span>
              </button>
            )}
          </div>
        }
      />

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print-container">
        <table className="w-full text-xs text-start">
          <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المريض' : 'Patient'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الدواء' : 'Medication'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الجرعة والتكرار' : 'Dosage & Freq'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المدة' : 'Duration'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الطبيب' : 'Doctor'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {prescriptions.map((rx) => (
              <tr key={rx.id}>
                <td className="py-3 px-4 font-medium text-slate-900">
                  {lang === 'ar' ? rx.patient_name_ar : rx.patient_name_en}
                </td>
                <td className="py-3 px-4">
                  <div className="font-semibold text-slate-900">{rx.medication_name}</div>
                  <div className="text-[11px] text-slate-500">{rx.instructions}</div>
                </td>
                <td className="py-3 px-4 text-slate-700">
                  {rx.dosage} · {rx.frequency}
                </td>
                <td className="py-3 px-4 text-slate-600">{rx.duration}</td>
                <td className="py-3 px-4 text-slate-600">{lang === 'ar' ? rx.doctor_name_ar : rx.doctor_name_en}</td>
                <td className="py-3 px-4">
                  <StatusTag status={rx.status} lang={lang} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={lang === 'ar' ? 'إصدار وصفة طبية جديدة' : 'Issue Prescription'}>
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'المريض *' : 'Patient *'}</label>
            <select
              required
              value={form.patient_id}
              onChange={(e) => setForm({ ...form, patient_id: e.target.value })}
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
            <label className="block font-medium mb-1">{lang === 'ar' ? 'اختيار من قائمة الأدوية' : 'Select from Formulary'}</label>
            <select
              value={form.medication_id}
              onChange={(e) => handleSelectMed(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            >
              <option value="">{lang === 'ar' ? 'أو اكتب اسم الدواء يدوياً' : 'Or enter custom medication below'}</option>
              {meds.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name_en} · {m.name_ar} ({m.strength})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'اسم الدواء *' : 'Medication Name *'}</label>
            <input
              required
              value={form.medication_name}
              onChange={(e) => setForm({ ...form, medication_name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'الجرعة *' : 'Dosage *'}</label>
              <input
                required
                value={form.dosage}
                onChange={(e) => setForm({ ...form, dosage: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'التكرار *' : 'Frequency *'}</label>
              <input
                required
                value={form.frequency}
                onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'المدة *' : 'Duration *'}</label>
              <input
                required
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'تعليمات الاستخدام' : 'Instructions'}</label>
            <input
              value={form.instructions}
              onChange={(e) => setForm({ ...form, instructions: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg">
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button type="submit" className="px-4 py-2 bg-teal-700 text-white rounded-lg font-medium">
              {lang === 'ar' ? 'إصدار الوصفة' : 'Issue Rx'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function MedicationsView({ user, lang }: { user: AuthUser; lang: Language }) {
  const [meds, setMeds] = useState<Medication[]>([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    code: '',
    name_ar: '',
    name_en: '',
    generic_name: '',
    category: 'Internal Medicine',
    dosage_form: 'Tablet',
    strength: '500mg',
    stock_qty: 100,
    unit_price: 35,
  });

  const load = useCallback(async () => {
    const res = await apiFetch('/api/medications');
    setMeds(res.medications || []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/medications', { method: 'POST', body: JSON.stringify(form) });
    setOpen(false);
    await load();
  };

  const filtered = meds.filter((m) =>
    !search
      ? true
      : m.name_ar.includes(search) ||
        m.name_en.toLowerCase().includes(search.toLowerCase()) ||
        m.generic_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'دليل الأدوية والصيدلية' : 'Medications Formulary'}
        subtitle={lang === 'ar' ? 'قائمة الأدوية المعتمدة في العيادة والكميات المتوفرة' : 'Clinic approved drug formulary and stock counts'}
        action={
          user.role !== 'patient' && hasSectionAccess(user, 'medications') && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إضافة دواء' : 'Add Medication'}</span>
            </button>
          )
        }
      />

      <div className="bg-white border border-slate-200 rounded-xl p-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={lang === 'ar' ? 'بحث باسم الدواء أو المادة الفعالة...' : 'Search drug or generic name...'}
          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-xs text-start">
          <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الكود' : 'Code'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الاسم التجاري' : 'Medication'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المادة الفعالة' : 'Generic'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التركيز والشكل' : 'Strength'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المخزون' : 'Stock'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'السعر (ر.س)' : 'Price (SAR)'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((m) => (
              <tr key={m.id}>
                <td className="py-3 px-4 font-mono-num text-teal-800 font-semibold">{m.code}</td>
                <td className="py-3 px-4 font-medium text-slate-900">
                  {lang === 'ar' ? m.name_ar : m.name_en}
                </td>
                <td className="py-3 px-4 text-slate-600">{m.generic_name}</td>
                <td className="py-3 px-4 text-slate-600">
                  {m.strength} · {m.dosage_form}
                </td>
                <td className="py-3 px-4 font-mono-num font-semibold">{m.stock_qty}</td>
                <td className="py-3 px-4 font-mono-num">{m.unit_price.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={lang === 'ar' ? 'إضافة دواء جديد' : 'Add Medication'}>
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Code (MED-011)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg font-mono-num" />
            <input required placeholder={lang === 'ar' ? 'المادة الفعالة' : 'Generic Name'} value={form.generic_name} onChange={(e) => setForm({ ...form, generic_name: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg" />
            <input required placeholder={lang === 'ar' ? 'الاسم العربي' : 'Arabic Name'} value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg" />
            <input required placeholder={lang === 'ar' ? 'الاسم الإنجليزي' : 'English Name'} value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg" />
            <input placeholder={lang === 'ar' ? 'التركيز' : 'Strength'} value={form.strength} onChange={(e) => setForm({ ...form, strength: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg" />
            <input type="number" placeholder={lang === 'ar' ? 'الكمية' : 'Stock Qty'} value={form.stock_qty} onChange={(e) => setForm({ ...form, stock_qty: Number(e.target.value) })} className="px-3 py-2 border border-slate-200 rounded-lg font-mono-num" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg">
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button type="submit" className="px-4 py-2 bg-teal-700 text-white rounded-lg font-medium">
              {lang === 'ar' ? 'حفظ' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// 5. LABS VIEW
export function LabsView({ user, lang }: { user: AuthUser; lang: Language }) {
  const [labs, setLabs] = useState<LabOrder[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [orderOpen, setOrderOpen] = useState(false);
  const [resultOrder, setResultOrder] = useState<LabOrder | null>(null);
  const [orderForm, setOrderForm] = useState({
    patient_id: '',
    test_code: 'CBC',
    test_name_ar: 'تعداد الدم الكامل (CBC)',
    test_name_en: 'Complete Blood Count (CBC)',
    priority: 'routine',
    clinical_indication: '',
  });
  const [resultForm, setResultForm] = useState({
    result_value: '',
    unit: '',
    reference_range: '',
    is_abnormal: false,
    interpretation: '',
  });

  const load = useCallback(async () => {
    const reqs: Promise<any>[] = [apiFetch('/api/labs')];
    if (user.role !== 'patient') reqs.push(apiFetch('/api/patients'));
    const [lRes, pRes] = await Promise.all(reqs);
    setLabs(lRes.labs || []);
    if (pRes) {
      setPatients(pRes.patients || []);
      setOrderForm((f) => ({ ...f, patient_id: f.patient_id || String(pRes.patients?.[0]?.id || '') }));
    }
  }, [user.role]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/labs', {
      method: 'POST',
      body: JSON.stringify({ ...orderForm, patient_id: Number(orderForm.patient_id) }),
    });
    setOrderOpen(false);
    await load();
  };

  const handleSaveResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resultOrder) return;
    await apiFetch(`/api/labs/${resultOrder.id}/result`, {
      method: 'POST',
      body: JSON.stringify(resultForm),
    });
    setResultOrder(null);
    await load();
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'طلبات ونتائج المختبر' : 'Laboratory Orders & Results'}
        subtitle={lang === 'ar' ? 'إنشاء طلبات التحاليل المخبرية وتسجيل النتائج واعتمادها' : 'Order diagnostic tests and verify laboratory results'}
        action={
          user.role !== 'patient' && hasSectionAccess(user, 'labs') && (
            <button
              type="button"
              onClick={() => setOrderOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'طلب تحليل جديد' : 'New Lab Order'}</span>
            </button>
          )
        }
      />

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الاختبار' : 'Test'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المريض' : 'Patient'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'النتيجة' : 'Result'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'النطاق المرجعي' : 'Reference'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                {user.role !== 'patient' && hasSectionAccess(user, 'labs') && (
                  <th className="py-3 px-4 text-end">{lang === 'ar' ? 'إجراء' : 'Action'}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {labs.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">
                      <span className="font-mono-num text-teal-800 me-1.5">{l.test_code}</span>
                      {lang === 'ar' ? l.test_name_ar : l.test_name_en}
                    </div>
                    <div className="text-[11px] text-slate-500">{l.clinical_indication}</div>
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900">
                    {lang === 'ar' ? l.patient_name_ar : l.patient_name_en}
                  </td>
                  <td className="py-3 px-4">
                    {l.result_value ? (
                      <div>
                        <span className={`font-mono-num font-bold ${l.is_abnormal ? 'text-rose-700' : 'text-slate-900'}`}>
                          {l.result_value} {l.unit}
                        </span>
                        <div className="text-[11px] text-slate-500">{l.interpretation}</div>
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono-num text-slate-500">{l.reference_range || '—'}</td>
                  <td className="py-3 px-4">
                    <StatusTag status={l.status} lang={lang} />
                  </td>
                  {user.role !== 'patient' && hasSectionAccess(user, 'labs') && (
                    <td className="py-3 px-4 text-end">
                      <button
                        type="button"
                        onClick={() => {
                          setResultOrder(l);
                          setResultForm({
                            result_value: l.result_value || '',
                            unit: l.unit || '',
                            reference_range: l.reference_range || '',
                            is_abnormal: Boolean(l.is_abnormal),
                            interpretation: l.interpretation || '',
                          });
                        }}
                        className="px-2.5 py-1 rounded-md bg-teal-50 hover:bg-teal-100 text-teal-800 font-medium whitespace-nowrap"
                      >
                        {l.result_value
                          ? lang === 'ar'
                            ? 'تحديث النتيجة'
                            : 'Edit Result'
                          : lang === 'ar'
                          ? 'إدخال النتيجة'
                          : 'Enter Result'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Lab Modal */}
      <Modal open={orderOpen} onClose={() => setOrderOpen(false)} title={lang === 'ar' ? 'إنشاء طلب مختبر' : 'New Lab Order'}>
        <form onSubmit={handleCreateOrder} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'المريض *' : 'Patient *'}</label>
            <select
              required
              value={orderForm.patient_id}
              onChange={(e) => setOrderForm({ ...orderForm, patient_id: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.mrn} · {lang === 'ar' ? p.full_name_ar : p.full_name_en}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'كود التحليل *' : 'Test Code *'}</label>
              <input required value={orderForm.test_code} onChange={(e) => setOrderForm({ ...orderForm, test_code: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'الأولوية' : 'Priority'}</label>
              <select value={orderForm.priority} onChange={(e) => setOrderForm({ ...orderForm, priority: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg">
                <option value="routine">{lang === 'ar' ? 'اعتيادي' : 'Routine'}</option>
                <option value="urgent">{lang === 'ar' ? 'عاجل' : 'Urgent'}</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'اسم التحليل (عربي) *' : 'Test Name (Arabic) *'}</label>
            <input required value={orderForm.test_name_ar} onChange={(e) => setOrderForm({ ...orderForm, test_name_ar: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'اسم التحليل (إنجليزي)' : 'Test Name (English)'}</label>
            <input value={orderForm.test_name_en} onChange={(e) => setOrderForm({ ...orderForm, test_name_en: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'المبرر السريري' : 'Clinical Indication'}</label>
            <input value={orderForm.clinical_indication} onChange={(e) => setOrderForm({ ...orderForm, clinical_indication: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOrderOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg">{lang === 'ar' ? 'إلغاء' : 'Cancel'}</button>
            <button type="submit" className="px-4 py-2 bg-teal-700 text-white rounded-lg font-medium">{lang === 'ar' ? 'إرسال الطلب' : 'Submit Order'}</button>
          </div>
        </form>
      </Modal>

      {/* Record Lab Result Modal */}
      <Modal open={Boolean(resultOrder)} onClose={() => setResultOrder(null)} title={lang === 'ar' ? 'تسجيل نتيجة المختبر' : 'Record Lab Result'}>
        <form onSubmit={handleSaveResult} className="space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'القيمة *' : 'Value *'}</label>
              <input required value={resultForm.result_value} onChange={(e) => setResultForm({ ...resultForm, result_value: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'الوحدة' : 'Unit'}</label>
              <input value={resultForm.unit} onChange={(e) => setResultForm({ ...resultForm, unit: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'المرجعي' : 'Reference'}</label>
              <input value={resultForm.reference_range} onChange={(e) => setResultForm({ ...resultForm, reference_range: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'التفسير الطبي' : 'Interpretation'}</label>
            <textarea rows={2} value={resultForm.interpretation} onChange={(e) => setResultForm({ ...resultForm, interpretation: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <label className="flex items-center gap-2 text-rose-700 font-medium">
            <input type="checkbox" checked={resultForm.is_abnormal} onChange={(e) => setResultForm({ ...resultForm, is_abnormal: e.target.checked })} />
            <span>{lang === 'ar' ? 'نتيجة غير طبيعية (خارج النطاق المرجعي)' : 'Flag as Abnormal'}</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setResultOrder(null)} className="px-4 py-2 border border-slate-200 rounded-lg">{lang === 'ar' ? 'إلغاء' : 'Cancel'}</button>
            <button type="submit" className="px-4 py-2 bg-teal-700 text-white rounded-lg font-medium">{lang === 'ar' ? 'اعتماد النتيجة' : 'Verify & Save'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// 6. VITALS VIEW (7 Measurements + Auto-BMI)
export function VitalsView({ user, lang }: { user: AuthUser; lang: Language }) {
  const [vitals, setVitals] = useState<Vital[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    patient_id: '',
    systolic_bp: '120',
    diastolic_bp: '80',
    heart_rate: '74',
    temperature: '36.8',
    height_cm: '172',
    weight_kg: '75',
    oxygen_saturation: '98',
    notes: '',
  });

  const load = useCallback(async () => {
    const reqs: Promise<any>[] = [apiFetch('/api/vitals')];
    if (user.role !== 'patient') reqs.push(apiFetch('/api/patients'));
    const [vRes, pRes] = await Promise.all(reqs);
    setVitals(vRes.vitals || []);
    if (pRes) {
      setPatients(pRes.patients || []);
      setForm((f) => ({ ...f, patient_id: f.patient_id || String(pRes.patients?.[0]?.id || '') }));
    }
  }, [user.role]);

  useEffect(() => {
    void load();
  }, [load]);

  const h = Number(form.height_cm) / 100;
  const w = Number(form.weight_kg);
  const liveBmi = h > 0 && w > 0 ? (w / (h * h)).toFixed(1) : '—';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/vitals', {
      method: 'POST',
      body: JSON.stringify({
        patient_id: Number(form.patient_id),
        systolic_bp: Number(form.systolic_bp),
        diastolic_bp: Number(form.diastolic_bp),
        heart_rate: Number(form.heart_rate),
        temperature: Number(form.temperature),
        height_cm: Number(form.height_cm),
        weight_kg: Number(form.weight_kg),
        oxygen_saturation: Number(form.oxygen_saturation),
        notes: form.notes,
      }),
    });
    setOpen(false);
    await load();
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'العلامات الحيوية' : 'Vital Signs'}
        subtitle={lang === 'ar' ? 'قياس ضغط الدم، النبض، الحرارة، الطول، الوزن، الأكسجين، وحساب مؤشر كتلة الجسم تلقائياً' : 'Blood pressure, pulse, temperature, height, weight, SpO2, and auto-calculated BMI'}
        action={
          user.role !== 'patient' && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تسجيل علامات حيوية' : 'Record Vitals'}</span>
            </button>
          )
        }
      />

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المريض' : 'Patient'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'ضغط الدم' : 'BP'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'النبض' : 'Pulse'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحرارة' : 'Temp'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الطول' : 'Height'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الوزن' : 'Weight'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الأكسجين' : 'SpO2'}</th>
                <th className="py-3 px-4 text-start">BMI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono-num">
              {vitals.map((v) => (
                <tr key={v.id}>
                  <td className="py-3 px-4 font-sans font-medium text-slate-900">
                    {lang === 'ar' ? v.patient_name_ar : v.patient_name_en}
                    <div className="text-[11px] font-mono-num text-slate-400">{v.recorded_at}</div>
                  </td>
                  <td className="py-3 px-4 font-semibold">{v.systolic_bp}/{v.diastolic_bp}</td>
                  <td className="py-3 px-4">{v.heart_rate} bpm</td>
                  <td className="py-3 px-4">{v.temperature} °C</td>
                  <td className="py-3 px-4">{v.height_cm} cm</td>
                  <td className="py-3 px-4">{v.weight_kg} kg</td>
                  <td className="py-3 px-4">{v.oxygen_saturation}%</td>
                  <td className="py-3 px-4 font-bold text-teal-800">{v.bmi}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={lang === 'ar' ? 'تسجيل العلامات الحيوية' : 'Record Vital Signs'}>
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'المريض *' : 'Patient *'}</label>
            <select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg">
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.mrn} · {lang === 'ar' ? p.full_name_ar : p.full_name_en}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'الانقباضي' : 'Systolic'}</label>
              <input type="number" required value={form.systolic_bp} onChange={(e) => setForm({ ...form, systolic_bp: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'الانبساطي' : 'Diastolic'}</label>
              <input type="number" required value={form.diastolic_bp} onChange={(e) => setForm({ ...form, diastolic_bp: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'النبض' : 'Heart Rate'}</label>
              <input type="number" required value={form.heart_rate} onChange={(e) => setForm({ ...form, heart_rate: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'الحرارة °C' : 'Temp °C'}</label>
              <input type="number" step="0.1" required value={form.temperature} onChange={(e) => setForm({ ...form, temperature: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'الطول (سم)' : 'Height (cm)'}</label>
              <input type="number" required value={form.height_cm} onChange={(e) => setForm({ ...form, height_cm: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'الوزن (كجم)' : 'Weight (kg)'}</label>
              <input type="number" step="0.1" required value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'الأكسجين %' : 'SpO2 %'}</label>
              <input type="number" required value={form.oxygen_saturation} onChange={(e) => setForm({ ...form, oxygen_saturation: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
            <div className="bg-teal-50 border border-teal-200 rounded-lg px-2.5 py-1.5 flex flex-col justify-center">
              <span className="text-[10px] text-teal-800">{lang === 'ar' ? 'مؤشر BMI' : 'Auto BMI'}</span>
              <span className="text-sm font-bold font-mono-num text-teal-900">{liveBmi}</span>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg">{lang === 'ar' ? 'إلغاء' : 'Cancel'}</button>
            <button type="submit" className="px-4 py-2 bg-teal-700 text-white rounded-lg font-medium">{lang === 'ar' ? 'حفظ القياس' : 'Save Vitals'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// 7. MEDICAL HISTORY VIEW
export function HistoryView({ user, lang }: { user: AuthUser; lang: Language }) {
  const [entries, setEntries] = useState<MedicalHistoryEntry[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    patient_id: '',
    record_type: 'allergy',
    title_ar: '',
    title_en: '',
    severity: 'moderate',
    onset_date: '',
    status: 'active',
    notes: '',
  });

  const load = useCallback(async () => {
    const reqs: Promise<any>[] = [apiFetch('/api/history')];
    if (user.role !== 'patient') reqs.push(apiFetch('/api/patients'));
    const [hRes, pRes] = await Promise.all(reqs);
    setEntries(hRes.history || []);
    if (pRes) {
      setPatients(pRes.patients || []);
      setForm((f) => ({ ...f, patient_id: f.patient_id || String(pRes.patients?.[0]?.id || '') }));
    }
  }, [user.role]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/history', {
      method: 'POST',
      body: JSON.stringify({ ...form, patient_id: Number(form.patient_id) }),
    });
    setOpen(false);
    setForm((f) => ({ ...f, title_ar: '', title_en: '', notes: '' }));
    await load();
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'التاريخ المرضي والحساسية والأمراض المزمنة' : 'Medical History, Allergies & Chronic Conditions'}
        subtitle={lang === 'ar' ? 'توثيق الحساسية الدوائية والغذائية والأمراض المزمنة والعمليات السابقة' : 'Allergies, chronic diseases, prior surgeries, and family history'}
        action={
          user.role !== 'patient' && hasSectionAccess(user, 'history') && (
            <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium">
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إضافة سجل تاريخي' : 'Add History Entry'}</span>
            </button>
          )
        }
      />
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-xs text-start">
          <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المريض' : 'Patient'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التصنيف' : 'Category'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التفاصيل' : 'Condition / Allergy'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'تاريخ البداية' : 'Onset'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {entries.map((h) => (
              <tr key={h.id}>
                <td className="py-3 px-4 font-medium text-slate-900">{lang === 'ar' ? h.patient_name_ar : h.patient_name_en}</td>
                <td className="py-3 px-4 text-slate-600">{h.record_type}</td>
                <td className="py-3 px-4">
                  <div className="font-semibold text-slate-900">{lang === 'ar' ? h.title_ar : h.title_en}</div>
                  <div className="text-[11px] text-slate-500">{h.notes}</div>
                </td>
                <td className="py-3 px-4 font-mono-num text-slate-500">{h.onset_date || '—'}</td>
                <td className="py-3 px-4"><StatusTag status={h.status} lang={lang} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={lang === 'ar' ? 'إضافة تاريخ مرضي / حساسية' : 'Add Medical History'}>
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'المريض' : 'Patient'}</label>
              <select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg">
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.mrn} · {lang === 'ar' ? p.full_name_ar : p.full_name_en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'النوع' : 'Type'}</label>
              <select value={form.record_type} onChange={(e) => setForm({ ...form, record_type: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg">
                <option value="allergy">{lang === 'ar' ? 'حساسية' : 'Allergy'}</option>
                <option value="chronic_disease">{lang === 'ar' ? 'مرض مزمن' : 'Chronic Disease'}</option>
                <option value="surgery">{lang === 'ar' ? 'عملية جراحية' : 'Surgery'}</option>
                <option value="family_history">{lang === 'ar' ? 'تاريخ عائلي' : 'Family History'}</option>
              </select>
            </div>
          </div>
          <input required placeholder={lang === 'ar' ? 'العنوان بالعربية *' : 'Title (Arabic) *'} value={form.title_ar} onChange={(e) => setForm({ ...form, title_ar: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          <input placeholder={lang === 'ar' ? 'العنوان بالإنجليزية' : 'Title (English)'} value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          <input type="date" value={form.onset_date} onChange={(e) => setForm({ ...form, onset_date: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num" />
          <textarea rows={2} placeholder={lang === 'ar' ? 'ملاحظات' : 'Notes'} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg">{lang === 'ar' ? 'إلغاء' : 'Cancel'}</button>
            <button type="submit" className="px-4 py-2 bg-teal-700 text-white rounded-lg font-medium">{lang === 'ar' ? 'حفظ' : 'Save'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// 8. REFERRALS VIEW
export function ReferralsView({ user, lang }: { user: AuthUser; lang: Language }) {
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    patient_id: '',
    to_specialty_ar: '',
    to_specialty_en: '',
    to_facility: '',
    urgency: 'routine',
    reason: '',
    clinical_summary: '',
  });

  const load = useCallback(async () => {
    const reqs: Promise<any>[] = [apiFetch('/api/referrals')];
    if (user.role !== 'patient') reqs.push(apiFetch('/api/patients'));
    const [rRes, pRes] = await Promise.all(reqs);
    setReferrals(rRes.referrals || []);
    if (pRes) {
      setPatients(pRes.patients || []);
      setForm((f) => ({ ...f, patient_id: f.patient_id || String(pRes.patients?.[0]?.id || '') }));
    }
  }, [user.role]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/referrals', {
      method: 'POST',
      body: JSON.stringify({ ...form, patient_id: Number(form.patient_id) }),
    });
    setOpen(false);
    await load();
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'التحويلات الطبية' : 'Medical Referrals'}
        subtitle={lang === 'ar' ? 'تحويل الحالات إلى التخصصات والمراكز المرجعية' : 'Specialist and external facility patient referrals'}
        action={
          user.role !== 'patient' && hasSectionAccess(user, 'referrals') && (
            <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium">
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تحويل طبي جديد' : 'New Referral'}</span>
            </button>
          )
        }
      />
      <div className="space-y-3">
        {referrals.map((r) => (
          <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-5 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold text-sm text-slate-900">
                {lang === 'ar' ? r.patient_name_ar : r.patient_name_en} →{' '}
                <span className="text-teal-800">{lang === 'ar' ? r.to_specialty_ar : r.to_specialty_en}</span>
              </div>
              <span className="font-mono-num text-slate-500">{r.referred_at}</span>
            </div>
            <div className="text-slate-600">{r.to_facility} · {r.reason}</div>
            {r.clinical_summary && <p className="text-slate-500">{r.clinical_summary}</p>}
          </div>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={lang === 'ar' ? 'إنشاء تحويل طبي' : 'Create Referral'}>
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg">
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{p.mrn} · {lang === 'ar' ? p.full_name_ar : p.full_name_en}</option>
            ))}
          </select>
          <input required placeholder={lang === 'ar' ? 'التخصص المحول إليه (عربي) *' : 'Target Specialty (Arabic) *'} value={form.to_specialty_ar} onChange={(e) => setForm({ ...form, to_specialty_ar: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          <input required placeholder={lang === 'ar' ? 'اسم المستشفى / المركز *' : 'Target Facility *'} value={form.to_facility} onChange={(e) => setForm({ ...form, to_facility: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          <input required placeholder={lang === 'ar' ? 'سبب التحويل *' : 'Reason for Referral *'} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          <textarea rows={2} placeholder={lang === 'ar' ? 'الملخص السريري' : 'Clinical Summary'} value={form.clinical_summary} onChange={(e) => setForm({ ...form, clinical_summary: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg">{lang === 'ar' ? 'إلغاء' : 'Cancel'}</button>
            <button type="submit" className="px-4 py-2 bg-teal-700 text-white rounded-lg font-medium">{lang === 'ar' ? 'إصدار التحويل' : 'Submit Referral'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
