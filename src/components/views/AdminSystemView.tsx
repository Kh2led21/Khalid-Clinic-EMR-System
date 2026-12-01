import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Plus, RotateCcw, Search, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import {
  ALL_NAV_SECTIONS,
  getDefaultSectionsForRole,
  NAV_LABELS,
  ROLE_LABELS,
} from '../../i18n.ts';
import { apiFetch } from '../../lib/api.ts';
import type { AuditLog, Language, NavSection, NotificationItem, UserRole } from '../../types.ts';
import { Modal, SectionHeader } from '../UiPrimitives.tsx';

// 1. NOTIFICATIONS CENTER
export function NotificationsView({
  lang,
  onNotificationsUpdated,
}: {
  lang: Language;
  onNotificationsUpdated: () => void;
}) {
  const [items, setItems] = useState<NotificationItem[]>([]);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/notifications');
    setItems(res.notifications || []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const markRead = async (id: number) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    await load();
    onNotificationsUpdated();
  };

  const markAllRead = async () => {
    await apiFetch('/api/notifications/mark-all-read', { method: 'POST' });
    await load();
    onNotificationsUpdated();
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'الإشعارات والتنبيهات' : 'Notifications Center'}
        subtitle={lang === 'ar' ? 'تنبيهات فورية مخصصة حسب صلاحيات حسابك' : 'Role-scoped clinical and operational notifications'}
        action={
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            <CheckCheck className="w-4 h-4 text-teal-700" />
            <span>{lang === 'ar' ? 'تحديد الكل كمقروء' : 'Mark all as read'}</span>
          </button>
        }
      />

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {items.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500">
            {lang === 'ar' ? 'لا توجد إشعارات حالياً' : 'No notifications'}
          </p>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex items-start justify-between gap-4 ${
                n.is_read === 0 ? 'bg-teal-50/35' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-slate-100 text-teal-700 shrink-0 mt-0.5">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="space-y-1 text-xs">
                  <div className="font-semibold text-slate-900">
                    {lang === 'ar' ? n.title_ar : n.title_en}
                  </div>
                  <p className="text-slate-600">{lang === 'ar' ? n.message_ar : n.message_en}</p>
                  <div className="text-[11px] font-mono-num text-slate-400">{n.created_at}</div>
                </div>
              </div>
              {n.is_read === 0 && (
                <button
                  type="button"
                  onClick={() => void markRead(n.id)}
                  className="text-xs font-medium text-teal-700 hover:underline shrink-0"
                >
                  {lang === 'ar' ? 'تحديد كمقروء' : 'Mark read'}
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// 2. AUDIT LOGS (Admin Only)
export function AuditLogsView({ lang }: { lang: Language }) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch(`/api/audit-logs?search=${encodeURIComponent(search)}`);
    setLogs(res.logs || []);
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'سجل العمليات والمراقبة الأمنية' : 'Security & Operations Audit Log'}
        subtitle={lang === 'ar' ? 'توثيق دائم لجميع عمليات الدخول والتعديل والحذف والوصول للسجلات' : 'Immutable trail of logins, patient updates, clinical entries, and billing events'}
      />

      <div className="bg-white border border-slate-200 rounded-xl p-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'بحث بالبريد، الحدث، أو التفاصيل...' : 'Search by user email, action, or details...'}
            className="w-full ps-9 pe-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الوقت' : 'Timestamp'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المستخدم' : 'User'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'العملية' : 'Action'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الكيان' : 'Entity'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التفاصيل' : 'Details'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-4 font-mono-num text-slate-500 whitespace-nowrap">{l.created_at}</td>
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-slate-900">{l.user_email}</div>
                    <div className="text-[11px] text-slate-400">{l.user_role}</div>
                  </td>
                  <td className="py-2.5 px-4 font-mono-num font-semibold text-teal-800">{l.action}</td>
                  <td className="py-2.5 px-4 font-mono-num text-slate-600">{l.entity_type} #{l.entity_id}</td>
                  <td className="py-2.5 px-4 text-slate-600">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface ManagedUser {
  id: number;
  email: string;
  role: UserRole;
  full_name_ar: string;
  full_name_en: string;
  phone: string;
  is_active: number;
  created_at: string;
  permissions: NavSection[];
  has_custom_permissions: boolean;
}

// 3. SETTINGS, STAFF ACCOUNTS & INDIVIDUAL PERMISSIONS (Admin Only)
export function SettingsView({ lang }: { lang: Language }) {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [userSuccessMsg, setUserSuccessMsg] = useState('');

  // Create Staff / User Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [createErr, setCreateErr] = useState('');
  const [createForm, setCreateForm] = useState({
    email: '',
    password: '',
    role: 'nurse' as UserRole,
    full_name_ar: '',
    full_name_en: '',
    phone: '',
    specialty_ar: '',
    license_no: '',
    position_ar: '',
    department: '',
    shift: 'morning',
    permissions: getDefaultSectionsForRole('nurse') as NavSection[],
  });

  // Edit User & Permissions Modal State
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [editErr, setEditErr] = useState('');
  const [editForm, setEditForm] = useState({
    role: 'nurse' as UserRole,
    full_name_ar: '',
    full_name_en: '',
    phone: '',
    is_active: true,
    password: '',
    permissions: [] as NavSection[],
    useRoleDefaults: false,
  });

  const load = useCallback(async () => {
    const [sRes, uRes] = await Promise.all([
      apiFetch('/api/clinic-info'),
      apiFetch('/api/users'),
    ]);
    setSettings(sRes.settings || {});
    setUsers(uRes.users || []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings }),
    });
    setSavedMsg(lang === 'ar' ? 'تم حفظ الإعدادات بنجاح' : 'Settings saved permanently');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const openCreateModal = () => {
    setCreateErr('');
    setCreateForm({
      email: '',
      password: '',
      role: 'nurse',
      full_name_ar: '',
      full_name_en: '',
      phone: '',
      specialty_ar: '',
      license_no: '',
      position_ar: '',
      department: '',
      shift: 'morning',
      permissions: getDefaultSectionsForRole('nurse'),
    });
    setCreateOpen(true);
  };

  const handleCreateRoleChange = (role: UserRole) => {
    setCreateForm((prev) => ({
      ...prev,
      role,
      permissions: getDefaultSectionsForRole(role),
    }));
  };

  const toggleCreatePerm = (sec: NavSection) => {
    if (sec === 'dashboard') return;
    setCreateForm((prev) => {
      const exists = prev.permissions.includes(sec);
      const next = exists
        ? prev.permissions.filter((p) => p !== sec)
        : [...prev.permissions, sec];
      return { ...prev, permissions: next };
    });
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr('');
    try {
      await apiFetch('/api/users', {
        method: 'POST',
        body: JSON.stringify(createForm),
      });
      setCreateOpen(false);
      setUserSuccessMsg(
        lang === 'ar' ? 'تم إنشاء حساب الموظف وتعيين صلاحياته بنجاح' : 'Staff account and permissions created'
      );
      setTimeout(() => setUserSuccessMsg(''), 3500);
      await load();
    } catch (err: any) {
      setCreateErr(err.message || 'Failed to create user');
    }
  };

  const openEditModal = (u: ManagedUser) => {
    setEditErr('');
    setEditingUser(u);
    setEditForm({
      role: u.role,
      full_name_ar: u.full_name_ar,
      full_name_en: u.full_name_en,
      phone: u.phone || '',
      is_active: u.is_active === 1,
      password: '',
      permissions:
        u.permissions && u.permissions.length > 0
          ? u.permissions
          : getDefaultSectionsForRole(u.role),
      useRoleDefaults: false,
    });
  };

  const handleEditRoleChange = (role: UserRole) => {
    setEditForm((prev) => ({
      ...prev,
      role,
      permissions: getDefaultSectionsForRole(role),
    }));
  };

  const toggleEditPerm = (sec: NavSection) => {
    if (sec === 'dashboard') return;
    setEditForm((prev) => {
      const exists = prev.permissions.includes(sec);
      const next = exists
        ? prev.permissions.filter((p) => p !== sec)
        : [...prev.permissions, sec];
      return { ...prev, permissions: next, useRoleDefaults: false };
    });
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditErr('');
    try {
      await apiFetch(`/api/users/${editingUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          role: editForm.role,
          full_name_ar: editForm.full_name_ar,
          full_name_en: editForm.full_name_en,
          phone: editForm.phone,
          is_active: editForm.is_active,
          password: editForm.password || undefined,
          permissions: editForm.useRoleDefaults ? null : editForm.permissions,
        }),
      });
      setEditingUser(null);
      setUserSuccessMsg(
        lang === 'ar' ? 'تم تحديث بيانات الحساب والصلاحيات بنجاح' : 'Account and permissions updated'
      );
      setTimeout(() => setUserSuccessMsg(''), 3500);
      await load();
    } catch (err: any) {
      setEditErr(err.message || 'Failed to update user');
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.trim().toLowerCase();
    return (
      u.full_name_ar.toLowerCase().includes(q) ||
      u.full_name_en.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <SectionHeader
        title={lang === 'ar' ? 'إعدادات العيادة وإدارة الموظفين والصلاحيات' : 'Clinic Settings, Staff & Permissions'}
        subtitle={
          lang === 'ar'
            ? 'تخصيص بيانات عيادة خالد العنزي، إضافة الموظفين (استقبال، ممرض، طبيب، مدير)، وتخصيص صلاحيات كل شخص على حدة'
            : 'Configure Khalid Clinic profile, add staff accounts, and customize individual module permissions per user'
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Clinic Profile Form */}
        <form
          onSubmit={handleSaveSettings}
          className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs"
        >
          <h3 className="text-sm font-semibold text-slate-900">
            {lang === 'ar' ? 'بيانات العيادة الأساسية' : 'Clinic Profile'}
          </h3>
          {savedMsg && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
              {savedMsg}
            </div>
          )}
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'اسم العيادة (عربي)' : 'Clinic Name (AR)'}
            </label>
            <input
              value={settings.clinic_name_ar || ''}
              onChange={(e) => setSettings({ ...settings, clinic_name_ar: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'اسم العيادة (إنجليزي)' : 'Clinic Name (EN)'}
            </label>
            <input
              value={settings.clinic_name_en || ''}
              onChange={(e) => setSettings({ ...settings, clinic_name_en: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'الموقع / العنوان (عربي)' : 'Address (AR)'}
            </label>
            <input
              value={settings.address_ar || ''}
              onChange={(e) => setSettings({ ...settings, address_ar: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'الموقع / العنوان (إنجليزي)' : 'Address (EN)'}
            </label>
            <input
              value={settings.address_en || ''}
              onChange={(e) => setSettings({ ...settings, address_en: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'الهاتف' : 'Phone'}
              </label>
              <input
                value={settings.phone || ''}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}
              </label>
              <input
                value={settings.email || ''}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                dir="ltr"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {lang === 'ar' ? 'ساعات العمل' : 'Working Hours'}
            </label>
            <input
              value={settings.working_hours || ''}
              onChange={(e) => setSettings({ ...settings, working_hours: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-medium"
          >
            {lang === 'ar' ? 'حفظ الإعدادات' : 'Save Settings'}
          </button>
        </form>

        {/* Staff Accounts & Individualized Permissions Matrix */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'ar' ? 'إدارة الموظفين والصلاحيات الفردية' : 'Staff Accounts & Individual Permissions'}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {lang === 'ar'
                  ? 'أضف موظفاً جديداً (طبيب، ممرض، استقبال، مدير) أو عدّل صلاحيات أي شخص على مستوى كل قسم في النظام'
                  : 'Add staff (Doctor, Nurse, Receptionist, Admin) or customize module-by-module access per person'}
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-medium whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إضافة موظف / حساب' : 'Add Staff Account'}</span>
            </button>
          </div>

          {userSuccessMsg && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
              {userSuccessMsg}
            </div>
          )}

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'بحث عن موظف أو مستخدم بالاسم أو البريد أو الدور...'
                  : 'Search users by name, email, or role...'
              }
              className="w-full ps-9 pe-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {filteredUsers.map((u) => {
              const roleLabel = ROLE_LABELS[u.role]
                ? lang === 'ar'
                  ? ROLE_LABELS[u.role].ar
                  : ROLE_LABELS[u.role].en
                : u.role;
              return (
                <div
                  key={u.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-slate-900">
                        {lang === 'ar' ? u.full_name_ar : u.full_name_en}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]">
                        {roleLabel}
                      </span>
                      {u.is_active === 0 && (
                        <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-medium text-[11px]">
                          {lang === 'ar' ? 'موقوف' : 'Inactive'}
                        </span>
                      )}
                      {u.role !== 'patient' && (
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                            u.has_custom_permissions
                              ? 'bg-teal-50 text-teal-800'
                              : 'bg-slate-50 text-slate-500'
                          }`}
                        >
                          {u.has_custom_permissions
                            ? lang === 'ar'
                              ? `صلاحيات مخصصة (${u.permissions.length})`
                              : `Custom (${u.permissions.length})`
                            : lang === 'ar'
                            ? `افتراضي للدور (${u.permissions.length})`
                            : `Role Default (${u.permissions.length})`}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono-num text-slate-500" dir="ltr">
                      {u.email} {u.phone ? `· ${u.phone}` : ''}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditModal(u)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-teal-600 hover:text-teal-800 text-slate-700 font-medium shrink-0 self-start sm:self-center"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'ar' ? 'تعديل الحساب والصلاحيات' : 'Edit & Permissions'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Modal 1: Create New Staff / User Account with Individualized Permissions */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={lang === 'ar' ? 'إضافة موظف وتخصيص صلاحياته' : 'Add Staff & Customize Permissions'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
          {createErr && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
              {createErr}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'الاسم الكامل (عربي) *' : 'Full Name (Arabic) *'}
              </label>
              <input
                required
                value={createForm.full_name_ar}
                onChange={(e) => setCreateForm({ ...createForm, full_name_ar: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'الاسم الكامل (إنجليزي)' : 'Full Name (English)'}
              </label>
              <input
                value={createForm.full_name_en}
                onChange={(e) => setCreateForm({ ...createForm, full_name_en: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'الدور الوظيفي *' : 'Staff Role *'}
              </label>
              <select
                value={createForm.role}
                onChange={(e) => handleCreateRoleChange(e.target.value as UserRole)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="doctor">{lang === 'ar' ? 'طبيب (Doctor)' : 'Doctor'}</option>
                <option value="nurse">{lang === 'ar' ? 'ممرض / ممرضة (Nurse)' : 'Nurse'}</option>
                <option value="receptionist">{lang === 'ar' ? 'موظف استقبال (Receptionist)' : 'Receptionist'}</option>
                <option value="admin">{lang === 'ar' ? 'مدير النظام (Admin)' : 'System Admin'}</option>
                <option value="patient">{lang === 'ar' ? 'مريض (Patient)' : 'Patient'}</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'رقم الجوال' : 'Phone'}
              </label>
              <input
                value={createForm.phone}
                onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
                dir="ltr"
                placeholder="055..."
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'البريد الإلكتروني للدخول *' : 'Login Email *'}
              </label>
              <input
                required
                type="email"
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'كلمة المرور (6 أحرف فأكثر) *' : 'Password (min 6 chars) *'}
              </label>
              <input
                required
                type="password"
                minLength={6}
                value={createForm.password}
                onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                dir="ltr"
              />
            </div>
          </div>

          {createForm.role === 'doctor' && (
            <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <input
                placeholder={lang === 'ar' ? 'التخصص الطبي (مثلاً: باطنية)' : 'Medical Specialty'}
                value={createForm.specialty_ar}
                onChange={(e) => setCreateForm({ ...createForm, specialty_ar: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
              />
              <input
                placeholder={lang === 'ar' ? 'رقم الترخيص (SCFHS)' : 'License #'}
                value={createForm.license_no}
                onChange={(e) => setCreateForm({ ...createForm, license_no: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg bg-white font-mono-num"
              />
            </div>
          )}

          {(createForm.role === 'nurse' || createForm.role === 'receptionist') && (
            <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <input
                placeholder={lang === 'ar' ? 'المسمى الوظيفي' : 'Position'}
                value={createForm.position_ar}
                onChange={(e) => setCreateForm({ ...createForm, position_ar: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
              />
              <input
                placeholder={lang === 'ar' ? 'القسم' : 'Department'}
                value={createForm.department}
                onChange={(e) => setCreateForm({ ...createForm, department: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
              />
              <select
                value={createForm.shift}
                onChange={(e) => setCreateForm({ ...createForm, shift: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="morning">{lang === 'ar' ? 'فترة صباحية' : 'Morning'}</option>
                <option value="evening">{lang === 'ar' ? 'فترة مسائية' : 'Evening'}</option>
              </select>
            </div>
          )}

          {createForm.role !== 'patient' && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <ShieldCheck className="w-4 h-4 text-teal-700" />
                  <span>
                    {lang === 'ar'
                      ? 'صلاحيات الأقسام المخصصة لهذا الموظف'
                      : 'Individual Module Permissions for This Person'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setCreateForm((p) => ({ ...p, permissions: [...ALL_NAV_SECTIONS] }))
                    }
                    className="text-[11px] text-teal-700 hover:underline font-medium"
                  >
                    {lang === 'ar' ? 'تحديد الكل' : 'Select All'}
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() =>
                      setCreateForm((p) => ({
                        ...p,
                        permissions: getDefaultSectionsForRole(p.role),
                      }))
                    }
                    className="text-[11px] text-slate-600 hover:underline font-medium"
                  >
                    {lang === 'ar' ? 'افتراضي الدور' : 'Role Defaults'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ALL_NAV_SECTIONS.map((sec) => {
                  const checked = createForm.permissions.includes(sec);
                  const locked = sec === 'dashboard';
                  return (
                    <label
                      key={sec}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-teal-50/70 border-teal-300 text-teal-900 font-medium'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      } ${locked ? 'opacity-75 cursor-not-allowed' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={locked}
                        onChange={() => toggleCreatePerm(sec)}
                        className="accent-teal-700"
                      />
                      <span className="truncate">
                        {lang === 'ar' ? NAV_LABELS[sec].ar : NAV_LABELS[sec].en}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 border border-slate-200 rounded-lg text-slate-700"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-lg font-medium"
            >
              {lang === 'ar' ? 'إنشاء الحساب وحفظ الصلاحيات' : 'Create Account & Save'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 2: Edit Existing Staff Account & Individualized Permissions */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={
          editingUser
            ? lang === 'ar'
              ? `تعديل الحساب والصلاحيات: ${editingUser.full_name_ar}`
              : `Edit Account & Permissions: ${editingUser.full_name_en}`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {editingUser && (
          <form onSubmit={handleUpdateUser} className="space-y-4 text-xs">
            {editErr && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
                {editErr}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  {lang === 'ar' ? 'الاسم (عربي)' : 'Name (Arabic)'}
                </label>
                <input
                  required
                  value={editForm.full_name_ar}
                  onChange={(e) => setEditForm({ ...editForm, full_name_ar: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  {lang === 'ar' ? 'الاسم (إنجليزي)' : 'Name (English)'}
                </label>
                <input
                  value={editForm.full_name_en}
                  onChange={(e) => setEditForm({ ...editForm, full_name_en: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  {lang === 'ar' ? 'الدور الوظيفي' : 'Role'}
                </label>
                <select
                  value={editForm.role}
                  onChange={(e) => handleEditRoleChange(e.target.value as UserRole)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="admin">{lang === 'ar' ? 'مدير النظام (Admin)' : 'System Admin'}</option>
                  <option value="doctor">{lang === 'ar' ? 'طبيب (Doctor)' : 'Doctor'}</option>
                  <option value="nurse">{lang === 'ar' ? 'ممرض / ممرضة (Nurse)' : 'Nurse'}</option>
                  <option value="receptionist">{lang === 'ar' ? 'موظف استقبال (Receptionist)' : 'Receptionist'}</option>
                  <option value="patient">{lang === 'ar' ? 'مريض (Patient)' : 'Patient'}</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  {lang === 'ar' ? 'الجوال' : 'Phone'}
                </label>
                <input
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  {lang === 'ar' ? 'كلمة مرور جديدة (اختياري)' : 'New Password (optional)'}
                </label>
                <input
                  type="password"
                  minLength={6}
                  placeholder={lang === 'ar' ? 'اتركه فارغاً للإبقاء على الحالية' : 'Leave blank to keep current'}
                  value={editForm.password}
                  onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  dir="ltr"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 text-slate-800 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.is_active}
                    onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                    className="accent-teal-700"
                  />
                  <span>{lang === 'ar' ? 'الحساب نشط ويُسمح له بالدخول' : 'Account is Active'}</span>
                </label>
              </div>
            </div>

            {editForm.role !== 'patient' && (
              <div className="space-y-2.5 pt-3 border-t border-slate-200">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <ShieldCheck className="w-4 h-4 text-teal-700" />
                    <span>
                      {lang === 'ar'
                        ? 'تخصيص الصلاحيات الفردية لهذا الشخص'
                        : 'Individual Module Permissions'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEditForm((p) => ({
                          ...p,
                          permissions: [...ALL_NAV_SECTIONS],
                          useRoleDefaults: false,
                        }))
                      }
                      className="text-[11px] text-teal-700 hover:underline font-medium"
                    >
                      {lang === 'ar' ? 'تحديد الكل' : 'Select All'}
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditForm((p) => ({
                          ...p,
                          permissions: getDefaultSectionsForRole(p.role),
                          useRoleDefaults: true,
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-slate-600 hover:underline font-medium"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{lang === 'ar' ? 'استعادة الافتراضي للدور' : 'Reset to Role Defaults'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ALL_NAV_SECTIONS.map((sec) => {
                    const checked = editForm.permissions.includes(sec);
                    const locked = sec === 'dashboard';
                    return (
                      <label
                        key={sec}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-teal-50/70 border-teal-300 text-teal-900 font-medium'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        } ${locked ? 'opacity-75 cursor-not-allowed' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={locked}
                          onChange={() => toggleEditPerm(sec)}
                          className="accent-teal-700"
                        />
                        <span className="truncate">
                          {lang === 'ar' ? NAV_LABELS[sec].ar : NAV_LABELS[sec].en}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 border border-slate-200 rounded-lg text-slate-700"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-lg font-medium"
              >
                {lang === 'ar' ? 'حفظ التعديلات والصلاحيات' : 'Save Changes & Permissions'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
