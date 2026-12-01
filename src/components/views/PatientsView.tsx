import React, { useCallback, useEffect, useState } from 'react';
import { FileHeart, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { hasSectionAccess } from '../../i18n.ts';
import { apiFetch } from '../../lib/api.ts';
import type { AuthUser, Language, Patient } from '../../types.ts';
import { EmptyState, Modal, SectionHeader } from '../UiPrimitives.tsx';

const EMPTY_FORM = {
  full_name_ar: '',
  full_name_en: '',
  national_id: '',
  dob: '1990-01-01',
  gender: 'male' as 'male' | 'female',
  blood_type: 'O+',
  phone: '',
  email: '',
  address: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
  insurance_provider: '',
  insurance_number: '',
};

export function PatientsView({
  user,
  lang,
  onOpenEmr,
}: {
  user: AuthUser;
  lang: Language;
  onOpenEmr: (patientId: number) => void;
}) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState('');
  const [gender, setGender] = useState('');
  const [sort, setSort] = useState('newest');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');

  const loadPatients = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (gender) qs.set('gender', gender);
      if (sort) qs.set('sort', sort);
      const res = await apiFetch<{ patients: Patient[] }>(`/api/patients?${qs.toString()}`);
      setPatients(res.patients || []);
    } finally {
      setLoading(false);
    }
  }, [search, gender, sort]);

  useEffect(() => {
    void loadPatients();
  }, [loadPatients]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (p: Patient) => {
    setEditingId(p.id);
    setForm({
      full_name_ar: p.full_name_ar,
      full_name_en: p.full_name_en,
      national_id: p.national_id,
      dob: p.dob,
      gender: p.gender,
      blood_type: p.blood_type,
      phone: p.phone,
      email: p.email,
      address: p.address,
      emergency_contact_name: p.emergency_contact_name,
      emergency_contact_phone: p.emergency_contact_phone,
      insurance_provider: p.insurance_provider,
      insurance_number: p.insurance_number,
    });
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await apiFetch(`/api/patients/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiFetch('/api/patients', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setModalOpen(false);
      await loadPatients();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDelete = async (p: Patient) => {
    await apiFetch(`/api/patients/${p.id}`, { method: 'DELETE' });
    await loadPatients();
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'سجل المرضى' : 'Patient Registry'}
        subtitle={
          lang === 'ar'
            ? 'إضافة وتعديل وبحث المرضى وربط كل مريض بسجله الطبي الإلكتروني'
            : 'Register, search, filter, and open individual electronic medical records'
        }
        action={
          user.role !== 'patient' ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تسجيل مريض جديد' : 'Register Patient'}</span>
            </button>
          ) : null
        }
      />

      {/* Search, Filter & Sort Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              lang === 'ar'
                ? 'بحث بالاسم، رقم الملف (MRN)، الهوية، أو الجوال...'
                : 'Search by name, MRN, national ID, or phone...'
            }
            className="w-full ps-9 pe-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
          />
        </div>
        <select
          value={gender}
          onChange={(e) => setGender(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
        >
          <option value="">{lang === 'ar' ? 'كل الأجناس' : 'All Genders'}</option>
          <option value="male">{lang === 'ar' ? 'ذكر' : 'Male'}</option>
          <option value="female">{lang === 'ar' ? 'أنثى' : 'Female'}</option>
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
        >
          <option value="newest">{lang === 'ar' ? 'الأحدث تسجيلاً' : 'Newest First'}</option>
          <option value="name_asc">{lang === 'ar' ? 'الاسم (أ-ي)' : 'Name (A-Z)'}</option>
          <option value="mrn_asc">{lang === 'ar' ? 'رقم الملف (MRN)' : 'MRN Ascending'}</option>
        </select>
      </div>

      {/* Table */}
      {!loading && patients.length === 0 ? (
        <EmptyState
          title={lang === 'ar' ? 'لا يوجد مرضى مطابقون' : 'No matching patients'}
          description={
            lang === 'ar'
              ? 'قم بتعديل كلمات البحث أو تسجيل ملف مريض جديد.'
              : 'Adjust your search filters or register a new patient.'
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'رقم الملف' : 'MRN'}</th>
                  <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'اسم المريض' : 'Patient Name'}</th>
                  <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'الهوية / الميلاد' : 'ID / DOB'}</th>
                  <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'الجنس / الفصيلة' : 'Sex / Blood'}</th>
                  <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'الجوال والتأمين' : 'Phone & Insurance'}</th>
                  <th className="py-3 px-4 text-end font-medium">{lang === 'ar' ? 'الإجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono-num font-semibold text-teal-800">{p.mrn}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {lang === 'ar' ? p.full_name_ar : p.full_name_en}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {lang === 'ar' ? p.full_name_en : p.full_name_ar}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono-num text-slate-600">
                      <div>{p.national_id}</div>
                      <div className="text-[11px] text-slate-400">{p.dob}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {p.gender === 'male'
                        ? lang === 'ar'
                          ? 'ذكر'
                          : 'Male'
                        : lang === 'ar'
                        ? 'أنثى'
                        : 'Female'}{' '}
                      · <span className="font-mono-num font-semibold">{p.blood_type}</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono-num text-slate-800" dir="ltr">
                        {p.phone}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {p.insurance_provider || (lang === 'ar' ? 'نقدي' : 'Self Pay')}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {hasSectionAccess(user, 'emr') && (
                          <button
                            type="button"
                            onClick={() => onOpenEmr(p.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-medium whitespace-nowrap"
                          >
                            <FileHeart className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'السجل الطبي' : 'EMR'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                          aria-label="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {user.role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(p)}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 text-rose-600"
                            aria-label="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Patient Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingId
            ? lang === 'ar'
              ? 'تعديل بيانات المريض'
              : 'Edit Patient Profile'
            : lang === 'ar'
            ? 'تسجيل مريض جديد'
            : 'Register New Patient'
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'الاسم الكامل (عربي) *' : 'Full Name (Arabic) *'}
              </label>
              <input
                required
                value={form.full_name_ar}
                onChange={(e) => setForm({ ...form, full_name_ar: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'الاسم الكامل (إنجليزي)' : 'Full Name (English)'}
              </label>
              <input
                value={form.full_name_en}
                onChange={(e) => setForm({ ...form, full_name_en: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'رقم الهوية / الإقامة *' : 'National ID *'}
              </label>
              <input
                required
                value={form.national_id}
                onChange={(e) => setForm({ ...form, national_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'تاريخ الميلاد *' : 'Date of Birth *'}
              </label>
              <input
                type="date"
                required
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'الجنس' : 'Gender'}
              </label>
              <select
                value={form.gender}
                onChange={(e) =>
                  setForm({ ...form, gender: e.target.value as 'male' | 'female' })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                <option value="male">{lang === 'ar' ? 'ذكر' : 'Male'}</option>
                <option value="female">{lang === 'ar' ? 'أنثى' : 'Female'}</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'فصيلة الدم' : 'Blood Type'}
              </label>
              <select
                value={form.blood_type}
                onChange={(e) => setForm({ ...form, blood_type: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
              >
                {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'رقم الجوال *' : 'Mobile Phone *'}
              </label>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'شركة التأمين' : 'Insurance Provider'}
              </label>
              <input
                value={form.insurance_provider}
                onChange={(e) => setForm({ ...form, insurance_provider: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'رقم بوليصة التأمين' : 'Insurance Number'}
              </label>
              <input
                value={form.insurance_number}
                onChange={(e) => setForm({ ...form, insurance_number: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'جهة اتصال الطوارئ' : 'Emergency Contact Name'}
              </label>
              <input
                value={form.emergency_contact_name}
                onChange={(e) =>
                  setForm({ ...form, emergency_contact_name: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'جوال الطوارئ' : 'Emergency Phone'}
              </label>
              <input
                value={form.emergency_contact_phone}
                onChange={(e) =>
                  setForm({ ...form, emergency_contact_phone: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
                dir="ltr"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'العنوان' : 'Address'}
            </label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-medium"
            >
              {lang === 'ar' ? 'حفظ البيانات' : 'Save Patient'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
