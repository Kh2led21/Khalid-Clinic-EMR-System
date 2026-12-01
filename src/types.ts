export type Language = 'ar' | 'en';
export type UserRole = 'admin' | 'doctor' | 'nurse' | 'receptionist' | 'patient';

export type NavSection =
  | 'dashboard'
  | 'queue'
  | 'patients'
  | 'appointments'
  | 'emr'
  | 'visits'
  | 'diagnoses'
  | 'prescriptions'
  | 'medications'
  | 'labs'
  | 'vitals'
  | 'history'
  | 'medical_reports'
  | 'referrals'
  | 'billing'
  | 'doctors'
  | 'staff'
  | 'notifications'
  | 'analytics'
  | 'audit_logs'
  | 'settings';

export interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
  full_name_ar: string;
  full_name_en: string;
  phone?: string;
  doctorId: number | null;
  patientId: number | null;
  mrn?: string | null;
  permissions?: NavSection[];
}

export interface Patient {
  id: number;
  mrn: string;
  user_id: number | null;
  national_id: string;
  full_name_ar: string;
  full_name_en: string;
  dob: string;
  gender: 'male' | 'female';
  blood_type: string;
  phone: string;
  email: string;
  address: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  insurance_provider: string;
  insurance_number: string;
  created_at: string;
  visits_count?: number;
  appointments_count?: number;
}

export interface Doctor {
  id: number;
  user_id: number | null;
  name_ar: string;
  name_en: string;
  specialty_ar: string;
  specialty_en: string;
  license_no: string;
  phone: string;
  email: string;
  room_id: number | null;
  room_number?: string;
  room_name_ar?: string;
  room_name_en?: string;
  consultation_fee: number;
  status: 'active' | 'on_leave' | 'inactive';
}

export interface StaffMember {
  id: number;
  name_ar: string;
  name_en: string;
  position_ar: string;
  position_en: string;
  department: string;
  phone: string;
  email: string;
  shift: string;
  status: string;
}

export interface ClinicRoom {
  id: number;
  room_number: string;
  name_ar: string;
  name_en: string;
  floor: string;
  room_type: string;
  status: 'available' | 'occupied' | 'maintenance';
}

export interface DoctorSchedule {
  id: number;
  doctor_id: number;
  doctor_name_ar?: string;
  doctor_name_en?: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  room_id: number | null;
  room_number?: string;
  room_name_ar?: string;
  room_name_en?: string;
  is_active: number;
}

export interface Appointment {
  id: number;
  patient_id: number;
  doctor_id: number;
  room_id: number | null;
  appointment_date: string;
  appointment_time: string;
  status: 'scheduled' | 'checked_in' | 'waiting' | 'in_consultation' | 'completed' | 'cancelled';
  queue_number: number | null;
  reason: string;
  notes: string;
  checked_in_at: string | null;
  patient_name_ar?: string;
  patient_name_en?: string;
  mrn?: string;
  patient_phone?: string;
  doctor_name_ar?: string;
  doctor_name_en?: string;
  specialty_ar?: string;
  specialty_en?: string;
  room_number?: string;
  room_name_ar?: string;
  room_name_en?: string;
}

export interface Visit {
  id: number;
  appointment_id: number | null;
  patient_id: number;
  doctor_id: number;
  visit_date: string;
  chief_complaint: string;
  clinical_notes: string;
  examination_findings: string;
  treatment_plan: string;
  visible_to_patient: number;
  created_at: string;
  patient_name_ar?: string;
  patient_name_en?: string;
  mrn?: string;
  doctor_name_ar?: string;
  doctor_name_en?: string;
}

export interface Diagnosis {
  id: number;
  visit_id: number | null;
  patient_id: number;
  doctor_id: number;
  icd10_code: string;
  title_ar: string;
  title_en: string;
  severity: 'mild' | 'moderate' | 'severe';
  status: 'active' | 'resolved' | 'chronic';
  notes: string;
  diagnosed_at: string;
  patient_name_ar?: string;
  patient_name_en?: string;
  mrn?: string;
  doctor_name_ar?: string;
  doctor_name_en?: string;
}

