import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { hashPassword, type UserRole } from './auth.ts';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'clinic.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'doctor', 'nurse', 'receptionist', 'patient')),
      full_name_ar TEXT NOT NULL,
      full_name_en TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      permissions TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clinic_rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_number TEXT NOT NULL UNIQUE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      floor TEXT NOT NULL DEFAULT '1',
      room_type TEXT NOT NULL DEFAULT 'consultation',
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'occupied', 'maintenance'))
    );

    CREATE TABLE IF NOT EXISTS doctors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      specialty_ar TEXT NOT NULL,
      specialty_en TEXT NOT NULL,
      license_no TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      room_id INTEGER REFERENCES clinic_rooms(id) ON DELETE SET NULL,
      consultation_fee REAL NOT NULL DEFAULT 250,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'on_leave', 'inactive'))
    );

    CREATE TABLE IF NOT EXISTS staff (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      position_ar TEXT NOT NULL,
      position_en TEXT NOT NULL,
      department TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      shift TEXT NOT NULL DEFAULT 'morning',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'on_leave', 'inactive'))
    );

    CREATE TABLE IF NOT EXISTS doctor_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 0 AND 6),
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      room_id INTEGER REFERENCES clinic_rooms(id) ON DELETE SET NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS patients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mrn TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      national_id TEXT NOT NULL,
      full_name_ar TEXT NOT NULL,
      full_name_en TEXT NOT NULL,
      dob TEXT NOT NULL,
      gender TEXT NOT NULL CHECK(gender IN ('male', 'female')),
      blood_type TEXT NOT NULL DEFAULT 'O+',
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      emergency_contact_name TEXT NOT NULL DEFAULT '',
      emergency_contact_phone TEXT NOT NULL DEFAULT '',
      insurance_provider TEXT NOT NULL DEFAULT '',
      insurance_number TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS medical_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL UNIQUE REFERENCES patients(id) ON DELETE CASCADE,
      primary_doctor_id INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
      summary_ar TEXT NOT NULL DEFAULT '',
      summary_en TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      room_id INTEGER REFERENCES clinic_rooms(id) ON DELETE SET NULL,
      appointment_date TEXT NOT NULL,
      appointment_time TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled', 'checked_in', 'waiting', 'in_consultation', 'completed', 'cancelled')),
      queue_number INTEGER,
      reason TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      checked_in_at TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      appointment_id INTEGER REFERENCES appointments(id) ON DELETE SET NULL,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      visit_date TEXT NOT NULL,
      chief_complaint TEXT NOT NULL,
      clinical_notes TEXT NOT NULL DEFAULT '',
      examination_findings TEXT NOT NULL DEFAULT '',
      treatment_plan TEXT NOT NULL DEFAULT '',
      visible_to_patient INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS diagnoses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_id INTEGER REFERENCES visits(id) ON DELETE SET NULL,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      icd10_code TEXT NOT NULL DEFAULT '',
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'moderate' CHECK(severity IN ('mild', 'moderate', 'severe')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'resolved', 'chronic')),
      notes TEXT NOT NULL DEFAULT '',
      diagnosed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS medications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      generic_name TEXT NOT NULL,
      category TEXT NOT NULL,
      dosage_form TEXT NOT NULL,
      strength TEXT NOT NULL,
      stock_qty INTEGER NOT NULL DEFAULT 0,
      unit_price REAL NOT NULL DEFAULT 0,
      manufacturer TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS prescriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_id INTEGER REFERENCES visits(id) ON DELETE SET NULL,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      medication_id INTEGER REFERENCES medications(id) ON DELETE SET NULL,
      medication_name TEXT NOT NULL,
      dosage TEXT NOT NULL,
      frequency TEXT NOT NULL,
      duration TEXT NOT NULL,
      route TEXT NOT NULL DEFAULT 'Oral',
      instructions TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'dispensed', 'completed')),
      prescribed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lab_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_id INTEGER REFERENCES visits(id) ON DELETE SET NULL,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      test_code TEXT NOT NULL,
      test_name_ar TEXT NOT NULL,
      test_name_en TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'routine' CHECK(priority IN ('routine', 'urgent')),
      status TEXT NOT NULL DEFAULT 'ordered' CHECK(status IN ('ordered', 'sample_collected', 'completed', 'cancelled')),
      clinical_indication TEXT NOT NULL DEFAULT '',
      ordered_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lab_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lab_order_id INTEGER NOT NULL UNIQUE REFERENCES lab_orders(id) ON DELETE CASCADE,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      result_value TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT '',
      reference_range TEXT NOT NULL DEFAULT '',
      is_abnormal INTEGER NOT NULL DEFAULT 0,
      interpretation TEXT NOT NULL DEFAULT '',
      verified_by TEXT NOT NULL DEFAULT '',
      reported_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS vitals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      visit_id INTEGER REFERENCES visits(id) ON DELETE SET NULL,
      recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      systolic_bp INTEGER NOT NULL,
      diastolic_bp INTEGER NOT NULL,
      heart_rate INTEGER NOT NULL,
      temperature REAL NOT NULL,
      height_cm REAL NOT NULL,
      weight_kg REAL NOT NULL,
      oxygen_saturation INTEGER NOT NULL,
      bmi REAL NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS medical_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      record_type TEXT NOT NULL CHECK(record_type IN ('allergy', 'chronic_disease', 'surgery', 'family_history')),
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'moderate',
      onset_date TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'managed', 'resolved')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS referrals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      from_doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      to_specialty_ar TEXT NOT NULL,
      to_specialty_en TEXT NOT NULL,
      to_facility TEXT NOT NULL,
      urgency TEXT NOT NULL DEFAULT 'routine' CHECK(urgency IN ('routine', 'urgent', 'emergency')),
      reason TEXT NOT NULL,
      clinical_summary TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'completed')),
      referred_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      appointment_id INTEGER REFERENCES appointments(id) ON DELETE SET NULL,
      issued_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      service_description TEXT NOT NULL,
      subtotal REAL NOT NULL,
      discount REAL NOT NULL DEFAULT 0,
      tax REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL,
      paid_amount REAL NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'card' CHECK(payment_method IN ('cash', 'card', 'insurance', 'transfer')),
      status TEXT NOT NULL DEFAULT 'unpaid' CHECK(status IN ('unpaid', 'partial', 'paid', 'refunded')),
      issued_at TEXT NOT NULL DEFAULT (datetime('now')),
      paid_at TEXT
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      target_role TEXT CHECK(target_role IN ('admin', 'doctor', 'receptionist', 'patient')),
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      message_ar TEXT NOT NULL,
      message_en TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      user_email TEXT NOT NULL,
      user_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL DEFAULT '',
      details TEXT NOT NULL DEFAULT '',
      ip_address TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clinic_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);
    CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_id);
    CREATE INDEX IF NOT EXISTS idx_appointments_doctor ON appointments(doctor_id);
    CREATE INDEX IF NOT EXISTS idx_visits_patient ON visits(patient_id);
    CREATE INDEX IF NOT EXISTS idx_vitals_patient ON vitals(patient_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_patient ON invoices(patient_id);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
  `);

  migrateExistingSchema();

  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCount.count === 0) {
    seedInitialData();
  } else {
    ensureNurseAndLocationUpdates();
  }
}

function migrateExistingSchema(): void {
  const tableDef = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'`)
    .get() as { sql: string } | undefined;
  const cols = db.prepare(`PRAGMA table_info(users)`).all() as Array<{ name: string }>;
  const hasPermissions = cols.some((c) => c.name === 'permissions');
  const hasNurseCheck = Boolean(tableDef?.sql && tableDef.sql.includes("'nurse'"));

  if (!hasPermissions || !hasNurseCheck) {
    db.pragma('foreign_keys = OFF');
    const tx = db.transaction(() => {
      db.exec(`
        CREATE TABLE users_migrated (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('admin', 'doctor', 'nurse', 'receptionist', 'patient')),
          full_name_ar TEXT NOT NULL,
          full_name_en TEXT NOT NULL,
          phone TEXT NOT NULL DEFAULT '',
          permissions TEXT,
          is_active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
      `);
      const selectPerm = hasPermissions ? 'permissions' : 'NULL as permissions';
      db.exec(`
        INSERT INTO users_migrated (id, email, password_hash, role, full_name_ar, full_name_en, phone, permissions, is_active, created_at)
        SELECT id, email, password_hash, role, full_name_ar, full_name_en, phone, ${selectPerm}, is_active, created_at FROM users;
        DROP TABLE users;
        ALTER TABLE users_migrated RENAME TO users;
      `);
    });
    tx();
    db.pragma('foreign_keys = ON');
  }
}

