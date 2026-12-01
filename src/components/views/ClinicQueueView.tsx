import React, { useCallback, useEffect, useState } from 'react';
import { DoorOpen, Plus, RefreshCw } from 'lucide-react';
import { DAYS_AR, DAYS_EN, hasSectionAccess } from '../../i18n.ts';
import { apiFetch } from '../../lib/api.ts';
import type { Appointment, AuthUser, ClinicRoom, Doctor, DoctorSchedule, Language } from '../../types.ts';
import { Modal, SectionHeader, StatusTag } from '../UiPrimitives.tsx';

export function ClinicQueueView({
  user,
  lang,
  onOpenEmr,
}: {
  user: AuthUser;
  lang: Language;
  onOpenEmr: (patientId: number) => void;
}) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [queue, setQueue] = useState<Appointment[]>([]);
  const [rooms, setRooms] = useState<ClinicRoom[]>([]);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [schedModalOpen, setSchedModalOpen] = useState(false);

  const [newRoom, setNewRoom] = useState({
    room_number: '',
    name_ar: '',
    name_en: '',
    floor: '1',
    room_type: 'consultation',
  });
  const [newSched, setNewSched] = useState({
    doctor_id: '',
    day_of_week: '0',
    start_time: '09:00',
    end_time: '16:00',
    room_id: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [qRes, dRes] = await Promise.all([
        apiFetch(`/api/queue?date=${encodeURIComponent(date)}`),
        apiFetch('/api/doctors'),
      ]);
      setQueue(qRes.queue || []);
      setRooms(qRes.rooms || []);
      setSchedules(qRes.schedules || []);
      setDoctors(dRes.doctors || []);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateApptStatus = async (id: number, status: string) => {
    await apiFetch(`/api/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadData();
  };

  const updateRoomStatus = async (id: number, status: string) => {
    await apiFetch(`/api/rooms/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadData();
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(newRoom),
    });
    setRoomModalOpen(false);
    setNewRoom({ room_number: '', name_ar: '', name_en: '', floor: '1', room_type: 'consultation' });
    await loadData();
  };

  const handleAddSched = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/schedules', {
      method: 'POST',
      body: JSON.stringify({
        ...newSched,
        doctor_id: Number(newSched.doctor_id),
        day_of_week: Number(newSched.day_of_week),
        room_id: newSched.room_id ? Number(newSched.room_id) : null,
      }),
    });
    setSchedModalOpen(false);
    await loadData();
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={lang === 'ar' ? 'إدارة العيادة وتنظيم قائمة الانتظار' : 'Clinic Operations & Queue Board'}
        subtitle={
          lang === 'ar'
            ? 'تسجيل الوصول، متابعة حالات الانتظار والكشف، إدارة غرف العيادة وجداول الأطباء'
            : 'Patient check-in, waiting queue progression, consultation rooms, and physician duty schedules'
        }
        action={
          <>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white font-mono-num"
            />
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-white hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
            </button>
          </>
        }
      />

      {/* Queue Board Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            {lang === 'ar' ? 'قائمة انتظار المواعيد' : 'Appointment Queue'} ({queue.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 text-start font-medium">{lang === 'ar' ? 'الدور' : 'Queue #'}</th>
                <th className="py-2.5 px-4 text-start font-medium">{lang === 'ar' ? 'المريض' : 'Patient'}</th>
                <th className="py-2.5 px-4 text-start font-medium">{lang === 'ar' ? 'الطبيب والغرفة' : 'Doctor & Room'}</th>
                <th className="py-2.5 px-4 text-start font-medium">{lang === 'ar' ? 'الموعد' : 'Time'}</th>
                <th className="py-2.5 px-4 text-start font-medium">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="py-2.5 px-4 text-end font-medium">{lang === 'ar' ? 'تحويل الحالة' : 'Workflow Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    {lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}
                  </td>
                </tr>
              ) : queue.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    {lang === 'ar' ? 'لا توجد مواعيد في هذا التاريخ' : 'No appointments scheduled for this date'}
                  </td>
                </tr>
              ) : (
                queue.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono-num font-bold text-slate-900">
                      {item.queue_number ? `#${item.queue_number}` : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {lang === 'ar' ? item.patient_name_ar : item.patient_name_en}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono-num">
                        {item.mrn} · {item.reason || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800">
                        {lang === 'ar' ? item.doctor_name_ar : item.doctor_name_en}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono-num">
                        {item.room_number ? `${item.room_number}` : '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono-num text-slate-600">{item.appointment_time}</td>
                    <td className="py-3 px-4">
                      <StatusTag status={item.status} lang={lang} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {item.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => void updateApptStatus(item.id, 'checked_in')}
                            className="px-2.5 py-1 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-800 font-medium whitespace-nowrap"
                          >
                            {lang === 'ar' ? 'تسجيل وصول' : 'Check In'}
                          </button>
                        )}
                        {(item.status === 'scheduled' || item.status === 'checked_in') && (
                          <button
                            type="button"
                            onClick={() => void updateApptStatus(item.id, 'waiting')}
                            className="px-2.5 py-1 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 font-medium whitespace-nowrap"
                          >
                            {lang === 'ar' ? 'للانتظار' : 'Move to Waiting'}
                          </button>
                        )}
                        {(item.status === 'checked_in' || item.status === 'waiting') && (
                          <button
                            type="button"
                            onClick={() => void updateApptStatus(item.id, 'in_consultation')}
                            className="px-2.5 py-1 rounded-md bg-teal-700 hover:bg-teal-800 text-white font-medium whitespace-nowrap"
                          >
                            {lang === 'ar' ? 'إدخال للكشف' : 'Start Consult'}
                          </button>
                        )}
                        {item.status === 'in_consultation' && (
                          <button
                            type="button"
                            onClick={() => void updateApptStatus(item.id, 'completed')}
                            className="px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white font-medium whitespace-nowrap"
                          >
                            {lang === 'ar' ? 'إكمال الكشف' : 'Complete'}
                          </button>
                        )}
                        {hasSectionAccess(user, 'emr') && (
                          <button
                            type="button"
                            onClick={() => onOpenEmr(item.patient_id)}
                            className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium whitespace-nowrap"
                          >
                            {lang === 'ar' ? 'السجل' : 'EMR'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Clinic Rooms & Doctor Schedules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Rooms */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === 'ar' ? 'غرف العيادة' : 'Clinic Rooms'}
            </h3>
            {(user.role === 'admin' || user.role === 'receptionist' || user.role === 'nurse') && (
              <button
                type="button"
                onClick={() => setRoomModalOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'إضافة غرفة' : 'Add Room'}</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {rooms.map((room) => (
              <div
                key={room.id}
                className="p-3.5 rounded-lg border border-slate-200 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <DoorOpen className="w-3.5 h-3.5 text-teal-700" />
                      <span className="text-xs font-bold font-mono-num text-slate-900">
                        {room.room_number}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-slate-700 mt-1">
                      {lang === 'ar' ? room.name_ar : room.name_en}
                    </div>
                  </div>
                  <StatusTag status={room.status} lang={lang} />
                </div>
                {(user.role === 'admin' || user.role === 'receptionist' || user.role === 'nurse') && (
                  <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                    {(['available', 'occupied', 'maintenance'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => void updateRoomStatus(room.id, st)}
                        className={`px-2 py-1 rounded text-[11px] font-medium ${
                          room.status === st
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {st === 'available'
                          ? lang === 'ar'
                            ? 'متاحة'
                            : 'Avail'
                          : st === 'occupied'
                          ? lang === 'ar'
                            ? 'مشغولة'
                            : 'Busy'
                          : lang === 'ar'
                          ? 'صيانة'
                          : 'Maint'}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Doctor Schedules */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === 'ar' ? 'جداول دوام الأطباء' : 'Physician Duty Schedules'}
            </h3>
            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => setSchedModalOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'إضافة دوام' : 'Add Shift'}</span>
              </button>
            )}
          </div>
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3 text-start font-medium">{lang === 'ar' ? 'الطبيب' : 'Doctor'}</th>
                  <th className="py-2 px-3 text-start font-medium">{lang === 'ar' ? 'اليوم' : 'Day'}</th>
                  <th className="py-2 px-3 text-start font-medium">{lang === 'ar' ? 'الفترة' : 'Hours'}</th>
                  <th className="py-2 px-3 text-start font-medium">{lang === 'ar' ? 'الغرفة' : 'Room'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schedules.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 px-3 font-medium text-slate-900">
                      {lang === 'ar' ? s.doctor_name_ar : s.doctor_name_en}
                    </td>
                    <td className="py-2 px-3 text-slate-600">
                      {lang === 'ar' ? DAYS_AR[s.day_of_week] : DAYS_EN[s.day_of_week]}
                    </td>
                    <td className="py-2 px-3 font-mono-num text-slate-700">
                      {s.start_time} - {s.end_time}
                    </td>
                    <td className="py-2 px-3 font-mono-num text-slate-500">{s.room_number || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Room Modal */}
      <Modal
        open={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title={lang === 'ar' ? 'إضافة غرفة عيادة جديدة' : 'Add Clinic Room'}
      >
        <form onSubmit={handleAddRoom} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'رقم الغرفة' : 'Room Number'}
            </label>
            <input
              required
              value={newRoom.room_number}
              onChange={(e) => setNewRoom({ ...newRoom, room_number: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              placeholder="C-106"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'اسم الغرفة (عربي)' : 'Room Name (Arabic)'}
            </label>
            <input
              required
              value={newRoom.name_ar}
              onChange={(e) => setNewRoom({ ...newRoom, name_ar: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'اسم الغرفة (إنجليزي)' : 'Room Name (English)'}
            </label>
            <input
              value={newRoom.name_en}
              onChange={(e) => setNewRoom({ ...newRoom, name_en: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRoomModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-teal-700 text-white font-medium"
            >
              {lang === 'ar' ? 'حفظ' : 'Save Room'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Schedule Modal */}
      <Modal
        open={schedModalOpen}
        onClose={() => setSchedModalOpen(false)}
        title={lang === 'ar' ? 'إضافة جدول دوام طبيب' : 'Add Doctor Shift'}
      >
        <form onSubmit={handleAddSched} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'الطبيب' : 'Doctor'}
            </label>
            <select
              required
              value={newSched.doctor_id}
              onChange={(e) => setNewSched({ ...newSched, doctor_id: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            >
              <option value="">{lang === 'ar' ? 'اختر الطبيب' : 'Select Doctor'}</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {lang === 'ar' ? d.name_ar : d.name_en}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'اليوم' : 'Day'}
              </label>
              <select
                value={newSched.day_of_week}
                onChange={(e) => setNewSched({ ...newSched, day_of_week: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                {DAYS_AR.map((d, idx) => (
                  <option key={idx} value={idx}>
                    {lang === 'ar' ? d : DAYS_EN[idx]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'الغرفة' : 'Room'}
              </label>
              <select
                value={newSched.room_id}
                onChange={(e) => setNewSched({ ...newSched, room_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                <option value="">{lang === 'ar' ? 'اختياري' : 'Optional'}</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.room_number}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'من' : 'Start Time'}
              </label>
              <input
                type="time"
                value={newSched.start_time}
                onChange={(e) => setNewSched({ ...newSched, start_time: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'إلى' : 'End Time'}
              </label>
              <input
                type="time"
                value={newSched.end_time}
                onChange={(e) => setNewSched({ ...newSched, end_time: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSchedModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-teal-700 text-white font-medium"
            >
              {lang === 'ar' ? 'حفظ' : 'Save Shift'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