export interface Medication {
  id: number;
  code: string;
  name_ar: string;
  name_en: string;
  generic_name: string;
  category: string;
  dosage_form: string;
  strength: string;
  stock_qty: number;
  unit_price: number;
  manufacturer: string;
}

export interface Prescription {
  id: number;
  visit_id: number | null;
  patient_id: number;
  doctor_id: number;
  medication_id: number | null;
  medication_name: string;
  dosage: string;
  frequency: string;
  duration: string;
  route: string;
  instructions: string;
  status: 'active' | 'dispensed' | 'completed';
  prescribed_at: string;
  patient_name_ar?: string;
  patient_name_en?: string;
  mrn?: string;
  doctor_name_ar?: string;
  doctor_name_en?: string;
}

export interface LabOrder {
  id: number;
  visit_id: number | null;
  patient_id: number;
  doctor_id: number;
  test_code: string;
  test_name_ar: string;
  test_name_en: string;
  priority: 'routine' | 'urgent';
  status: 'ordered' | 'sample_collected' | 'completed' | 'cancelled';
  clinical_indication: string;
  ordered_at: string;
  patient_name_ar?: string;
  patient_name_en?: string;
  mrn?: string;
  doctor_name_ar?: string;
  doctor_name_en?: string;
  result_id?: number | null;
  result_value?: string | null;
  unit?: string | null;
  reference_range?: string | null;
  is_abnormal?: number | null;
  interpretation?: string | null;
  verified_by?: string | null;
  reported_at?: string | null;
}

export interface Vital {
  id: number;
  patient_id: number;
  visit_id: number | null;
  systolic_bp: number;
  diastolic_bp: number;
  heart_rate: number;
  temperature: number;
  height_cm: number;
  weight_kg: number;
  oxygen_saturation: number;
  bmi: number;
  notes: string;
  recorded_at: string;
  patient_name_ar?: string;
  patient_name_en?: string;
  mrn?: string;
}

export interface MedicalHistoryEntry {
  id: number;
  patient_id: number;
  record_type: 'allergy' | 'chronic_disease' | 'surgery' | 'family_history';
  title_ar: string;
  title_en: string;
  severity: string;
  onset_date: string;
  status: 'active' | 'managed' | 'resolved';
  notes: string;
  created_at: string;
  patient_name_ar?: string;
  patient_name_en?: string;
  mrn?: string;
}

export interface Referral {
  id: number;
  patient_id: number;
  from_doctor_id: number;
  to_specialty_ar: string;
  to_specialty_en: string;
  to_facility: string;
  urgency: 'routine' | 'urgent' | 'emergency';
  reason: string;
  clinical_summary: string;
  status: 'pending' | 'accepted' | 'completed';
  referred_at: string;
  patient_name_ar?: string;
  patient_name_en?: string;
  mrn?: string;
  from_doctor_ar?: string;
  from_doctor_en?: string;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  patient_id: number;
  appointment_id: number | null;
  service_description: string;
  subtotal: number;
  discount: number;
  tax: number;
  total_amount: number;
  paid_amount: number;
  payment_method: 'cash' | 'card' | 'insurance' | 'transfer';
  status: 'unpaid' | 'partial' | 'paid' | 'refunded';
  issued_at: string;
  paid_at: string | null;
  patient_name_ar?: string;
  patient_name_en?: string;
  mrn?: string;
}

export interface NotificationItem {
  id: number;
  title_ar: string;
  title_en: string;
  message_ar: string;
  message_en: string;
  category: string;
  is_read: number;
  created_at: string;
}

export interface AuditLog {
  id: number;
  user_email: string;
  user_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: string;
  ip_address: string;
  created_at: string;
}
