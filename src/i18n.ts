import type { Language, NavSection, UserRole } from './types.ts';

export const ROLE_LABELS: Record<UserRole, { ar: string; en: string }> = {
  admin: { ar: 'مدير النظام', en: 'System Admin' },
  doctor: { ar: 'طبيب استشاري', en: 'Physician' },
  nurse: { ar: 'ممرض / ممرضة', en: 'Nurse' },
  receptionist: { ar: 'موظف استقبال', en: 'Receptionist' },
  patient: { ar: 'مريض', en: 'Patient' },
};

export const STATUS_LABELS: Record<string, { ar: string; en: string; tone: string }> = {
  scheduled: { ar: 'مجدول', en: 'Scheduled', tone: 'text-slate-700 bg-slate-100' },
  checked_in: { ar: 'تم التسجيل', en: 'Checked In', tone: 'text-sky-700 bg-sky-50' },
  waiting: { ar: 'في الانتظار', en: 'Waiting', tone: 'text-amber-700 bg-amber-50' },
  in_consultation: { ar: 'تحت الكشف', en: 'In Consultation', tone: 'text-teal-700 bg-teal-50' },
  completed: { ar: 'مكتمل', en: 'Completed', tone: 'text-emerald-700 bg-emerald-50' },
  cancelled: { ar: 'ملغى', en: 'Cancelled', tone: 'text-rose-700 bg-rose-50' },
  ordered: { ar: 'تم الطلب', en: 'Ordered', tone: 'text-slate-700 bg-slate-100' },
  sample_collected: { ar: 'تم سحب العينة', en: 'Sample Collected', tone: 'text-amber-700 bg-amber-50' },
  active: { ar: 'نشط', en: 'Active', tone: 'text-teal-700 bg-teal-50' },
  dispensed: { ar: 'تم الصرف', en: 'Dispensed', tone: 'text-emerald-700 bg-emerald-50' },
  unpaid: { ar: 'غير مدفوعة', en: 'Unpaid', tone: 'text-rose-700 bg-rose-50' },
  partial: { ar: 'مدفوعة جزئياً', en: 'Partial', tone: 'text-amber-700 bg-amber-50' },
  paid: { ar: 'مدفوعة', en: 'Paid', tone: 'text-emerald-700 bg-emerald-50' },
  available: { ar: 'متاحة', en: 'Available', tone: 'text-emerald-700 bg-emerald-50' },
  occupied: { ar: 'مشغولة', en: 'Occupied', tone: 'text-amber-700 bg-amber-50' },
  maintenance: { ar: 'صيانة', en: 'Maintenance', tone: 'text-rose-700 bg-rose-50' },
};

export const NAV_LABELS: Record<NavSection, { ar: string; en: string }> = {
  dashboard: { ar: 'لوحة التحكم الرئيسية', en: 'Dashboard' },
  queue: { ar: 'إدارة العيادة والانتظار', en: 'Clinic & Queue' },
  patients: { ar: 'إدارة المرضى', en: 'Patients' },
  appointments: { ar: 'المواعيد', en: 'Appointments' },
  emr: { ar: 'السجلات الطبية الإلكترونية', en: 'Medical Records (EMR)' },
  visits: { ar: 'الزيارات الطبية', en: 'Medical Visits' },
  diagnoses: { ar: 'التشخيصات', en: 'Diagnoses' },
  prescriptions: { ar: 'الوصفات الطبية', en: 'Prescriptions' },
  medications: { ar: 'الأدوية', en: 'Medications' },
  labs: { ar: 'طلبات ونتائج المختبر', en: 'Lab Orders & Results' },
  vitals: { ar: 'العلامات الحيوية', en: 'Vital Signs' },
  history: { ar: 'التاريخ المرضي', en: 'Medical History' },
  medical_reports: { ar: 'التقارير الطبية', en: 'Medical Reports' },
  referrals: { ar: 'التحويلات الطبية', en: 'Medical Referrals' },
  billing: { ar: 'الفواتير والمدفوعات', en: 'Billing & Payments' },
  doctors: { ar: 'إدارة الأطباء', en: 'Doctors' },
  staff: { ar: 'إدارة الموظفين', en: 'Staff' },
  notifications: { ar: 'الإشعارات', en: 'Notifications' },
  analytics: { ar: 'التقارير والإحصائيات', en: 'Reports & Analytics' },
  audit_logs: { ar: 'سجل العمليات', en: 'Audit Logs' },
  settings: { ar: 'الإعدادات', en: 'Settings' },
};

export const ALL_NAV_SECTIONS: NavSection[] = [
  'dashboard',
  'queue',
  'patients',
  'appointments',
  'emr',
  'visits',
  'diagnoses',
  'prescriptions',
  'medications',
  'labs',
  'vitals',
  'history',
  'medical_reports',
  'referrals',
  'billing',
  'doctors',
  'staff',
  'notifications',
  'analytics',
  'audit_logs',
  'settings',
];

export const DAYS_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function pickText(lang: Language, ar: string, en: string): string {
  return lang === 'ar' ? ar : en;
}

export function getDefaultSectionsForRole(role: UserRole): NavSection[] {
  if (role === 'admin') {
    return [...ALL_NAV_SECTIONS];
  }
  if (role === 'doctor') {
    return [
      'dashboard',
      'queue',
      'patients',
      'appointments',
      'emr',
      'visits',
      'diagnoses',
      'prescriptions',
      'medications',
      'labs',
      'vitals',
      'history',
      'medical_reports',
      'referrals',
      'doctors',
      'notifications',
      'analytics',
    ];
  }
  if (role === 'nurse') {
    return [
      'dashboard',
      'queue',
      'patients',
      'appointments',
      'emr',
      'vitals',
      'labs',
      'medications',
      'history',
      'notifications',
    ];
  }
  if (role === 'receptionist') {
    return [
      'dashboard',
      'queue',
      'patients',
      'appointments',
      'vitals',
      'billing',
      'doctors',
      'staff',
      'notifications',
      'analytics',
    ];
  }
  // Patient Portal
  return [
    'dashboard',
    'appointments',
    'emr',
    'prescriptions',
    'labs',
    'billing',
    'notifications',
  ];
}

export function getAllowedSections(
  role: UserRole,
  customPermissions?: NavSection[] | null
): NavSection[] {
  if (role === 'patient') {
    return getDefaultSectionsForRole('patient');
  }
  if (Array.isArray(customPermissions) && customPermissions.length > 0) {
    const valid = customPermissions.filter((s) => ALL_NAV_SECTIONS.includes(s));
    if (!valid.includes('dashboard')) valid.unshift('dashboard');
    return valid;
  }
  return getDefaultSectionsForRole(role);
}

export function hasSectionAccess(
  user: { role: UserRole; permissions?: NavSection[] },
  section: NavSection
): boolean {
  if (user.role === 'admin') return true;
  return getAllowedSections(user.role, user.permissions).includes(section);
}
