import React, { useCallback, useEffect, useState } from 'react';
import { CalendarPlus, CheckCircle2, Search, XCircle } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { Appointment, AuthUser, Doctor, Language, Patient } from '../../types.ts';
import { EmptyState, Modal, SectionHeader, StatusTag } from '../UiPrimitives.tsx';

export function AppointmentsView({ user, lang }: { user: AuthUser; lang: Language }) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    patient_id: '',
    doctor_id: '',
    appointment_date: new Date().toISOString().slice(0, 10),
    appointment_time: '10:00',
    reason: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (dateFilter) qs.set('date', dateFilter);

      const requests: Promise<any>[] = [
        apiFetch(`/api/appointments?${qs.toString()}`),
        apiFetch('/api/doctors'),
      ];
      if (user.role !== 'patient') {
        requests.push(apiFetch('/api/patients'));
      }

      const [aRes, dRes, pRes] = await Promise.all(requests);
      setAppointments(aRes.appointments || []);
      setDoctors(dRes.doctors || []);
      if (pRes) setPatients(pRes.patients || []);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, dateFilter, user.role]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openNew = () => {
    setEditing(null);
    setForm({
      patient_id: user.role === 'patient' ? String(user.patientId || '') : String(patients[0]?.id || ''),
      doctor_id: String(doctors[0]?.id || ''),
      appointment_date: new Date().toISOString().slice(0, 10),
      appointment_time: '10:00',
      reason: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (a: Appointment) => {
    setEditing(a);
    setForm({
      patient_id: String(a.patient_id),
      doctor_id: String(a.doctor_id),
      appointment_date: a.appointment_date,
      appointment_time: a.appointment_time,
      reason: a.reason,
      notes: a.notes,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await apiFetch(`/api/appointments/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          doctor_id: Number(form.doctor_id),
          appointment_date: form.appointment_date,
          appointment_time: form.appointment_time,
          reason: form.reason,
          notes: form.notes,
        }),
      });
    } else {
      await apiFetch('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          patient_id: user.role === 'patient' ? user.patientId : Number(form.patient_id),
          doctor_id: Number(form.doctor_id),
          appointment_date: form.appointment_date,
          appointment_time: form.appointment_time,
          reason: form.reason,
          notes: form.notes,
        }),
      });
    }
    setModalOpen(false);
    await loadData();
  };

  const changeStatus = async (id: number, status: string) => {
    await apiFetch(`/api/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadData();
  };

  const filtered = appointments.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (a.patient_name_ar || '').toLowerCase().includes(q) ||
      (a.patient_name_en || '').toLowerCase().includes(q) ||
      (a.doctor_name_ar || '').toLowerCase().includes(q) ||
      (a.mrn || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <SectionHeader
        title={
          user.role === 'patient'
            ? lang === 'ar'
              ? 'مواعيدي وحجز موعد جديد'
              : 'My Appointments & Booking'
            : lang === 'ar'
            ? 'إدارة المواعيد'
            : 'Appointments Management'
        }
        subtitle={
          lang === 'ar'
            ? 'إنشاء وتعديل وإلغاء المواعيد ومتابعة تسجيل الحضور'
            : 'Schedule, reschedule, cancel, and track patient check-ins'
        }
        action={
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>
              {user.role === 'patient'
                ? lang === 'ar'
                  ? 'طلب حجز موعد'
                  : 'Request Appointment'
                : lang === 'ar'
                ? 'حجز موعد جديد'
                : 'New Appointment'}
            </span>
          </button>
        }
      />

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'بحث بالمريض أو الطبيب...' : 'Search patient or doctor...'}
            className="w-full ps-9 pe-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-num"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
        >
          <option value="">{lang === 'ar' ? 'جميع الحالات' : 'All Statuses'}</option>
          <option value="scheduled">{lang === 'ar' ? 'مجدول' : 'Scheduled'}</option>
          <option value="checked_in">{lang === 'ar' ? 'تم التسجيل' : 'Checked In'}</option>
          <option value="waiting">{lang === 'ar' ? 'في الانتظار' : 'Waiting'}</option>
          <option value="in_consultation">{lang === 'ar' ? 'تحت الكشف' : 'In Consultation'}</option>
          <option value="completed">{lang === 'ar' ? 'مكتمل' : 'Completed'}</option>
          <option value="cancelled">{lang === 'ar' ? 'ملغى' : 'Cancelled'}</option>
        </select>
        {(dateFilter || statusFilter || search) && (
          <button
            type="button"
            onClick={() => {
              setDateFilter('');
              setStatusFilter('');
              setSearch('');
            }}
            className="px-3 py-2 text-xs text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg"
          >
            {lang === 'ar' ? 'مسح' : 'Clear'}
          </button>
        )}
      </div>

      {!loading && filtered.length === 0 ? (
        <EmptyState
          title={lang === 'ar' ? 'لا توجد مواعيد مطابقة' : 'No appointments found'}
          description={
            lang === 'ar' ? 'يمكنك حجز موعد جديد باستخدام الزر أعلاه.' : 'Create a new appointment above.'
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'التاريخ والوقت' : 'Date & Time'}</th>
                  {user.role !== 'patient' && (
                    <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'المريض' : 'Patient'}</th>
                  )}
                  <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'الطبيب' : 'Physician'}</th>
                  <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'السبب' : 'Reason'}</th>
                  <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                  <th className="py-3 px-4 text-end font-medium">{lang === 'ar' ? 'الإجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono-num">
                      <div className="font-semibold text-slate-900">{a.appointment_date}</div>
                      <div className="text-[11px] text-slate-500">{a.appointment_time}</div>
                    </td>
                    {user.role !== 'patient' && (
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">
                          {lang === 'ar' ? a.patient_name_ar : a.patient_name_en}
                        </div>
                        <div className="text-[11px] font-mono-num text-slate-500">{a.mrn}</div>
                      </td>
                    )}
                    <td className="py-3 px-4">
                      <div className="text-slate-900 font-medium">
                        {lang === 'ar' ? a.doctor_name_ar : a.doctor_name_en}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {lang === 'ar' ? a.specialty_ar : a.specialty_en}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-xs truncate">{a.reason || '—'}</td>
                    <td className="py-3 px-4">
                      <StatusTag status={a.status} lang={lang} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {user.role !== 'patient' && a.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => void changeStatus(a.id, 'checked_in')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-800 font-medium"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'تسجيل حضور' : 'Check In'}</span>
                          </button>
                        )}
                        {user.role !== 'patient' && a.status !== 'cancelled' && a.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => openEdit(a)}
                            className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
                          >
                            {lang === 'ar' ? 'تعديل' : 'Edit'}
                          </button>
                        )}
                        {a.status !== 'cancelled' && a.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => void changeStatus(a.id, 'cancelled')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-rose-200 hover:bg-rose-50 text-rose-700 font-medium"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'إلغاء' : 'Cancel'}</span>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? lang === 'ar'
              ? 'تعديل الموعد'
              : 'Reschedule Appointment'
            : lang === 'ar'
            ? 'حجز موعد جديد'
            : 'Book New Appointment'
        }
      >
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          {user.role !== 'patient' && !editing && (
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'المريض *' : 'Patient *'}
              </label>
              <select
                required
                value={form.patient_id}
                onChange={(e) => setForm({ ...form, patient_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                <option value="">{lang === 'ar' ? 'اختر المريض' : 'Select Patient'}</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.mrn} · {lang === 'ar' ? p.full_name_ar : p.full_name_en}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'الطبيب *' : 'Physician *'}
            </label>
            <select
              required
              value={form.doctor_id}
              onChange={(e) => setForm({ ...form, doctor_id: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            >
              <option value="">{lang === 'ar' ? 'اختر الطبيب' : 'Select Physician'}</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {lang === 'ar' ? d.name_ar : d.name_en} ({lang === 'ar' ? d.specialty_ar : d.specialty_en})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'التاريخ *' : 'Date *'}
              </label>
              <input
                type="date"
                required
                value={form.appointment_date}
                onChange={(e) => setForm({ ...form, appointment_date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'الوقت *' : 'Time *'}
              </label>
              <input
                type="time"
                required
                value={form.appointment_time}
                onChange={(e) => setForm({ ...form, appointment_time: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'سبب الزيارة' : 'Reason for Visit'}
            </label>
            <input
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              placeholder={lang === 'ar' ? 'كشف دوري / استشارة / متابعة...' : 'Consultation / Follow-up...'}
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
              className="px-4 py-2 rounded-lg bg-teal-700 text-white font-medium"
            >
              {lang === 'ar' ? 'تأكيد الموعد' : 'Confirm Appointment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