function ensureNurseAndLocationUpdates(): void {
  const existingNurse = db
    .prepare(`SELECT id FROM users WHERE LOWER(email) = 'nurse@khalidclinic.sa'`)
    .get();
  if (!existingNurse) {
    const nurseUid = db
      .prepare(
        `INSERT INTO users (email, password_hash, role, full_name_ar, full_name_en, phone)
         VALUES (?, ?, 'nurse', ?, ?, ?)`
      )
      .run(
        'nurse@khalidclinic.sa',
        hashPassword('Nurse@2026'),
        'م. ريم العتيبي',
        'Nurse Reem Al-Otaibi',
        '+966 50 611 7200'
      ).lastInsertRowid;
    db.prepare(`UPDATE staff SET user_id = ?, email = ? WHERE email = 'reem.rn@khalidclinic.sa'`).run(
      nurseUid,
      'nurse@khalidclinic.sa'
    );
  }

  db.prepare(
    `UPDATE clinic_settings SET value = 'حفر الباطن، المملكة العربية السعودية' WHERE key = 'address_ar' AND value LIKE '%الرياض%'`
  ).run();
  db.prepare(
    `UPDATE clinic_settings SET value = 'Hafar Al-Batin, Saudi Arabia' WHERE key = 'address_en' AND value LIKE '%Riyadh%'`
  ).run();
  db.prepare(
    `UPDATE patients SET address = REPLACE(REPLACE(address, 'حي العليا، الرياض', 'حي العزيزية، حفر الباطن'), 'الرياض', 'حفر الباطن') WHERE address LIKE '%الرياض%'`
  ).run();
  db.prepare(
    `UPDATE referrals SET to_facility = 'مستشفى الملك خالد العام - حفر الباطن' WHERE to_facility LIKE '%الرياض%'`
  ).run();
}

