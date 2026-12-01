import React, { useCallback, useEffect, useState } from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { AuthUser, Doctor, Language, StaffMember } from '../../types.ts';
import { Modal, SectionHeader, StatusTag } from '../UiPrimitives.tsx';

export function DoctorsView({ user, lang }: { user: AuthUser; lang: Language }) {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name_ar: '',
    name_en: '',
    specialty_ar: '',
    specialty_en: '',
    license_no: '',
    phone: '',
    email: '',
    consultation_fee: '300',
  });

  const load = useCallback(async () => {
    const res = await apiFetch('/api/doctors');
    setDoctors(res.doctors || []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/doctors', {
      method: 'POST',
      body: JSON.stringify({ ...form, consultation_fee: Number(form.consultation_fee) }),
    });
    setOpen(false);
    await load();
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'إدارة الأطباء' : 'Physicians Directory'}
        subtitle={lang === 'ar' ? 'الكادر الطبي، التخصصات، أرقام الترخيص، ورسوم الكشف' : 'Clinic physicians, specialties, licenses, and consultation suites'}
        action={
          user.role === 'admin' && (
            <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium">
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إضافة طبيب' : 'Add Physician'}</span>
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {doctors.map((d) => (
          <div key={d.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{lang === 'ar' ? d.name_ar : d.name_en}</h3>
                <p className="text-teal-800 font-medium mt-0.5">{lang === 'ar' ? d.specialty_ar : d.specialty_en}</p>
              </div>
              <StatusTag status={d.status} lang={lang} />
            </div>
            <div className="pt-3 border-t border-slate-100 space-y-1.5 text-slate-600">
              <div>{lang === 'ar' ? 'الترخيص:' : 'License:'} <span className="font-mono-num text-slate-900">{d.license_no}</span></div>
              <div>{lang === 'ar' ? 'العيادة:' : 'Suite:'} <span className="font-mono-num text-slate-900">{d.room_number || '—'}</span></div>
              <div>{lang === 'ar' ? 'رسوم الكشف:' : 'Fee:'} <span className="font-mono-num font-semibold text-slate-900">{d.consultation_fee} SAR</span></div>
              <div className="font-mono-num" dir="ltr">{d.phone} · {d.email}</div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={lang === 'ar' ? 'إضافة طبيب جديد' : 'Add Physician'}>
        <form onSubmit={handleAdd} className="space-y-3 text-xs">
          <input required placeholder={lang === 'ar' ? 'اسم الطبيب (عربي) *' : 'Doctor Name (Arabic) *'} value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          <input placeholder={lang === 'ar' ? 'اسم الطبيب (إنجليزي)' : 'Doctor Name (English)'} value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          <input required placeholder={lang === 'ar' ? 'التخصص (عربي) *' : 'Specialty (Arabic) *'} value={form.specialty_ar} onChange={(e) => setForm({ ...form, specialty_ar: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder={lang === 'ar' ? 'رقم الترخيص *' : 'License # *'} value={form.license_no} onChange={(e) => setForm({ ...form, license_no: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg font-mono-num" />
            <input required type="number" placeholder={lang === 'ar' ? 'رسوم الكشف' : 'Fee (SAR)'} value={form.consultation_fee} onChange={(e) => setForm({ ...form, consultation_fee: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg font-mono-num" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder={lang === 'ar' ? 'الجوال *' : 'Phone *'} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg font-mono-num" dir="ltr" />
            <input required type="email" placeholder={lang === 'ar' ? 'البريد الإلكتروني *' : 'Email *'} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg" dir="ltr" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg">{lang === 'ar' ? 'إلغاء' : 'Cancel'}</button>
            <button type="submit" className="px-4 py-2 bg-teal-700 text-white rounded-lg font-medium">{lang === 'ar' ? 'حفظ' : 'Save'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function StaffView({
  user,
  lang,
  onManagePermissions,
}: {
  user: AuthUser;
  lang: Language;
  onManagePermissions?: () => void;
}) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name_ar: '',
    name_en: '',
    position_ar: '',
    position_en: '',
    department: 'Nursing',
    phone: '',
    email: '',
    shift: 'morning',
  });

  const load = useCallback(async () => {
    const res = await apiFetch('/api/staff');
    setStaff(res.staff || []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/staff', { method: 'POST', body: JSON.stringify(form) });
    setOpen(false);
    await load();
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'إدارة الموظفين' : 'Clinic Staff Directory'}
        subtitle={lang === 'ar' ? 'التمريض، المختبر، الاستقبال، والإدارة المالية' : 'Nursing, laboratory, front desk, and finance team'}
        action={
          user.role === 'admin' && (
            <div className="flex items-center gap-2 flex-wrap">
              {onManagePermissions && (
                <button
                  type="button"
                  onClick={onManagePermissions}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium"
                >
                  <ShieldCheck className="w-4 h-4 text-teal-700" />
                  <span>{lang === 'ar' ? 'تخصيص صلاحيات الموظفين' : 'Manage Staff Permissions'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إضافة موظف' : 'Add Staff'}</span>
              </button>
            </div>
          )
        }
      />

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-xs text-start">
          <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الاسم' : 'Name'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المسمى الوظيفي' : 'Position'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'القسم' : 'Department'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الفترة' : 'Shift'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التواصل' : 'Contact'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {staff.map((m) => (
              <tr key={m.id}>
                <td className="py-3 px-4 font-semibold text-slate-900">{lang === 'ar' ? m.name_ar : m.name_en}</td>
                <td className="py-3 px-4 text-slate-700">{lang === 'ar' ? m.position_ar : m.position_en}</td>
                <td className="py-3 px-4 text-slate-600">{m.department}</td>
                <td className="py-3 px-4 text-slate-600">{m.shift}</td>
                <td className="py-3 px-4 font-mono-num text-slate-600" dir="ltr">{m.phone} · {m.email}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={lang === 'ar' ? 'إضافة موظف جديد' : 'Add Staff Member'}>
        <form onSubmit={handleAdd} className="space-y-3 text-xs">
          <input required placeholder={lang === 'ar' ? 'الاسم (عربي) *' : 'Name (Arabic) *'} value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          <input required placeholder={lang === 'ar' ? 'المسمى الوظيفي (عربي) *' : 'Position (Arabic) *'} value={form.position_ar} onChange={(e) => setForm({ ...form, position_ar: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder={lang === 'ar' ? 'القسم' : 'Department'} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg" />
            <select value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg">
              <option value="morning">{lang === 'ar' ? 'صباحي' : 'Morning'}</option>
              <option value="evening">{lang === 'ar' ? 'مسائي' : 'Evening'}</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder={lang === 'ar' ? 'الجوال *' : 'Phone *'} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg font-mono-num" dir="ltr" />
            <input required type="email" placeholder={lang === 'ar' ? 'البريد الإلكتروني *' : 'Email *'} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg" dir="ltr" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg">{lang === 'ar' ? 'إلغاء' : 'Cancel'}</button>
            <button type="submit" className="px-4 py-2 bg-teal-700 text-white rounded-lg font-medium">{lang === 'ar' ? 'حفظ' : 'Save'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