export function logAudit(params: {
  userId: number | null;
  userEmail: string;
  userRole: string;
  action: string;
  entityType: string;
  entityId?: string | number;
  details?: string;
  ipAddress?: string;
}): void {
  db.prepare(`
    INSERT INTO audit_logs (user_id, user_email, user_role, action, entity_type, entity_id, details, ip_address)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    params.userId,
    params.userEmail,
    params.userRole,
    params.action,
    params.entityType,
    String(params.entityId ?? ''),
    params.details ?? '',
    params.ipAddress ?? ''
  );
}

export function createNotification(params: {
  userId?: number | null;
  targetRole?: UserRole | null;
  titleAr: string;
  titleEn: string;
  messageAr: string;
  messageEn: string;
  category?: string;
}): void {
  db.prepare(`
    INSERT INTO notifications (user_id, target_role, title_ar, title_en, message_ar, message_en, category)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    params.userId ?? null,
    params.targetRole ?? null,
    params.titleAr,
    params.titleEn,
    params.messageAr,
    params.messageEn,
    params.category ?? 'general'
  );
}

function seedInitialData(): void {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const tx = db.transaction(() => {
    // 1. Users (4 demo accounts + extra doctors/staff)
    const insertUser = db.prepare(`
      INSERT INTO users (email, password_hash, role, full_name_ar, full_name_en, phone)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const adminUserId = insertUser.run(
      'admin@khalidclinic.sa',
      hashPassword('Admin@2026'),
      'admin',
      'د. خالد بن محمد العنزي',
      'Dr. Khalid M. Al-Enezi',
      '+966 50 111 2200'
    ).lastInsertRowid as number;

    const doctorUserId = insertUser.run(
      'doctor@khalidclinic.sa',
      hashPassword('Doctor@2026'),
      'doctor',
      'د. سارة بنت فهد القحطاني',
      'Dr. Sarah F. Al-Qahtani',
      '+966 50 222 3300'
    ).lastInsertRowid as number;

    const doctor2UserId = insertUser.run(
      'fahad.md@khalidclinic.sa',
      hashPassword('Doctor@2026'),
      'doctor',
      'د. فهد بن ناصر الحربي',
      'Dr. Fahad N. Al-Harbi',
      '+966 50 333 4400'
    ).lastInsertRowid as number;

    const nurseUserId = insertUser.run(
      'nurse@khalidclinic.sa',
      hashPassword('Nurse@2026'),
      'nurse',
      'م. ريم العتيبي',
      'Nurse Reem Al-Otaibi',
      '+966 50 611 7200'
    ).lastInsertRowid as number;

    const receptionUserId = insertUser.run(
      'reception@khalidclinic.sa',
      hashPassword('Reception@2026'),
      'receptionist',
      'أ. نورة بنت سعد الدوسري',
      'Noura S. Al-Dosari',
      '+966 50 444 5500'
    ).lastInsertRowid as number;

    const patientUserId = insertUser.run(
      'patient@khalidclinic.sa',
      hashPassword('Patient@2026'),
      'patient',
      'محمد عبدالله السبيعي',
      'Mohammed A. Al-Subaie',
      '+966 55 712 8890'
    ).lastInsertRowid as number;

    // 2. Clinic Rooms
    const insertRoom = db.prepare(`
      INSERT INTO clinic_rooms (room_number, name_ar, name_en, floor, room_type, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const room1 = insertRoom.run('C-101', 'عيادة الباطنية الرئيسية', 'Internal Medicine Suite', '1', 'consultation', 'occupied').lastInsertRowid as number;
    const room2 = insertRoom.run('C-102', 'عيادة طب الأسرة', 'Family Medicine Suite', '1', 'consultation', 'occupied').lastInsertRowid as number;
    const room3 = insertRoom.run('C-103', 'عيادة أمراض القلب', 'Cardiology Suite', '1', 'consultation', 'available').lastInsertRowid as number;
    const room4 = insertRoom.run('T-104', 'غرفة الفرز والعلامات الحيوية', 'Triage & Vitals Room', '1', 'triage', 'available').lastInsertRowid as number;
    const room5 = insertRoom.run('L-105', 'مختبر سحب العينات', 'Phlebotomy & Lab Bay', '1', 'laboratory', 'available').lastInsertRowid as number;

    // 3. Doctors
    const insertDoctor = db.prepare(`
      INSERT INTO doctors (user_id, name_ar, name_en, specialty_ar, specialty_en, license_no, phone, email, room_id, consultation_fee, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const doc1 = insertDoctor.run(
      adminUserId,
      'د. خالد بن محمد العنزي',
      'Dr. Khalid M. Al-Enezi',
      'استشاري الباطنية والغدد الصماء',
      'Consultant Internal Medicine & Endocrinology',
      'SCFHS-110482',
      '+966 50 111 2200',
      'admin@khalidclinic.sa',
      room1,
      350,
      'active'
    ).lastInsertRowid as number;

    const doc2 = insertDoctor.run(
      doctorUserId,
      'د. سارة بنت فهد القحطاني',
      'Dr. Sarah F. Al-Qahtani',
      'استشارية طب الأسرة والرعاية الأولية',
      'Consultant Family Medicine',
      'SCFHS-114920',
      '+966 50 222 3300',
      'doctor@khalidclinic.sa',
      room2,
      280,
      'active'
    ).lastInsertRowid as number;

    const doc3 = insertDoctor.run(
      doctor2UserId,
      'د. فهد بن ناصر الحربي',
      'Dr. Fahad N. Al-Harbi',
      'أخصائي أمراض القلب والأوعية الدموية',
      'Cardiology Specialist',
      'SCFHS-118305',
      '+966 50 333 4400',
      'fahad.md@khalidclinic.sa',
      room3,
      320,
      'active'
    ).lastInsertRowid as number;

    // 4. Doctor Schedules (Sun=0 to Thu=4)
    const insertSched = db.prepare(`
      INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, room_id, is_active)
      VALUES (?, ?, ?, ?, ?, 1)
    `);
    for (const day of [0, 1, 2, 3, 4]) {
      insertSched.run(doc1, day, '09:00', '16:00', room1);
      insertSched.run(doc2, day, '08:30', '16:30', room2);
      if (day !== 4) {
        insertSched.run(doc3, day, '10:00', '18:00', room3);
      }
    }

    // 5. Staff
    const insertStaff = db.prepare(`
      INSERT INTO staff (user_id, name_ar, name_en, position_ar, position_en, department, phone, email, shift, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertStaff.run(receptionUserId, 'أ. نورة بنت سعد الدوسري', 'Noura S. Al-Dosari', 'مسؤولة الاستقبال وتنظيم المواعيد', 'Lead Patient Receptionist', 'Front Desk', '+966 50 444 5500', 'reception@khalidclinic.sa', 'morning', 'active');
    insertStaff.run(nurseUserId, 'م. ريم العتيبي', 'Nurse Reem Al-Otaibi', 'ممرضة الفرز والعلامات الحيوية', 'Triage Registered Nurse', 'Nursing', '+966 50 611 7200', 'nurse@khalidclinic.sa', 'morning', 'active');
    insertStaff.run(null, 'أ. طارق الشهري', 'Tariq Al-Shehri', 'أخصائي مختبر إكلينيكي', 'Clinical Lab Specialist', 'Laboratory', '+966 50 722 8300', 'tariq.lab@khalidclinic.sa', 'morning', 'active');
    insertStaff.run(null, 'أ. لمياء المطيري', 'Lamia Al-Mutairi', 'منسقة الفوترة والتأمين الطبي', 'Billing & Insurance Coordinator', 'Finance', '+966 50 833 9400', 'lamia.fin@khalidclinic.sa', 'evening', 'active');

    // 6. Patients
    const insertPatient = db.prepare(`
      INSERT INTO patients (mrn, user_id, national_id, full_name_ar, full_name_en, dob, gender, blood_type, phone, email, address, emergency_contact_name, emergency_contact_phone, insurance_provider, insurance_number)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const p1 = insertPatient.run('KC-1001', patientUserId, '1048291042', 'محمد عبدالله السبيعي', 'Mohammed A. Al-Subaie', '1984-05-14', 'male', 'O+', '+966 55 712 8890', 'patient@khalidclinic.sa', 'حي العزيزية، حفر الباطن', 'عبدالله السبيعي', '+966 55 120 4432', 'بوبا العربية - Bupa', 'BUPA-994821').lastInsertRowid as number;
    const p2 = insertPatient.run('KC-1002', null, '1069482103', 'عائشة سعد الغامدي', 'Aisha S. Al-Ghamdi', '1991-11-22', 'female', 'A+', '+966 50 841 2219', 'aisha.g@example.sa', 'حي الخالدية، حفر الباطن', 'سعد الغامدي', '+966 50 321 9011', 'التعاونية - Tawuniya', 'TAW-773120').lastInsertRowid as number;
    const p3 = insertPatient.run('KC-1003', null, '1029384756', 'عبدالرحمن فهد الشمري', 'Abdulrahman F. Al-Shammari', '1972-02-08', 'male', 'B+', '+966 54 309 1184', 'abdulrahman.s@example.sa', 'حي الفيصلية، حفر الباطن', 'فهد الشمري', '+966 54 111 8900', 'ميدغلف - Medgulf', 'MED-552019').lastInsertRowid as number;
    const p4 = insertPatient.run('KC-1004', null, '1098472615', 'هند ناصر الزهراني', 'Hind N. Al-Zahrani', '1996-08-30', 'female', 'AB+', '+966 56 490 7731', 'hind.z@example.sa', 'حي الربوة، حفر الباطن', 'ناصر الزهراني', '+966 56 201 3344', 'بوبا العربية - Bupa', 'BUPA-881204').lastInsertRowid as number;
    const p5 = insertPatient.run('KC-1005', null, '1055192837', 'سلطان راشد العجمي', 'Sultan R. Al-Ajmi', '1965-12-19', 'male', 'O-', '+966 50 912 6645', 'sultan.a@example.sa', 'حي المحمدية، حفر الباطن', 'راشد العجمي', '+966 50 888 1209', 'التعاونية - Tawuniya', 'TAW-440192').lastInsertRowid as number;
    const p6 = insertPatient.run('KC-1006', null, '1088412930', 'مها إبراهيم البقمي', 'Maha I. Al-Buqami', '1989-04-03', 'female', 'A-', '+966 53 702 5518', 'maha.b@example.sa', 'حي السليمانية، حفر الباطن', 'إبراهيم البقمي', '+966 53 102 9981', 'نقدي - Self Pay', '').lastInsertRowid as number;

    // 7. Medical Records (1-to-1 with each patient)
    const insertMr = db.prepare(`
      INSERT INTO medical_records (patient_id, primary_doctor_id, summary_ar, summary_en, notes)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertMr.run(p1, doc1, 'متابعة دورية للسكري من النوع الثاني وارتفاع ضغط الدم مع استقرار سريري جيد.', 'Routine follow-up for Type 2 Diabetes Mellitus and essential hypertension with stable clinical response.', 'يفضل متابعة السكر التراكمي كل 3 أشهر.');
    insertMr.run(p2, doc2, 'حساسية موسمية ونقص فيتامين د تحت العلاج التعويضي.', 'Seasonal allergic rhinitis and Vitamin D deficiency on supplementation.', '');
    insertMr.run(p3, doc3, 'متابعة ارتفاع الكوليسترول وأمراض الشرايين التاجية الوقائية.', 'Dyslipidemia and preventive cardiovascular management.', '');
    insertMr.run(p4, doc2, 'فقر دم بعوز الحديد مع تحسن تدريجي في مخزون الحديد.', 'Iron deficiency anemia showing progressive ferritin recovery.', '');
    insertMr.run(p5, doc1, 'قصور الغدة الدرقية وارتفاع ضغط الدم المزمن.', 'Primary hypothyroidism and chronic essential hypertension.', '');
    insertMr.run(p6, doc2, 'فحص شامل دوري وصحة عامة مستقرة.', 'Annual preventive wellness checkup; generally healthy.', '');

    // 8. Medical History (Allergies, Chronic Diseases, Surgeries)
    const insertHist = db.prepare(`
      INSERT INTO medical_history (patient_id, record_type, title_ar, title_en, severity, onset_date, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertHist.run(p1, 'allergy', 'حساسية البنسلين', 'Penicillin Allergy', 'severe', '2012-06-10', 'active', 'طفح جلدي وتورم حاد عند تناول الأموكسيسيلين');
    insertHist.run(p1, 'chronic_disease', 'داء السكري النوع الثاني', 'Type 2 Diabetes Mellitus', 'moderate', '2019-03-15', 'managed', 'منتظم على الميتفورمين والحمية الغذائية');
    insertHist.run(p1, 'chronic_disease', 'ارتفاع ضغط الدم الأساسي', 'Essential Hypertension', 'moderate', '2020-09-01', 'managed', 'قراءات مستقرة حول 128/82');
    insertHist.run(p2, 'allergy', 'حساسية حبوب اللقاح والغبار', 'Pollen & Dust Mite Allergy', 'mild', '2018-04-01', 'active', 'تزداد في فصل الربيع');
    insertHist.run(p3, 'chronic_disease', 'اضطراب شحوم الدم', 'Hyperlipidemia', 'moderate', '2017-11-12', 'managed', 'على علاج أتورفاستاتين 20 ملغ');
    insertHist.run(p3, 'surgery', 'استئصال المرارة بالمنظار', 'Laparoscopic Cholecystectomy', 'mild', '2015-07-20', 'resolved', 'بدون مضاعفات');
    insertHist.run(p5, 'chronic_disease', 'قصور الغدة الدرقية', 'Primary Hypothyroidism', 'moderate', '2016-01-18', 'managed', 'ليفوثيروكسين 75 ميكروغرام يومياً');

    // 9. Medications Formulary
    const insertMed = db.prepare(`
      INSERT INTO medications (code, name_ar, name_en, generic_name, category, dosage_form, strength, stock_qty, unit_price, manufacturer)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const m1 = insertMed.run('MED-001', 'جلوكوفاج 500 ملغ', 'Glucophage 500mg', 'Metformin HCl', 'Endocrinology', 'Tablet', '500mg', 240, 28.5, 'Merck').lastInsertRowid as number;
    const m2 = insertMed.run('MED-002', 'كونكور 5 ملغ', 'Concor 5mg', 'Bisoprolol Fumarate', 'Cardiology', 'Tablet', '5mg', 180, 42.0, 'Merck').lastInsertRowid as number;
    const m3 = insertMed.run('MED-003', 'ليبيتور 20 ملغ', 'Lipitor 20mg', 'Atorvastatin', 'Cardiology', 'Tablet', '20mg', 150, 68.0, 'Pfizer').lastInsertRowid as number;
    const m4 = insertMed.run('MED-004', 'أملور 5 ملغ', 'Norvasc 5mg', 'Amlodipine', 'Cardiology', 'Tablet', '5mg', 210, 39.0, 'Pfizer').lastInsertRowid as number;
    const m5 = insertMed.run('MED-005', 'أوجمنتين 1 جم', 'Augmentin 1g', 'Amoxicillin / Clavulanate', 'Antibiotic', 'Tablet', '1000mg', 95, 56.0, 'GSK').lastInsertRowid as number;
    const m6 = insertMed.run('MED-006', 'أزيثرومايسين 500 ملغ', 'Zithromax 500mg', 'Azithromycin', 'Antibiotic', 'Tablet', '500mg', 110, 48.0, 'Pfizer').lastInsertRowid as number;
    const m7 = insertMed.run('MED-007', 'فيتامين د3 50000 وحدة', 'Vitamin D3 50,000 IU', 'Cholecalciferol', 'Supplement', 'Capsule', '50000 IU', 320, 34.0, 'Tabuk Pharma').lastInsertRowid as number;
    const m8 = insertMed.run('MED-008', 'ثيروكسين 75 ميكروغرام', 'Euthyrox 75mcg', 'Levothyroxine Sodium', 'Endocrinology', 'Tablet', '75mcg', 190, 26.0, 'Merck').lastInsertRowid as number;
    const m9 = insertMed.run('MED-009', 'بانادول إكسترا', 'Panadol Extra', 'Paracetamol / Caffeine', 'Analgesic', 'Tablet', '500mg', 400, 18.0, 'GSK').lastInsertRowid as number;
    const m10 = insertMed.run('MED-010', 'فيروجلوبين كبسولات', 'Feroglobin B12', 'Ferrous Fumarate + Folate', 'Hematology', 'Capsule', '200mg', 160, 45.0, 'Vitabiotics').lastInsertRowid as number;

    // 10. Appointments (Past, Today Queue, Tomorrow)
    const insertAppt = db.prepare(`
      INSERT INTO appointments (patient_id, doctor_id, room_id, appointment_date, appointment_time, status, queue_number, reason, notes, checked_in_at, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const apptPast1 = insertAppt.run(p1, doc1, room1, twoDaysAgo, '09:30', 'completed', 1, 'متابعة السكري التراكمي وضغط الدم', 'تم الكشف وإجراء التحاليل', `${twoDaysAgo} 09:20:00`, receptionUserId).lastInsertRowid as number;
    const apptPast2 = insertAppt.run(p2, doc2, room2, yesterday, '10:30', 'completed', 2, 'مراجعة نتائج فيتامين د وحساسية الأنف', 'تم تسليم الوصفة', `${yesterday} 10:15:00`, receptionUserId).lastInsertRowid as number;
    const apptToday1 = insertAppt.run(p1, doc1, room1, today, '09:00', 'in_consultation', 101, 'مراجعة نتائج تحليل السكري التراكمي', 'المريض داخل العيادة حالياً', `${today} 08:48:00`, receptionUserId).lastInsertRowid as number;
    const apptToday2 = insertAppt.run(p3, doc3, room3, today, '09:30', 'waiting', 102, 'تخطيط قلب دوري ومتابعة الكوليسترول', 'تم الفرز وأخذ العلامات الحيوية', `${today} 09:12:00`, receptionUserId).lastInsertRowid as number;
    const apptToday3 = insertAppt.run(p4, doc2, room2, today, '10:00', 'checked_in', 103, 'إرهاق عام ومتابعة مخزون الحديد', 'وصل للاستقبال بانتظار الفرز', `${today} 09:45:00`, receptionUserId).lastInsertRowid as number;
    const apptToday4 = insertAppt.run(p5, doc1, room1, today, '10:30', 'scheduled', null, 'تعديل جرعة الغدة الدرقية', '', null, receptionUserId).lastInsertRowid as number;
    const apptToday5 = insertAppt.run(p6, doc2, room2, today, '11:15', 'scheduled', null, 'فحص طبي شامل', '', null, receptionUserId).lastInsertRowid as number;
    insertAppt.run(p1, doc2, room2, tomorrow, '11:00', 'scheduled', null, 'استشارة تغذية علاجية', 'حجز عبر بوابة المريض', null, patientUserId);

    // 11. Visits
    const insertVisit = db.prepare(`
      INSERT INTO visits (appointment_id, patient_id, doctor_id, visit_date, chief_complaint, clinical_notes, examination_findings, treatment_plan, visible_to_patient)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const v1 = insertVisit.run(
      apptPast1,
      p1,
      doc1,
      twoDaysAgo,
      'متابعة دورية للسكري والضغط وصداع صباحي خفيف',
      'المريض ملتزم بالعلاج، لا يوجد دوخة أو ألم بالصدر. تحسن ملحوظ في قراءات السكر الصائم.',
      'القلب منتظم، الرئتان صافيتان، فحص القدم السكرية سليم مع نبض طرفي جيد.',
      'الاستمرار على جلوكوفاج 500 ملغ مرتين يومياً وأملور 5 ملغ صباحاً، وطلب تحليل HbA1c ووظائف الكلى.',
      1
    ).lastInsertRowid as number;

    const v2 = insertVisit.run(
      apptPast2,
      p2,
      doc2,
      yesterday,
      'عطاس صباحي متكرر وإجهاد بدني',
      'أعراض حساسية موسمية خفيفة مع انخفاض سابق في فيتامين د.',
      'احتقان خفيف بالأنف، الحلق طبيعي، الصدر سليم.',
      'استكمال كورس فيتامين د3 50000 وحدة أسبوعياً لمدة 8 أسابيع.',
      1
    ).lastInsertRowid as number;

    const v3 = insertVisit.run(
      apptToday1,
      p1,
      doc1,
      today,
      'استعراض نتائج المختبر الدورية',
      'استقرار ممتاز لمستوى السكر التراكمي (6.8%) مقارنة بـ 7.4% سابقاً.',
      'العلامات الحيوية ضمن النطاق المستهدف.',
      'الاستمرار على نفس الخطة العلاجية والمراجعة بعد 3 أشهر.',
      1
    ).lastInsertRowid as number;

    // 12. Vitals (auto-calculated BMI)
    const insertVitals = db.prepare(`
      INSERT INTO vitals (patient_id, visit_id, recorded_by, systolic_bp, diastolic_bp, heart_rate, temperature, height_cm, weight_kg, oxygen_saturation, bmi, notes, recorded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertVitals.run(p1, v1, receptionUserId, 130, 84, 76, 36.8, 174, 82.5, 98, 27.2, 'قياس قبل الكشف الدوري', `${twoDaysAgo} 09:22:00`);
    insertVitals.run(p1, v3, receptionUserId, 126, 80, 72, 36.7, 174, 81.0, 99, 26.8, 'تحسن ملحوظ في الوزن والضغط', `${today} 08:52:00`);
    insertVitals.run(p2, v2, receptionUserId, 115, 74, 78, 36.6, 162, 59.0, 99, 22.5, 'مستقرة', `${yesterday} 10:18:00`);
    insertVitals.run(p3, null, receptionUserId, 138, 88, 82, 36.9, 176, 89.0, 97, 28.7, 'فرز العيادة اليوم', `${today} 09:16:00`);
    insertVitals.run(p4, null, receptionUserId, 110, 70, 86, 36.8, 160, 54.0, 99, 21.1, 'فرز مبدئي', `${today} 09:49:00`);

    // 13. Diagnoses
    const insertDiag = db.prepare(`
      INSERT INTO diagnoses (visit_id, patient_id, doctor_id, icd10_code, title_ar, title_en, severity, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertDiag.run(v1, p1, doc1, 'E11.9', 'داء السكري من النوع الثاني بدون مضاعفات', 'Type 2 Diabetes Mellitus without complications', 'moderate', 'chronic', 'تحسن جيد في المؤشر التراكمي');
    insertDiag.run(v1, p1, doc1, 'I10', 'ارتفاع ضغط الدم الأساسي', 'Essential (primary) hypertension', 'moderate', 'chronic', 'تحت السيطرة الدوائية');
    insertDiag.run(v2, p2, doc2, 'E55.9', 'نقص فيتامين د', 'Vitamin D deficiency', 'mild', 'active', 'قيد العلاج التعويضي');
    insertDiag.run(null, p3, doc3, 'E78.5', 'فرط شحميات الدم', 'Hyperlipidemia, unspecified', 'moderate', 'chronic', 'متابعة نصف سنوية');

    // 14. Prescriptions
    const insertRx = db.prepare(`
      INSERT INTO prescriptions (visit_id, patient_id, doctor_id, medication_id, medication_name, dosage, frequency, duration, route, instructions, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertRx.run(v1, p1, doc1, m1, 'Glucophage 500mg (جلوكوفاج)', '500 mg', 'مرتين يومياً / BID', '90 يوم / 90 Days', 'Oral', 'يؤخذ بعد وجبتي الإفطار والعشاء', 'dispensed');
    insertRx.run(v1, p1, doc1, m4, 'Norvasc 5mg (أملور)', '5 mg', 'مرة واحدة صباحاً / OD', '90 يوم / 90 Days', 'Oral', 'يؤخذ صباحاً بانتظام', 'dispensed');
    insertRx.run(v2, p2, doc2, m7, 'Vitamin D3 50,000 IU (فيتامين د3)', '50,000 IU', 'كبسولة واحدة أسبوعياً / Weekly', '8 أسابيع / 8 Weeks', 'Oral', 'يؤخذ بعد الوجبة الرئيسية', 'active');
    insertRx.run(null, p3, doc3, m3, 'Lipitor 20mg (ليبيتور)', '20 mg', 'قرص واحد مساءً / QHS', '90 يوم / 90 Days', 'Oral', 'يؤخذ قبل النوم', 'active');

    // 15. Lab Orders & Results
    const insertLabOrder = db.prepare(`
      INSERT INTO lab_orders (visit_id, patient_id, doctor_id, test_code, test_name_ar, test_name_en, priority, status, clinical_indication, ordered_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertLabResult = db.prepare(`
      INSERT INTO lab_results (lab_order_id, patient_id, result_value, unit, reference_range, is_abnormal, interpretation, verified_by, reported_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const lo1 = insertLabOrder.run(v1, p1, doc1, 'HBA1C', 'تحليل السكر التراكمي (HbA1c)', 'Hemoglobin A1c', 'routine', 'completed', 'متابعة السيطرة على السكري', `${twoDaysAgo} 10:00:00`).lastInsertRowid as number;
    insertLabResult.run(lo1, p1, '6.8', '%', '4.0 - 5.6 (Target < 7.0)', 1, 'تحسن ممتاز مقارنة بالقراءة السابقة (7.4%)، ضمن الهدف العلاجي لمرضى السكري.', 'أ. طارق الشهري', `${yesterday} 14:30:00`);

    const lo2 = insertLabOrder.run(v1, p1, doc1, 'LIPID', 'ملف الدهون والكوليسترول', 'Lipid Panel (LDL/HDL)', 'routine', 'completed', 'تقييم مخاطر القلب', `${twoDaysAgo} 10:05:00`).lastInsertRowid as number;
    insertLabResult.run(lo2, p1, 'LDL 98 / HDL 48', 'mg/dL', 'LDL < 100, HDL > 40', 0, 'ضمن المستويات الطبيعية المستهدفة.', 'أ. طارق الشهري', `${yesterday} 15:00:00`);

    const lo3 = insertLabOrder.run(v2, p2, doc2, 'VITD', 'مستوى فيتامين د (25-OH)', '25-Hydroxy Vitamin D', 'routine', 'completed', 'تقييم الإجهاد العام', `${yesterday} 11:00:00`).lastInsertRowid as number;
    insertLabResult.run(lo3, p2, '18.4', 'ng/mL', '30.0 - 100.0', 1, 'نقص متوسط في فيتامين د، يوصى بالعلاج التعويضي.', 'أ. طارق الشهري', `${today} 08:30:00`);

    insertLabOrder.run(null, p4, doc2, 'CBC-FER', 'تعداد الدم الكامل ومخزون الحديد', 'CBC & Serum Ferritin', 'urgent', 'sample_collected', 'متابعة فقر الدم', `${today} 09:50:00`);

    // 16. Referrals
    db.prepare(`
      INSERT INTO referrals (patient_id, from_doctor_id, to_specialty_ar, to_specialty_en, to_facility, urgency, reason, clinical_summary, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      p1,
      doc1,
      'طب العيون - فحص شبكية السكري',
      'Ophthalmology - Diabetic Retinopathy Screening',
      'مستشفى الملك خالد العام - حفر الباطن',
      'routine',
      'فحص قاع العين السنوي لمرضى السكري',
      'مريض سكري منذ 7 سنوات، السكر التراكمي 6.8%، لا توجد أعراض بصرية حالية.',
      'pending'
    );

    // 17. Invoices
    const insertInv = db.prepare(`
      INSERT INTO invoices (invoice_number, patient_id, appointment_id, issued_by, service_description, subtotal, discount, tax, total_amount, paid_amount, payment_method, status, issued_at, paid_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertInv.run('INV-2026-001', p1, apptPast1, receptionUserId, 'كشف استشاري باطنية + تحاليل HbA1c والدهون', 580, 80, 0, 500, 500, 'insurance', 'paid', `${twoDaysAgo} 10:15:00`, `${twoDaysAgo} 10:20:00`);
    insertInv.run('INV-2026-002', p2, apptPast2, receptionUserId, 'كشف طب الأسرة + تحليل فيتامين د', 430, 0, 0, 430, 430, 'card', 'paid', `${yesterday} 11:10:00`, `${yesterday} 11:12:00`);
    insertInv.run('INV-2026-003', p1, apptToday1, receptionUserId, 'مراجعة نتائج المختبر الدورية', 150, 0, 0, 150, 0, 'card', 'unpaid', `${today} 08:50:00`, null);
    insertInv.run('INV-2026-004', p3, apptToday2, receptionUserId, 'استشارة أمراض القلب + تخطيط قلب ECG', 450, 50, 0, 400, 200, 'cash', 'partial', `${today} 09:20:00`, `${today} 09:22:00`);

    // 18. Notifications (per role and per patient)
    createNotification({
      targetRole: 'admin',
      titleAr: 'تقرير التشغيل اليومي جاهز',
      titleEn: 'Daily Clinic Operations Ready',
      messageAr: 'يوجد 5 مواعيد مجدولة لليوم، و3 غرف فحص نشطة حالياً.',
      messageEn: '5 appointments scheduled for today across 3 active consultation suites.',
      category: 'operations',
    });
    createNotification({
      targetRole: 'doctor',
      titleAr: 'مريض في غرفة الانتظار',
      titleEn: 'Patient Waiting in Queue',
      messageAr: 'المريض عبدالرحمن الشمري (رقم 102) جاهز للكشف بعد إتمام الفرز.',
      messageEn: 'Patient Abdulrahman Al-Shammari (#102) has completed triage and is waiting.',
      category: 'queue',
    });
    createNotification({
      targetRole: 'receptionist',
      titleAr: 'حجز موعد جديد عبر البوابة',
      titleEn: 'New Portal Appointment Request',
      messageAr: 'طلب المريض محمد السبيعي موعداً ليوم غد الساعة 11:00 صباحاً.',
      messageEn: 'Patient Mohammed Al-Subaie booked an appointment for tomorrow at 11:00 AM.',
      category: 'appointment',
    });
    createNotification({
      userId: patientUserId,
      targetRole: 'patient',
      titleAr: 'ظهور نتيجة تحليل المختبر',
      titleEn: 'Lab Results Available',
      messageAr: 'ظهرت نتيجة تحليل السكر التراكمي (HbA1c) وملف الدهون في سجلك الطبي.',
      messageEn: 'Your Hemoglobin A1c and Lipid Panel results are now available in your chart.',
      category: 'lab',
    });

    // 19. Clinic Settings
    const insertSetting = db.prepare(`INSERT INTO clinic_settings (key, value) VALUES (?, ?)`);
    insertSetting.run('clinic_name_ar', 'عيادة خالد العنزي الطبية');
    insertSetting.run('clinic_name_en', 'Khalid Clinic Medical Center');
    insertSetting.run('phone', '+966 13 720 9000');
    insertSetting.run('email', 'care@khalidclinic.sa');
    insertSetting.run('address_ar', 'حفر الباطن، المملكة العربية السعودية');
    insertSetting.run('address_en', 'Hafar Al-Batin, Saudi Arabia');
    insertSetting.run('working_hours', 'الأحد - الخميس: 08:30 ص - 08:00 م');
    insertSetting.run('tax_rate', '0');

    // 20. Initial Audit Logs
    logAudit({
      userId: adminUserId,
      userEmail: 'admin@khalidclinic.sa',
      userRole: 'admin',
      action: 'SYSTEM_INITIALIZED',
      entityType: 'system',
      entityId: '1',
      details: 'Initialized Khalid Clinic EMR database and baseline records',
    });
    logAudit({
      userId: doctorUserId,
      userEmail: 'doctor@khalidclinic.sa',
      userRole: 'doctor',
      action: 'VISIT_RECORDED',
      entityType: 'visits',
      entityId: String(v2),
      details: 'Recorded clinical visit and Vitamin D prescription for KC-1002',
    });
  });

  tx();
}
