import { Router, type NextFunction, type Response } from 'express';
import {
  ALL_SECTIONS,
  canAccessPatient,
  createSessionToken,
  DEFAULT_ROLE_PERMISSIONS,
  hashPassword,
  requirePermissionOrRole,
  requireRole,
  resolvePermissions,
  verifyPassword,
  verifySessionToken,
  type AuthRequest,
  type AuthUser,
  type UserRole,
} from './auth.ts';
import { createNotification, db, logAudit } from './db.ts';

export const apiRouter = Router();

// Attach authenticated user from Bearer token
function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }

  const userRow = db
    .prepare(
      'SELECT id, email, role, full_name_ar, full_name_en, permissions, is_active FROM users WHERE id = ?'
    )
    .get(payload.uid) as
    | {
        id: number;
        email: string;
        role: UserRole;
        full_name_ar: string;
        full_name_en: string;
        permissions: string | null;
        is_active: number;
      }
    | undefined;

  if (!userRow || userRow.is_active !== 1) {
    return res.status(401).json({ error: 'Account inactive or not found' });
  }

  const doctorRow =
    userRow.role === 'doctor' || userRow.role === 'admin'
      ? (db.prepare('SELECT id FROM doctors WHERE user_id = ?').get(userRow.id) as
          | { id: number }
          | undefined)
      : undefined;

  const patientRow =
    userRow.role === 'patient'
      ? (db.prepare('SELECT id FROM patients WHERE user_id = ?').get(userRow.id) as
          | { id: number }
          | undefined)
      : undefined;

  const resolvedPermissions = resolvePermissions(userRow.role, userRow.permissions);

  const authUser: AuthUser = {
    id: userRow.id,
    email: userRow.email,
    role: userRow.role,
    full_name_ar: userRow.full_name_ar,
    full_name_en: userRow.full_name_en,
    doctorId: doctorRow?.id ?? null,
    patientId: patientRow?.id ?? null,
    permissions: resolvedPermissions,
  };

  req.user = authUser;
  return next();
}

function getClientIp(req: AuthRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || '';
}

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================
apiRouter.post('/auth/login', (req: AuthRequest, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const portal = req.body?.portal as 'staff' | 'patient' | undefined;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = db
    .prepare(
      'SELECT id, email, password_hash, role, full_name_ar, full_name_en, phone, permissions, is_active FROM users WHERE LOWER(email) = ?'
    )
    .get(email) as
    | {
        id: number;
        email: string;
        password_hash: string;
        role: UserRole;
        full_name_ar: string;
        full_name_en: string;
        phone: string;
        permissions: string | null;
        is_active: number;
      }
    | undefined;

  if (!user || user.is_active !== 1 || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  if (portal === 'staff' && user.role === 'patient') {
    return res.status(403).json({
      error: 'Patient accounts must sign in through the Patient Portal below',
    });
  }
  if (portal === 'patient' && user.role !== 'patient') {
    return res.status(403).json({
      error: 'Staff and management accounts must sign in through the Staff Portal above',
    });
  }

  const doctorRow = db
    .prepare('SELECT id FROM doctors WHERE user_id = ?')
    .get(user.id) as { id: number } | undefined;
  const patientRow = db
    .prepare('SELECT id, mrn FROM patients WHERE user_id = ?')
    .get(user.id) as { id: number; mrn: string } | undefined;

  const permissions = resolvePermissions(user.role, user.permissions);
  const token = createSessionToken(user.id, user.role);

  logAudit({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    action: 'USER_LOGIN',
    entityType: 'auth',
    entityId: user.id,
    details: `Logged in as ${user.role}`,
    ipAddress: getClientIp(req),
  });

  return res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      full_name_ar: user.full_name_ar,
      full_name_en: user.full_name_en,
      phone: user.phone,
      doctorId: doctorRow?.id ?? null,
      patientId: patientRow?.id ?? null,
      mrn: patientRow?.mrn ?? null,
      permissions,
    },
  });
});

apiRouter.get('/auth/me', requireAuth, (req: AuthRequest, res) => {
  return res.json({ user: req.user });
});

apiRouter.post('/auth/logout', requireAuth, (req: AuthRequest, res) => {
  if (req.user) {
    logAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      userRole: req.user.role,
      action: 'USER_LOGOUT',
      entityType: 'auth',
      entityId: req.user.id,
      details: 'User signed out',
      ipAddress: getClientIp(req),
    });
  }
  return res.json({ ok: true });
});

// ==========================================
// PUBLIC CLINIC INFO (for login / letterhead)
// ==========================================
apiRouter.get('/clinic-info', (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM clinic_settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  return res.json({ settings });
});

// ==========================================
// DASHBOARD SUMMARY (Real DB Stats per Role)
// ==========================================
apiRouter.get('/dashboard/summary', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const today = new Date().toISOString().slice(0, 10);

  if (user.role === 'patient') {
    if (!user.patientId) {
      return res.status(404).json({ error: 'Patient profile not linked' });
    }
    const patient = db
      .prepare('SELECT * FROM patients WHERE id = ?')
      .get(user.patientId);
    const upcomingAppointments = db
      .prepare(
        `SELECT a.*, d.name_ar as doctor_name_ar, d.name_en as doctor_name_en, d.specialty_ar, d.specialty_en, r.name_ar as room_name_ar, r.name_en as room_name_en
         FROM appointments a
         JOIN doctors d ON a.doctor_id = d.id
         LEFT JOIN clinic_rooms r ON a.room_id = r.id
         WHERE a.patient_id = ? AND a.status != 'cancelled'
         ORDER BY a.appointment_date DESC, a.appointment_time ASC
         LIMIT 8`
      )
      .all(user.patientId);
    const latestVitals = db
      .prepare('SELECT * FROM vitals WHERE patient_id = ? ORDER BY recorded_at DESC LIMIT 1')
      .get(user.patientId);
    const activePrescriptions = db
      .prepare(
        `SELECT COUNT(*) as count FROM prescriptions WHERE patient_id = ? AND status = 'active'`
      )
      .get(user.patientId) as { count: number };
    const completedLabs = db
      .prepare(
        `SELECT COUNT(*) as count FROM lab_orders WHERE patient_id = ? AND status = 'completed'`
      )
      .get(user.patientId) as { count: number };
    const unpaidInvoices = db
      .prepare(
        `SELECT COALESCE(SUM(total_amount - paid_amount), 0) as balance FROM invoices WHERE patient_id = ? AND status IN ('unpaid', 'partial')`
      )
      .get(user.patientId) as { balance: number };

    return res.json({
      role: 'patient',
      patient,
      upcomingAppointments,
      latestVitals: latestVitals ?? null,
      stats: {
        appointmentsCount: upcomingAppointments.length,
        activePrescriptions: activePrescriptions.count,
        completedLabs: completedLabs.count,
        unpaidBalance: unpaidInvoices.balance,
      },
    });
  }

  const totalPatients = (db.prepare('SELECT COUNT(*) as count FROM patients').get() as { count: number }).count;
  const todayAppointments = (
    db.prepare(`SELECT COUNT(*) as count FROM appointments WHERE appointment_date = ? AND status != 'cancelled'`).get(today) as { count: number }
  ).count;
  const waitingCount = (
    db.prepare(`SELECT COUNT(*) as count FROM appointments WHERE appointment_date = ? AND status IN ('checked_in', 'waiting')`).get(today) as { count: number }
  ).count;
  const inConsultationCount = (
    db.prepare(`SELECT COUNT(*) as count FROM appointments WHERE appointment_date = ? AND status = 'in_consultation'`).get(today) as { count: number }
  ).count;
  const totalVisits = (db.prepare('SELECT COUNT(*) as count FROM visits').get() as { count: number }).count;
  const pendingLabs = (
    db.prepare(`SELECT COUNT(*) as count FROM lab_orders WHERE status IN ('ordered', 'sample_collected')`).get() as { count: number }
  ).count;
  const totalRevenue = (
    db.prepare(`SELECT COALESCE(SUM(paid_amount), 0) as total FROM invoices WHERE status != 'refunded'`).get() as { total: number }
  ).total;
  const activeDoctors = (
    db.prepare(`SELECT COUNT(*) as count FROM doctors WHERE status = 'active'`).get() as { count: number }
  ).count;

  const recentQueue = db
    .prepare(
      `SELECT a.*, p.full_name_ar as patient_name_ar, p.full_name_en as patient_name_en, p.mrn,
              d.name_ar as doctor_name_ar, d.name_en as doctor_name_en,
              r.room_number, r.name_ar as room_name_ar, r.name_en as room_name_en
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN doctors d ON a.doctor_id = d.id
       LEFT JOIN clinic_rooms r ON a.room_id = r.id
       WHERE a.appointment_date = ? AND a.status != 'cancelled'
       ORDER BY COALESCE(a.queue_number, 999) ASC, a.appointment_time ASC
       LIMIT 10`
    )
    .all(today);

  const appointmentsByStatus = db
    .prepare(
      `SELECT status, COUNT(*) as count FROM appointments GROUP BY status`
    )
    .all();

  const dailyTrend = db
    .prepare(
      `SELECT appointment_date as date, COUNT(*) as appointments
       FROM appointments
       GROUP BY appointment_date
       ORDER BY appointment_date ASC
       LIMIT 14`
    )
    .all();

  return res.json({
    role: user.role,
    stats: {
      totalPatients,
      todayAppointments,
      waitingCount,
      inConsultationCount,
      totalVisits,
      pendingLabs,
      totalRevenue,
      activeDoctors,
    },
    recentQueue,
    appointmentsByStatus,
    dailyTrend,
  });
});

// ==========================================
// PATIENTS (CRUD + Search + Sort + Full EMR Bundle)
// ==========================================
apiRouter.get('/patients', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  if (user.role === 'patient') {
    const row = db.prepare('SELECT * FROM patients WHERE id = ?').get(user.patientId);
    return res.json({ patients: row ? [row] : [] });
  }

  const search = String(req.query.search ?? '').trim();
  const gender = String(req.query.gender ?? '').trim();
  const sort = String(req.query.sort ?? 'newest');

  let orderClause = 'ORDER BY p.id DESC';
  if (sort === 'name_asc') orderClause = 'ORDER BY p.full_name_ar ASC';
  else if (sort === 'mrn_asc') orderClause = 'ORDER BY p.mrn ASC';

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (search) {
    conditions.push(
      '(p.full_name_ar LIKE ? OR p.full_name_en LIKE ? OR p.mrn LIKE ? OR p.phone LIKE ? OR p.national_id LIKE ?)'
    );
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }
  if (gender === 'male' || gender === 'female') {
    conditions.push('p.gender = ?');
    params.push(gender);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const patients = db
    .prepare(
      `SELECT p.*,
        (SELECT COUNT(*) FROM visits v WHERE v.patient_id = p.id) as visits_count,
        (SELECT COUNT(*) FROM appointments a WHERE a.patient_id = p.id) as appointments_count
       FROM patients p
       ${whereClause}
       ${orderClause}`
    )
    .all(...params);

  return res.json({ patients });
});

apiRouter.get('/patients/:id/emr', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const patientId = Number(req.params.id);
  if (!Number.isFinite(patientId)) {
    return res.status(400).json({ error: 'Invalid patient ID' });
  }

  if (!canAccessPatient(user, patientId)) {
    return res.status(403).json({ error: 'Forbidden: Row-level access denied for this patient record' });
  }

  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId);
  if (!patient) {
    return res.status(404).json({ error: 'Patient not found' });
  }

  const medicalRecord = db
    .prepare(
      `SELECT mr.*, d.name_ar as doctor_name_ar, d.name_en as doctor_name_en
       FROM medical_records mr
       LEFT JOIN doctors d ON mr.primary_doctor_id = d.id
       WHERE mr.patient_id = ?`
    )
    .get(patientId);

  const visitsQuery =
    user.role === 'patient'
      ? `SELECT v.*, d.name_ar as doctor_name_ar, d.name_en as doctor_name_en
         FROM visits v JOIN doctors d ON v.doctor_id = d.id
         WHERE v.patient_id = ? AND v.visible_to_patient = 1
         ORDER BY v.visit_date DESC, v.id DESC`
      : `SELECT v.*, d.name_ar as doctor_name_ar, d.name_en as doctor_name_en
         FROM visits v JOIN doctors d ON v.doctor_id = d.id
         WHERE v.patient_id = ?
         ORDER BY v.visit_date DESC, v.id DESC`;

  const visits = db.prepare(visitsQuery).all(patientId);
  const diagnoses = db
    .prepare(
      `SELECT dg.*, d.name_ar as doctor_name_ar, d.name_en as doctor_name_en
       FROM diagnoses dg JOIN doctors d ON dg.doctor_id = d.id
       WHERE dg.patient_id = ? ORDER BY dg.diagnosed_at DESC`
    )
    .all(patientId);
  const prescriptions = db
    .prepare(
      `SELECT pr.*, d.name_ar as doctor_name_ar, d.name_en as doctor_name_en
       FROM prescriptions pr JOIN doctors d ON pr.doctor_id = d.id
       WHERE pr.patient_id = ? ORDER BY pr.prescribed_at DESC`
    )
    .all(patientId);
  const labOrders = db
    .prepare(
      `SELECT lo.*, d.name_ar as doctor_name_ar, d.name_en as doctor_name_en,
              lr.id as result_id, lr.result_value, lr.unit, lr.reference_range, lr.is_abnormal, lr.interpretation, lr.verified_by, lr.reported_at
       FROM lab_orders lo
       JOIN doctors d ON lo.doctor_id = d.id
       LEFT JOIN lab_results lr ON lr.lab_order_id = lo.id
       WHERE lo.patient_id = ? ORDER BY lo.ordered_at DESC`
    )
    .all(patientId);
  const vitals = db
    .prepare('SELECT * FROM vitals WHERE patient_id = ? ORDER BY recorded_at DESC')
    .all(patientId);
  const history = db
    .prepare('SELECT * FROM medical_history WHERE patient_id = ? ORDER BY id DESC')
    .all(patientId);
  const referrals = db
    .prepare(
      `SELECT rf.*, d.name_ar as from_doctor_ar, d.name_en as from_doctor_en
       FROM referrals rf JOIN doctors d ON rf.from_doctor_id = d.id
       WHERE rf.patient_id = ? ORDER BY rf.referred_at DESC`
    )
    .all(patientId);
  const appointments = db
    .prepare(
      `SELECT a.*, d.name_ar as doctor_name_ar, d.name_en as doctor_name_en, r.name_ar as room_name_ar, r.name_en as room_name_en
       FROM appointments a
       JOIN doctors d ON a.doctor_id = d.id
       LEFT JOIN clinic_rooms r ON a.room_id = r.id
       WHERE a.patient_id = ? ORDER BY a.appointment_date DESC, a.appointment_time DESC`
    )
    .all(patientId);
  const invoices = db
    .prepare('SELECT * FROM invoices WHERE patient_id = ? ORDER BY issued_at DESC')
    .all(patientId);

  return res.json({
    patient,
    medicalRecord: medicalRecord ?? null,
    visits,
    diagnoses,
    prescriptions,
    labOrders,
    vitals,
    history,
    referrals,
    appointments,
    invoices,
  });
});

apiRouter.post(
  '/patients',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor', 'nurse', 'receptionist'], 'patients'),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const fullNameAr = String(b.full_name_ar ?? '').trim();
    const fullNameEn = String(b.full_name_en ?? '').trim() || fullNameAr;
    const nationalId = String(b.national_id ?? '').trim();
    const dob = String(b.dob ?? '').trim();
    const gender = b.gender === 'female' ? 'female' : 'male';
    const phone = String(b.phone ?? '').trim();

    if (!fullNameAr || !nationalId || !dob || !phone) {
      return res.status(400).json({ error: 'Name, National ID, DOB, and Phone are required' });
    }

    const lastRow = db.prepare('SELECT MAX(id) as maxId FROM patients').get() as { maxId: number | null };
    const nextNum = 1001 + (lastRow.maxId ?? 0);
    const mrn = `KC-${nextNum}`;

    const tx = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO patients (mrn, national_id, full_name_ar, full_name_en, dob, gender, blood_type, phone, email, address, emergency_contact_name, emergency_contact_phone, insurance_provider, insurance_number)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          mrn,
          nationalId,
          fullNameAr,
          fullNameEn,
          dob,
          gender,
          String(b.blood_type ?? 'O+'),
          phone,
          String(b.email ?? ''),
          String(b.address ?? ''),
          String(b.emergency_contact_name ?? ''),
          String(b.emergency_contact_phone ?? ''),
          String(b.insurance_provider ?? ''),
          String(b.insurance_number ?? '')
        );

      const newPatientId = Number(info.lastInsertRowid);
      const firstDoc = db.prepare('SELECT id FROM doctors LIMIT 1').get() as { id: number } | undefined;

      db.prepare(
        `INSERT INTO medical_records (patient_id, primary_doctor_id, summary_ar, summary_en)
         VALUES (?, ?, ?, ?)`
      ).run(
        newPatientId,
        firstDoc?.id ?? null,
        'تم إنشاء السجل الطبي الإلكتروني للمريض.',
        'Electronic medical record initialized for patient.'
      );

      return newPatientId;
    });

    const patientId = tx();
    const created = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId);

    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'PATIENT_CREATED',
      entityType: 'patients',
      entityId: patientId,
      details: `Registered patient ${mrn} (${fullNameAr})`,
      ipAddress: getClientIp(req),
    });

    return res.status(201).json({ patient: created });
  }
);

apiRouter.put(
  '/patients/:id',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor', 'nurse', 'receptionist'], 'patients'),
  (req: AuthRequest, res) => {
    const patientId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId);
    if (!existing) return res.status(404).json({ error: 'Patient not found' });

    const b = req.body ?? {};
    db.prepare(
      `UPDATE patients
       SET national_id = ?, full_name_ar = ?, full_name_en = ?, dob = ?, gender = ?, blood_type = ?,
           phone = ?, email = ?, address = ?, emergency_contact_name = ?, emergency_contact_phone = ?,
           insurance_provider = ?, insurance_number = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      String(b.national_id ?? (existing as any).national_id),
      String(b.full_name_ar ?? (existing as any).full_name_ar),
      String(b.full_name_en ?? (existing as any).full_name_en),
      String(b.dob ?? (existing as any).dob),
      b.gender === 'female' ? 'female' : 'male',
      String(b.blood_type ?? (existing as any).blood_type),
      String(b.phone ?? (existing as any).phone),
      String(b.email ?? (existing as any).email),
      String(b.address ?? (existing as any).address),
      String(b.emergency_contact_name ?? (existing as any).emergency_contact_name),
      String(b.emergency_contact_phone ?? (existing as any).emergency_contact_phone),
      String(b.insurance_provider ?? (existing as any).insurance_provider),
      String(b.insurance_number ?? (existing as any).insurance_number),
      patientId
    );

    const updated = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId);
    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'PATIENT_UPDATED',
      entityType: 'patients',
      entityId: patientId,
      details: `Updated demographics for patient ID ${patientId}`,
      ipAddress: getClientIp(req),
    });

    return res.json({ patient: updated });
  }
);

apiRouter.delete(
  '/patients/:id',
  requireAuth,
  requireRole(['admin']),
  (req: AuthRequest, res) => {
    const patientId = Number(req.params.id);
    const existing = db.prepare('SELECT mrn, full_name_ar FROM patients WHERE id = ?').get(patientId) as
      | { mrn: string; full_name_ar: string }
      | undefined;
    if (!existing) return res.status(404).json({ error: 'Patient not found' });

    db.prepare('DELETE FROM patients WHERE id = ?').run(patientId);

    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'PATIENT_DELETED',
      entityType: 'patients',
      entityId: patientId,
      details: `Deleted patient ${existing.mrn} (${existing.full_name_ar})`,
      ipAddress: getClientIp(req),
    });

    return res.json({ ok: true });
  }
);

// ==========================================
// APPOINTMENTS & CLINIC QUEUE MANAGEMENT
// ==========================================
apiRouter.get('/appointments', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const date = String(req.query.date ?? '').trim();
  const status = String(req.query.status ?? '').trim();
  const doctorId = req.query.doctor_id ? Number(req.query.doctor_id) : null;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (user.role === 'patient') {
    conditions.push('a.patient_id = ?');
    params.push(user.patientId ?? -1);
  }
  if (date) {
    conditions.push('a.appointment_date = ?');
    params.push(date);
  }
  if (status) {
    conditions.push('a.status = ?');
    params.push(status);
  }
  if (doctorId) {
    conditions.push('a.doctor_id = ?');
    params.push(doctorId);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const appointments = db
    .prepare(
      `SELECT a.*,
              p.full_name_ar as patient_name_ar, p.full_name_en as patient_name_en, p.mrn, p.phone as patient_phone,
              d.name_ar as doctor_name_ar, d.name_en as doctor_name_en, d.specialty_ar, d.specialty_en,
              r.room_number, r.name_ar as room_name_ar, r.name_en as room_name_en
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN doctors d ON a.doctor_id = d.id
       LEFT JOIN clinic_rooms r ON a.room_id = r.id
       ${whereClause}
       ORDER BY a.appointment_date DESC, a.appointment_time ASC`
    )
    .all(...params);

  return res.json({ appointments });
});

apiRouter.post('/appointments', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const b = req.body ?? {};

  const patientId = user.role === 'patient' ? user.patientId : Number(b.patient_id);
  const doctorId = Number(b.doctor_id);
  const appointmentDate = String(b.appointment_date ?? '').trim();
  const appointmentTime = String(b.appointment_time ?? '').trim();
  const reason = String(b.reason ?? '').trim();

  if (!patientId || !doctorId || !appointmentDate || !appointmentTime) {
    return res.status(400).json({ error: 'Patient, doctor, date, and time are required' });
  }

  const doc = db.prepare('SELECT id, room_id, name_ar, name_en FROM doctors WHERE id = ?').get(doctorId) as
    | { id: number; room_id: number | null; name_ar: string; name_en: string }
    | undefined;
  if (!doc) return res.status(404).json({ error: 'Doctor not found' });

  const roomId = b.room_id ? Number(b.room_id) : doc.room_id;
  const status = user.role === 'patient' ? 'scheduled' : String(b.status ?? 'scheduled');

  const info = db
    .prepare(
      `INSERT INTO appointments (patient_id, doctor_id, room_id, appointment_date, appointment_time, status, reason, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      patientId,
      doctorId,
      roomId ?? null,
      appointmentDate,
      appointmentTime,
      status,
      reason,
      String(b.notes ?? ''),
      user.id
    );

  const apptId = Number(info.lastInsertRowid);
  const patient = db.prepare('SELECT full_name_ar, full_name_en FROM patients WHERE id = ?').get(patientId) as {
    full_name_ar: string;
    full_name_en: string;
  };

  if (user.role === 'patient') {
    createNotification({
      targetRole: 'receptionist',
      titleAr: 'طلب موعد جديد من المريض',
      titleEn: 'New Patient Appointment Request',
      messageAr: `حجز المريض ${patient.full_name_ar} موعداً بتاريخ ${appointmentDate} الساعة ${appointmentTime}.`,
      messageEn: `${patient.full_name_en} requested an appointment on ${appointmentDate} at ${appointmentTime}.`,
      category: 'appointment',
    });
  }

  logAudit({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    action: 'APPOINTMENT_CREATED',
    entityType: 'appointments',
    entityId: apptId,
    details: `Appointment #${apptId} on ${appointmentDate} ${appointmentTime}`,
    ipAddress: getClientIp(req),
  });

  const created = db.prepare('SELECT * FROM appointments WHERE id = ?').get(apptId);
  return res.status(201).json({ appointment: created });
});

apiRouter.patch('/appointments/:id', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const apptId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM appointments WHERE id = ?').get(apptId) as any;
  if (!existing) return res.status(404).json({ error: 'Appointment not found' });

  if (user.role === 'patient') {
    if (existing.patient_id !== user.patientId) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    // Patients may only cancel their own scheduled appointment
    if (req.body?.status !== 'cancelled') {
      return res.status(403).json({ error: 'Patients may only cancel appointments' });
    }
  }

  const b = req.body ?? {};
  const newStatus = String(b.status ?? existing.status);
  let queueNumber = existing.queue_number;
  let checkedInAt = existing.checked_in_at;

  if (
    (newStatus === 'checked_in' || newStatus === 'waiting') &&
    !queueNumber
  ) {
    const maxQ = db
      .prepare('SELECT COALESCE(MAX(queue_number), 100) as m FROM appointments WHERE appointment_date = ?')
      .get(existing.appointment_date) as { m: number };
    queueNumber = maxQ.m + 1;
    checkedInAt = new Date().toISOString().replace('T', ' ').slice(0, 19);
  }

  db.prepare(
    `UPDATE appointments
     SET appointment_date = ?, appointment_time = ?, doctor_id = ?, room_id = ?,
         status = ?, queue_number = ?, checked_in_at = ?, reason = ?, notes = ?
     WHERE id = ?`
  ).run(
    String(b.appointment_date ?? existing.appointment_date),
    String(b.appointment_time ?? existing.appointment_time),
    Number(b.doctor_id ?? existing.doctor_id),
    b.room_id !== undefined ? (b.room_id ? Number(b.room_id) : null) : existing.room_id,
    newStatus,
    queueNumber,
    checkedInAt,
    String(b.reason ?? existing.reason),
    String(b.notes ?? existing.notes),
    apptId
  );

  // Sync room status if entering or leaving consultation
  if (existing.room_id && newStatus === 'in_consultation') {
    db.prepare(`UPDATE clinic_rooms SET status = 'occupied' WHERE id = ?`).run(existing.room_id);
    createNotification({
      targetRole: 'doctor',
      titleAr: 'دخول مريض لغرفة الكشف',
      titleEn: 'Patient Entered Consultation Room',
      messageAr: `الموعد رقم #${queueNumber || apptId} الآن تحت الكشف.`,
      messageEn: `Queue #${queueNumber || apptId} is now in consultation.`,
      category: 'queue',
    });
  } else if (existing.room_id && newStatus === 'completed') {
    db.prepare(`UPDATE clinic_rooms SET status = 'available' WHERE id = ?`).run(existing.room_id);
  }

  logAudit({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    action: 'APPOINTMENT_UPDATED',
    entityType: 'appointments',
    entityId: apptId,
    details: `Status changed to ${newStatus}`,
    ipAddress: getClientIp(req),
  });

  const updated = db.prepare('SELECT * FROM appointments WHERE id = ?').get(apptId);
  return res.json({ appointment: updated });
});

apiRouter.delete(
  '/appointments/:id',
  requireAuth,
  requirePermissionOrRole(['admin', 'receptionist'], 'appointments'),
  (req: AuthRequest, res) => {
    const apptId = Number(req.params.id);
    db.prepare('DELETE FROM appointments WHERE id = ?').run(apptId);
    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'APPOINTMENT_DELETED',
      entityType: 'appointments',
      entityId: apptId,
      details: `Deleted appointment #${apptId}`,
      ipAddress: getClientIp(req),
    });
    return res.json({ ok: true });
  }
);

// ==========================================
// CLINIC QUEUE, ROOMS & SCHEDULES
// ==========================================
apiRouter.get(
  '/queue',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor', 'nurse', 'receptionist'], 'queue'),
  (req, res) => {
    const date = String(req.query.date ?? new Date().toISOString().slice(0, 10));
    const queue = db
      .prepare(
        `SELECT a.*,
                p.full_name_ar as patient_name_ar, p.full_name_en as patient_name_en, p.mrn, p.phone as patient_phone, p.gender,
                d.name_ar as doctor_name_ar, d.name_en as doctor_name_en, d.specialty_ar, d.specialty_en,
                r.room_number, r.name_ar as room_name_ar, r.name_en as room_name_en
         FROM appointments a
         JOIN patients p ON a.patient_id = p.id
         JOIN doctors d ON a.doctor_id = d.id
         LEFT JOIN clinic_rooms r ON a.room_id = r.id
         WHERE a.appointment_date = ? AND a.status != 'cancelled'
         ORDER BY CASE a.status
           WHEN 'in_consultation' THEN 1
           WHEN 'waiting' THEN 2
           WHEN 'checked_in' THEN 3
           WHEN 'scheduled' THEN 4
           WHEN 'completed' THEN 5
           ELSE 6
         END, COALESCE(a.queue_number, 999) ASC, a.appointment_time ASC`
      )
      .all(date);

    const rooms = db.prepare('SELECT * FROM clinic_rooms ORDER BY room_number ASC').all();
    const schedules = db
      .prepare(
        `SELECT s.*, d.name_ar as doctor_name_ar, d.name_en as doctor_name_en, r.room_number, r.name_ar as room_name_ar, r.name_en as room_name_en
         FROM doctor_schedules s
         JOIN doctors d ON s.doctor_id = d.id
         LEFT JOIN clinic_rooms r ON s.room_id = r.id
         ORDER BY s.day_of_week ASC, s.start_time ASC`
      )
      .all();

    return res.json({ queue, rooms, schedules, date });
  }
);

apiRouter.post(
  '/rooms',
  requireAuth,
  requirePermissionOrRole(['admin', 'nurse', 'receptionist'], 'queue'),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const roomNumber = String(b.room_number ?? '').trim();
    const nameAr = String(b.name_ar ?? '').trim();
    const nameEn = String(b.name_en ?? '').trim() || nameAr;
    if (!roomNumber || !nameAr) {
      return res.status(400).json({ error: 'Room number and name are required' });
    }
    const info = db
      .prepare(
        `INSERT INTO clinic_rooms (room_number, name_ar, name_en, floor, room_type, status)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        roomNumber,
        nameAr,
        nameEn,
        String(b.floor ?? '1'),
        String(b.room_type ?? 'consultation'),
        String(b.status ?? 'available')
      );
    const room = db.prepare('SELECT * FROM clinic_rooms WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json({ room });
  }
);

apiRouter.patch(
  '/rooms/:id',
  requireAuth,
  requirePermissionOrRole(['admin', 'nurse', 'receptionist'], 'queue'),
  (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status ?? 'available');
    db.prepare('UPDATE clinic_rooms SET status = ? WHERE id = ?').run(status, id);
    const room = db.prepare('SELECT * FROM clinic_rooms WHERE id = ?').get(id);
    return res.json({ room });
  }
);

apiRouter.post(
  '/schedules',
  requireAuth,
  requireRole(['admin']),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const info = db
      .prepare(
        `INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, room_id, is_active)
         VALUES (?, ?, ?, ?, ?, 1)`
      )
      .run(
        Number(b.doctor_id),
        Number(b.day_of_week),
        String(b.start_time ?? '09:00'),
        String(b.end_time ?? '17:00'),
        b.room_id ? Number(b.room_id) : null
      );
    const schedule = db.prepare('SELECT * FROM doctor_schedules WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json({ schedule });
  }
);

// ==========================================
// DOCTORS & STAFF MANAGEMENT
// ==========================================
apiRouter.get('/doctors', requireAuth, (_req, res) => {
  const doctors = db
    .prepare(
      `SELECT d.*, r.room_number, r.name_ar as room_name_ar, r.name_en as room_name_en
       FROM doctors d
       LEFT JOIN clinic_rooms r ON d.room_id = r.id
       ORDER BY d.id ASC`
    )
    .all();
  return res.json({ doctors });
});

apiRouter.post(
  '/doctors',
  requireAuth,
  requireRole(['admin']),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const nameAr = String(b.name_ar ?? '').trim();
    const nameEn = String(b.name_en ?? '').trim() || nameAr;
    const specialtyAr = String(b.specialty_ar ?? '').trim();
    const specialtyEn = String(b.specialty_en ?? '').trim() || specialtyAr;
    const licenseNo = String(b.license_no ?? '').trim();
    const phone = String(b.phone ?? '').trim();
    const email = String(b.email ?? '').trim();

    if (!nameAr || !specialtyAr || !licenseNo || !phone || !email) {
      return res.status(400).json({ error: 'All doctor fields are required' });
    }

    const info = db
      .prepare(
        `INSERT INTO doctors (name_ar, name_en, specialty_ar, specialty_en, license_no, phone, email, room_id, consultation_fee, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        nameAr,
        nameEn,
        specialtyAr,
        specialtyEn,
        licenseNo,
        phone,
        email,
        b.room_id ? Number(b.room_id) : null,
        Number(b.consultation_fee ?? 250),
        String(b.status ?? 'active')
      );

    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'DOCTOR_ADDED',
      entityType: 'doctors',
      entityId: Number(info.lastInsertRowid),
      details: `Added doctor ${nameAr}`,
      ipAddress: getClientIp(req),
    });

    const doctor = db.prepare('SELECT * FROM doctors WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json({ doctor });
  }
);

apiRouter.get(
  '/staff',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor', 'nurse', 'receptionist'], 'staff'),
  (_req, res) => {
    const staff = db.prepare('SELECT * FROM staff ORDER BY id ASC').all();
    return res.json({ staff });
  }
);

apiRouter.post(
  '/staff',
  requireAuth,
  requirePermissionOrRole(['admin'], 'staff'),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    if (!b.name_ar || !b.position_ar || !b.department || !b.phone || !b.email) {
      return res.status(400).json({ error: 'Required staff fields missing' });
    }
    const info = db
      .prepare(
        `INSERT INTO staff (name_ar, name_en, position_ar, position_en, department, phone, email, shift, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(b.name_ar),
        String(b.name_en || b.name_ar),
        String(b.position_ar),
        String(b.position_en || b.position_ar),
        String(b.department),
        String(b.phone),
        String(b.email),
        String(b.shift ?? 'morning'),
        String(b.status ?? 'active')
      );
    const member = db.prepare('SELECT * FROM staff WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json({ member });
  }
);

// ==========================================
// CLINICAL VISITS
// ==========================================
apiRouter.get('/visits', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const patientId = req.query.patient_id ? Number(req.query.patient_id) : null;

  if (user.role === 'patient') {
    const visits = db
      .prepare(
        `SELECT v.*, p.full_name_ar as patient_name_ar, p.full_name_en as patient_name_en, p.mrn,
                d.name_ar as doctor_name_ar, d.name_en as doctor_name_en
         FROM visits v
         JOIN patients p ON v.patient_id = p.id
         JOIN doctors d ON v.doctor_id = d.id
         WHERE v.patient_id = ? AND v.visible_to_patient = 1
         ORDER BY v.visit_date DESC, v.id DESC`
      )
      .all(user.patientId ?? -1);
    return res.json({ visits });
  }

  const where = patientId ? 'WHERE v.patient_id = ?' : '';
  const visits = db
    .prepare(
      `SELECT v.*, p.full_name_ar as patient_name_ar, p.full_name_en as patient_name_en, p.mrn,
              d.name_ar as doctor_name_ar, d.name_en as doctor_name_en
       FROM visits v
       JOIN patients p ON v.patient_id = p.id
       JOIN doctors d ON v.doctor_id = d.id
       ${where}
       ORDER BY v.visit_date DESC, v.id DESC`
    )
    .all(...(patientId ? [patientId] : []));

  return res.json({ visits });
});

apiRouter.post(
  '/visits',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor'], 'visits'),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const patientId = Number(b.patient_id);
    const doctorId = Number(b.doctor_id || req.user!.doctorId || 1);
    const chiefComplaint = String(b.chief_complaint ?? '').trim();
    if (!patientId || !chiefComplaint) {
      return res.status(400).json({ error: 'Patient and chief complaint are required' });
    }

    const info = db
      .prepare(
        `INSERT INTO visits (appointment_id, patient_id, doctor_id, visit_date, chief_complaint, clinical_notes, examination_findings, treatment_plan, visible_to_patient)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        b.appointment_id ? Number(b.appointment_id) : null,
        patientId,
        doctorId,
        String(b.visit_date || new Date().toISOString().slice(0, 10)),
        chiefComplaint,
        String(b.clinical_notes ?? ''),
        String(b.examination_findings ?? ''),
        String(b.treatment_plan ?? ''),
        b.visible_to_patient === false || b.visible_to_patient === 0 ? 0 : 1
      );

    const visitId = Number(info.lastInsertRowid);
    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'VISIT_RECORDED',
      entityType: 'visits',
      entityId: visitId,
      details: `Recorded visit for patient #${patientId}`,
      ipAddress: getClientIp(req),
    });

    const visit = db.prepare('SELECT * FROM visits WHERE id = ?').get(visitId);
    return res.status(201).json({ visit });
  }
);

// ==========================================
// DIAGNOSES
// ==========================================
apiRouter.get('/diagnoses', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const patientId = user.role === 'patient' ? user.patientId : req.query.patient_id ? Number(req.query.patient_id) : null;
  const where = patientId ? 'WHERE dg.patient_id = ?' : '';
  const diagnoses = db
    .prepare(
      `SELECT dg.*, p.full_name_ar as patient_name_ar, p.full_name_en as patient_name_en, p.mrn,
              d.name_ar as doctor_name_ar, d.name_en as doctor_name_en
       FROM diagnoses dg
       JOIN patients p ON dg.patient_id = p.id
       JOIN doctors d ON dg.doctor_id = d.id
       ${where}
       ORDER BY dg.diagnosed_at DESC`
    )
    .all(...(patientId ? [patientId] : []));
  return res.json({ diagnoses });
});

apiRouter.post(
  '/diagnoses',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor'], 'diagnoses'),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const patientId = Number(b.patient_id);
    const doctorId = Number(b.doctor_id || req.user!.doctorId || 1);
    const titleAr = String(b.title_ar ?? '').trim();
    const titleEn = String(b.title_en ?? '').trim() || titleAr;

    if (!patientId || !titleAr) {
      return res.status(400).json({ error: 'Patient and diagnosis title are required' });
    }

    const info = db
      .prepare(
        `INSERT INTO diagnoses (visit_id, patient_id, doctor_id, icd10_code, title_ar, title_en, severity, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        b.visit_id ? Number(b.visit_id) : null,
        patientId,
        doctorId,
        String(b.icd10_code ?? ''),
        titleAr,
        titleEn,
        String(b.severity ?? 'moderate'),
        String(b.status ?? 'active'),
        String(b.notes ?? '')
      );

    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'DIAGNOSIS_CREATED',
      entityType: 'diagnoses',
      entityId: Number(info.lastInsertRowid),
      details: `Diagnosis ${titleAr} for patient #${patientId}`,
      ipAddress: getClientIp(req),
    });

    const diagnosis = db.prepare('SELECT * FROM diagnoses WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json({ diagnosis });
  }
);

// ==========================================
// MEDICATIONS & PRESCRIPTIONS
// ==========================================
apiRouter.get('/medications', requireAuth, (_req, res) => {
  const medications = db.prepare('SELECT * FROM medications ORDER BY name_en ASC').all();
  return res.json({ medications });
});

apiRouter.post(
  '/medications',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor', 'nurse'], 'medications'),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    if (!b.code || !b.name_ar || !b.generic_name) {
      return res.status(400).json({ error: 'Code, Arabic name, and generic name are required' });
    }
    const info = db
      .prepare(
        `INSERT INTO medications (code, name_ar, name_en, generic_name, category, dosage_form, strength, stock_qty, unit_price, manufacturer)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(b.code),
        String(b.name_ar),
        String(b.name_en || b.name_ar),
        String(b.generic_name),
        String(b.category ?? 'General'),
        String(b.dosage_form ?? 'Tablet'),
        String(b.strength ?? ''),
        Number(b.stock_qty ?? 0),
        Number(b.unit_price ?? 0),
        String(b.manufacturer ?? '')
      );
    const medication = db.prepare('SELECT * FROM medications WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json({ medication });
  }
);

apiRouter.get('/prescriptions', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const patientId = user.role === 'patient' ? user.patientId : req.query.patient_id ? Number(req.query.patient_id) : null;
  const where = patientId ? 'WHERE pr.patient_id = ?' : '';
  const prescriptions = db
    .prepare(
      `SELECT pr.*, p.full_name_ar as patient_name_ar, p.full_name_en as patient_name_en, p.mrn,
              d.name_ar as doctor_name_ar, d.name_en as doctor_name_en
       FROM prescriptions pr
       JOIN patients p ON pr.patient_id = p.id
       JOIN doctors d ON pr.doctor_id = d.id
       ${where}
       ORDER BY pr.prescribed_at DESC`
    )
    .all(...(patientId ? [patientId] : []));
  return res.json({ prescriptions });
});

apiRouter.post(
  '/prescriptions',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor'], 'prescriptions'),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const patientId = Number(b.patient_id);
    const doctorId = Number(b.doctor_id || req.user!.doctorId || 1);
    const medicationName = String(b.medication_name ?? '').trim();
    const dosage = String(b.dosage ?? '').trim();
    const frequency = String(b.frequency ?? '').trim();
    const duration = String(b.duration ?? '').trim();

    if (!patientId || !medicationName || !dosage || !frequency || !duration) {
      return res.status(400).json({ error: 'Patient, medication, dosage, frequency, and duration are required' });
    }

    const info = db
      .prepare(
        `INSERT INTO prescriptions (visit_id, patient_id, doctor_id, medication_id, medication_name, dosage, frequency, duration, route, instructions, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        b.visit_id ? Number(b.visit_id) : null,
        patientId,
        doctorId,
        b.medication_id ? Number(b.medication_id) : null,
        medicationName,
        dosage,
        frequency,
        duration,
        String(b.route ?? 'Oral'),
        String(b.instructions ?? ''),
        'active'
      );

    const patUser = db.prepare('SELECT user_id FROM patients WHERE id = ?').get(patientId) as
      | { user_id: number | null }
      | undefined;
    if (patUser?.user_id) {
      createNotification({
        userId: patUser.user_id,
        targetRole: 'patient',
        titleAr: 'وصفة طبية جديدة',
        titleEn: 'New Prescription Issued',
        messageAr: `تم إصدار وصفة طبية جديدة: ${medicationName} (${dosage}).`,
        messageEn: `A new prescription has been issued: ${medicationName} (${dosage}).`,
        category: 'prescription',
      });
    }

    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'PRESCRIPTION_CREATED',
      entityType: 'prescriptions',
      entityId: Number(info.lastInsertRowid),
      details: `Prescribed ${medicationName} for patient #${patientId}`,
      ipAddress: getClientIp(req),
    });

    const prescription = db.prepare('SELECT * FROM prescriptions WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json({ prescription });
  }
);

// ==========================================
// LAB ORDERS & RESULTS
// ==========================================
apiRouter.get('/labs', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const patientId = user.role === 'patient' ? user.patientId : req.query.patient_id ? Number(req.query.patient_id) : null;
  const where = patientId ? 'WHERE lo.patient_id = ?' : '';
  const labs = db
    .prepare(
      `SELECT lo.*,
              p.full_name_ar as patient_name_ar, p.full_name_en as patient_name_en, p.mrn,
              d.name_ar as doctor_name_ar, d.name_en as doctor_name_en,
              lr.id as result_id, lr.result_value, lr.unit, lr.reference_range, lr.is_abnormal, lr.interpretation, lr.verified_by, lr.reported_at
       FROM lab_orders lo
       JOIN patients p ON lo.patient_id = p.id
       JOIN doctors d ON lo.doctor_id = d.id
       LEFT JOIN lab_results lr ON lr.lab_order_id = lo.id
       ${where}
       ORDER BY lo.ordered_at DESC`
    )
    .all(...(patientId ? [patientId] : []));
  return res.json({ labs });
});

apiRouter.post(
  '/labs',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor', 'nurse'], 'labs'),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const patientId = Number(b.patient_id);
    const doctorId = Number(b.doctor_id || req.user!.doctorId || 1);
    if (!patientId || !b.test_code || !b.test_name_ar) {
      return res.status(400).json({ error: 'Patient, test code, and test name are required' });
    }
    const info = db
      .prepare(
        `INSERT INTO lab_orders (visit_id, patient_id, doctor_id, test_code, test_name_ar, test_name_en, priority, status, clinical_indication)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'ordered', ?)`
      )
      .run(
        b.visit_id ? Number(b.visit_id) : null,
        patientId,
        doctorId,
        String(b.test_code),
        String(b.test_name_ar),
        String(b.test_name_en || b.test_name_ar),
        b.priority === 'urgent' ? 'urgent' : 'routine',
        String(b.clinical_indication ?? '')
      );

    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'LAB_ORDER_CREATED',
      entityType: 'lab_orders',
      entityId: Number(info.lastInsertRowid),
      details: `Ordered ${b.test_code} for patient #${patientId}`,
      ipAddress: getClientIp(req),
    });

    const labOrder = db.prepare('SELECT * FROM lab_orders WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json({ labOrder });
  }
);

apiRouter.post(
  '/labs/:orderId/result',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor', 'nurse'], 'labs'),
  (req: AuthRequest, res) => {
    const orderId = Number(req.params.orderId);
    const order = db.prepare('SELECT * FROM lab_orders WHERE id = ?').get(orderId) as any;
    if (!order) return res.status(404).json({ error: 'Lab order not found' });

    const b = req.body ?? {};
    const resultValue = String(b.result_value ?? '').trim();
    if (!resultValue) {
      return res.status(400).json({ error: 'Result value is required' });
    }

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO lab_results (lab_order_id, patient_id, result_value, unit, reference_range, is_abnormal, interpretation, verified_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(lab_order_id) DO UPDATE SET
           result_value = excluded.result_value,
           unit = excluded.unit,
           reference_range = excluded.reference_range,
           is_abnormal = excluded.is_abnormal,
           interpretation = excluded.interpretation,
           verified_by = excluded.verified_by,
           reported_at = datetime('now')`
      ).run(
        orderId,
        order.patient_id,
        resultValue,
        String(b.unit ?? ''),
        String(b.reference_range ?? ''),
        b.is_abnormal ? 1 : 0,
        String(b.interpretation ?? ''),
        String(b.verified_by || req.user!.full_name_ar)
      );

      db.prepare(`UPDATE lab_orders SET status = 'completed' WHERE id = ?`).run(orderId);
    });
    tx();

    const patUser = db.prepare('SELECT user_id FROM patients WHERE id = ?').get(order.patient_id) as
      | { user_id: number | null }
      | undefined;
    if (patUser?.user_id) {
      createNotification({
        userId: patUser.user_id,
        targetRole: 'patient',
        titleAr: 'اعتماد نتيجة تحليل مختبر',
        titleEn: 'Lab Result Published',
        messageAr: `تم اعتماد نتيجة تحليل ${order.test_name_ar}.`,
        messageEn: `Result for ${order.test_name_en} is now available.`,
        category: 'lab',
      });
    }

    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'LAB_RESULT_RECORDED',
      entityType: 'lab_results',
      entityId: orderId,
      details: `Recorded lab result for order #${orderId}`,
      ipAddress: getClientIp(req),
    });

    return res.json({ ok: true });
  }
);

// ==========================================
// VITAL SIGNS (Auto-BMI calculation)
// ==========================================
apiRouter.get('/vitals', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const patientId = user.role === 'patient' ? user.patientId : req.query.patient_id ? Number(req.query.patient_id) : null;
  const where = patientId ? 'WHERE vt.patient_id = ?' : '';
  const vitals = db
    .prepare(
      `SELECT vt.*, p.full_name_ar as patient_name_ar, p.full_name_en as patient_name_en, p.mrn
       FROM vitals vt
       JOIN patients p ON vt.patient_id = p.id
       ${where}
       ORDER BY vt.recorded_at DESC`
    )
    .all(...(patientId ? [patientId] : []));
  return res.json({ vitals });
});

apiRouter.post(
  '/vitals',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor', 'nurse', 'receptionist'], 'vitals'),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const patientId = Number(b.patient_id);
    const systolic = Number(b.systolic_bp);
    const diastolic = Number(b.diastolic_bp);
    const heartRate = Number(b.heart_rate);
    const temperature = Number(b.temperature);
    const heightCm = Number(b.height_cm);
    const weightKg = Number(b.weight_kg);
    const spo2 = Number(b.oxygen_saturation);

    if (!patientId || !systolic || !diastolic || !heartRate || !temperature || !heightCm || !weightKg || !spo2) {
      return res.status(400).json({ error: 'All 7 vital measurements are required' });
    }

    const heightM = heightCm / 100;
    const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));

    const info = db
      .prepare(
        `INSERT INTO vitals (patient_id, visit_id, recorded_by, systolic_bp, diastolic_bp, heart_rate, temperature, height_cm, weight_kg, oxygen_saturation, bmi, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        patientId,
        b.visit_id ? Number(b.visit_id) : null,
        req.user!.id,
        systolic,
        diastolic,
        heartRate,
        temperature,
        heightCm,
        weightKg,
        spo2,
        bmi,
        String(b.notes ?? '')
      );

    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'VITALS_RECORDED',
      entityType: 'vitals',
      entityId: Number(info.lastInsertRowid),
      details: `Vitals recorded for patient #${patientId} (BMI ${bmi})`,
      ipAddress: getClientIp(req),
    });

    const vital = db.prepare('SELECT * FROM vitals WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json({ vital });
  }
);

// ==========================================
// MEDICAL HISTORY (Allergies, Chronic, Surgeries)
// ==========================================
apiRouter.get('/history', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const patientId = user.role === 'patient' ? user.patientId : req.query.patient_id ? Number(req.query.patient_id) : null;
  const where = patientId ? 'WHERE mh.patient_id = ?' : '';
  const history = db
    .prepare(
      `SELECT mh.*, p.full_name_ar as patient_name_ar, p.full_name_en as patient_name_en, p.mrn
       FROM medical_history mh
       JOIN patients p ON mh.patient_id = p.id
       ${where}
       ORDER BY mh.id DESC`
    )
    .all(...(patientId ? [patientId] : []));
  return res.json({ history });
});

apiRouter.post(
  '/history',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor', 'nurse'], 'history'),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const patientId = Number(b.patient_id);
    if (!patientId || !b.record_type || !b.title_ar) {
      return res.status(400).json({ error: 'Patient, type, and title are required' });
    }
    const info = db
      .prepare(
        `INSERT INTO medical_history (patient_id, record_type, title_ar, title_en, severity, onset_date, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        patientId,
        String(b.record_type),
        String(b.title_ar),
        String(b.title_en || b.title_ar),
        String(b.severity ?? 'moderate'),
        String(b.onset_date ?? ''),
        String(b.status ?? 'active'),
        String(b.notes ?? '')
      );
    const entry = db.prepare('SELECT * FROM medical_history WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json({ entry });
  }
);

// ==========================================
// REFERRALS
// ==========================================
apiRouter.get('/referrals', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const patientId = user.role === 'patient' ? user.patientId : req.query.patient_id ? Number(req.query.patient_id) : null;
  const where = patientId ? 'WHERE rf.patient_id = ?' : '';
  const referrals = db
    .prepare(
      `SELECT rf.*, p.full_name_ar as patient_name_ar, p.full_name_en as patient_name_en, p.mrn,
              d.name_ar as from_doctor_ar, d.name_en as from_doctor_en
       FROM referrals rf
       JOIN patients p ON rf.patient_id = p.id
       JOIN doctors d ON rf.from_doctor_id = d.id
       ${where}
       ORDER BY rf.referred_at DESC`
    )
    .all(...(patientId ? [patientId] : []));
  return res.json({ referrals });
});

apiRouter.post(
  '/referrals',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor'], 'referrals'),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const patientId = Number(b.patient_id);
    const doctorId = Number(b.from_doctor_id || req.user!.doctorId || 1);
    if (!patientId || !b.to_specialty_ar || !b.to_facility || !b.reason) {
      return res.status(400).json({ error: 'Patient, specialty, facility, and reason are required' });
    }
    const info = db
      .prepare(
        `INSERT INTO referrals (patient_id, from_doctor_id, to_specialty_ar, to_specialty_en, to_facility, urgency, reason, clinical_summary, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
      )
      .run(
        patientId,
        doctorId,
        String(b.to_specialty_ar),
        String(b.to_specialty_en || b.to_specialty_ar),
        String(b.to_facility),
        String(b.urgency ?? 'routine'),
        String(b.reason),
        String(b.clinical_summary ?? '')
      );
    const referral = db.prepare('SELECT * FROM referrals WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json({ referral });
  }
);

// ==========================================
// INVOICES & PAYMENTS
// ==========================================
apiRouter.get('/invoices', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const where = user.role === 'patient' ? 'WHERE inv.patient_id = ?' : '';
  const invoices = db
    .prepare(
      `SELECT inv.*, p.full_name_ar as patient_name_ar, p.full_name_en as patient_name_en, p.mrn
       FROM invoices inv
       JOIN patients p ON inv.patient_id = p.id
       ${where}
       ORDER BY inv.issued_at DESC`
    )
    .all(...(user.role === 'patient' ? [user.patientId ?? -1] : []));
  return res.json({ invoices });
});

apiRouter.post(
  '/invoices',
  requireAuth,
  requirePermissionOrRole(['admin', 'receptionist'], 'billing'),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const patientId = Number(b.patient_id);
    const subtotal = Number(b.subtotal ?? 0);
    const discount = Number(b.discount ?? 0);
    const tax = Number(b.tax ?? 0);
    const totalAmount = Math.max(0, subtotal - discount + tax);
    const paidAmount = Math.min(totalAmount, Number(b.paid_amount ?? 0));

    if (!patientId || !b.service_description || subtotal <= 0) {
      return res.status(400).json({ error: 'Patient, service description, and positive subtotal are required' });
    }

    const status =
      paidAmount >= totalAmount ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';
    const invNum = `INV-2026-${String(Math.floor(100 + Math.random() * 900))}`;

    const info = db
      .prepare(
        `INSERT INTO invoices (invoice_number, patient_id, appointment_id, issued_by, service_description, subtotal, discount, tax, total_amount, paid_amount, payment_method, status, paid_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        invNum,
        patientId,
        b.appointment_id ? Number(b.appointment_id) : null,
        req.user!.id,
        String(b.service_description),
        subtotal,
        discount,
        tax,
        totalAmount,
        paidAmount,
        String(b.payment_method ?? 'card'),
        status,
        paidAmount > 0 ? new Date().toISOString().replace('T', ' ').slice(0, 19) : null
      );

    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'INVOICE_CREATED',
      entityType: 'invoices',
      entityId: Number(info.lastInsertRowid),
      details: `Issued ${invNum} (${totalAmount} SAR)`,
      ipAddress: getClientIp(req),
    });

    const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json({ invoice });
  }
);

apiRouter.patch(
  '/invoices/:id/pay',
  requireAuth,
  requirePermissionOrRole(['admin', 'receptionist'], 'billing'),
  (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(id) as any;
    if (!inv) return res.status(404).json({ error: 'Invoice not found' });

    const amount = Number(req.body?.amount ?? inv.total_amount - inv.paid_amount);
    const newPaid = Math.min(inv.total_amount, Number(inv.paid_amount) + Math.max(0, amount));
    const status = newPaid >= inv.total_amount ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';

    db.prepare(
      `UPDATE invoices SET paid_amount = ?, payment_method = ?, status = ?, paid_at = datetime('now') WHERE id = ?`
    ).run(newPaid, String(req.body?.payment_method ?? inv.payment_method), status, id);

    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'INVOICE_PAYMENT',
      entityType: 'invoices',
      entityId: id,
      details: `Recorded payment of ${amount} SAR for ${inv.invoice_number}`,
      ipAddress: getClientIp(req),
    });

    const updated = db.prepare('SELECT * FROM invoices WHERE id = ?').get(id);
    return res.json({ invoice: updated });
  }
);

// ==========================================
// NOTIFICATIONS (Role & User Scoped)
// ==========================================
apiRouter.get('/notifications', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const notifications = db
    .prepare(
      `SELECT * FROM notifications
       WHERE user_id = ? OR (user_id IS NULL AND target_role = ?)
       ORDER BY created_at DESC, id DESC
       LIMIT 50`
    )
    .all(user.id, user.role);
  return res.json({ notifications });
});

apiRouter.patch('/notifications/:id/read', requireAuth, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const user = req.user!;
  db.prepare(
    `UPDATE notifications SET is_read = 1
     WHERE id = ? AND (user_id = ? OR (user_id IS NULL AND target_role = ?))`
  ).run(id, user.id, user.role);
  return res.json({ ok: true });
});

apiRouter.post('/notifications/mark-all-read', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  db.prepare(
    `UPDATE notifications SET is_read = 1
     WHERE user_id = ? OR (user_id IS NULL AND target_role = ?)`
  ).run(user.id, user.role);
  return res.json({ ok: true });
});

// ==========================================
// ANALYTICS & REPORTS
// ==========================================
apiRouter.get(
  '/analytics',
  requireAuth,
  requirePermissionOrRole(['admin', 'doctor', 'nurse', 'receptionist'], 'analytics'),
  (_req, res) => {
    const appointmentsByDay = db
      .prepare(
        `SELECT appointment_date as date,
                COUNT(*) as total,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
                SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled
         FROM appointments
         GROUP BY appointment_date
         ORDER BY appointment_date ASC`
      )
      .all();

    const appointmentsByMonth = db
      .prepare(
        `SELECT substr(appointment_date, 1, 7) as month, COUNT(*) as total
         FROM appointments
         GROUP BY substr(appointment_date, 1, 7)
         ORDER BY month ASC`
      )
      .all();

    const visitsByDoctor = db
      .prepare(
        `SELECT d.name_ar, d.name_en, COUNT(v.id) as visits
         FROM doctors d
         LEFT JOIN visits v ON v.doctor_id = d.id
         GROUP BY d.id`
      )
      .all();

    const genderDistribution = db
      .prepare(`SELECT gender, COUNT(*) as count FROM patients GROUP BY gender`)
      .all();

    const revenueSummary = db
      .prepare(
        `SELECT status, COUNT(*) as count, COALESCE(SUM(total_amount), 0) as billed, COALESCE(SUM(paid_amount), 0) as collected
         FROM invoices GROUP BY status`
      )
      .all();

    const topDiagnoses = db
      .prepare(
        `SELECT title_ar, title_en, icd10_code, COUNT(*) as count
         FROM diagnoses GROUP BY title_ar, title_en, icd10_code ORDER BY count DESC LIMIT 6`
      )
      .all();

    return res.json({
      appointmentsByDay,
      appointmentsByMonth,
      visitsByDoctor,
      genderDistribution,
      revenueSummary,
      topDiagnoses,
    });
  }
);

// ==========================================
// AUDIT LOGS & ADMIN SETTINGS / USERS
// ==========================================
apiRouter.get(
  '/audit-logs',
  requireAuth,
  requirePermissionOrRole(['admin'], 'audit_logs'),
  (req, res) => {
    const search = String(req.query.search ?? '').trim();
    const where = search
      ? 'WHERE user_email LIKE ? OR action LIKE ? OR entity_type LIKE ? OR details LIKE ?'
      : '';
    const like = `%${search}%`;
    const logs = db
      .prepare(
        `SELECT * FROM audit_logs ${where} ORDER BY id DESC LIMIT 150`
      )
      .all(...(search ? [like, like, like, like] : []));
    return res.json({ logs });
  }
);

function sanitizePermissionsInput(role: UserRole, input: unknown): string | null {
  if (role === 'patient' || input === null || input === undefined) {
    return null;
  }
  if (!Array.isArray(input)) {
    return null;
  }
  const validSet = new Set(
    input.filter(
      (item): item is string =>
        typeof item === 'string' && (ALL_SECTIONS as readonly string[]).includes(item)
    )
  );
  validSet.add('dashboard');
  const normalized = Array.from(validSet);
  const defaults = DEFAULT_ROLE_PERMISSIONS[role];
  if (
    normalized.length === defaults.length &&
    defaults.every((sec) => validSet.has(sec))
  ) {
    return null;
  }
  return JSON.stringify(normalized);
}

apiRouter.get(
  '/users',
  requireAuth,
  requireRole(['admin']),
  (_req, res) => {
    const rawUsers = db
      .prepare(
        'SELECT id, email, role, full_name_ar, full_name_en, phone, permissions, is_active, created_at FROM users ORDER BY id ASC'
      )
      .all() as Array<{
      id: number;
      email: string;
      role: UserRole;
      full_name_ar: string;
      full_name_en: string;
      phone: string;
      permissions: string | null;
      is_active: number;
      created_at: string;
    }>;

    const users = rawUsers.map((u) => ({
      id: u.id,
      email: u.email,
      role: u.role,
      full_name_ar: u.full_name_ar,
      full_name_en: u.full_name_en,
      phone: u.phone,
      is_active: u.is_active,
      created_at: u.created_at,
      permissions: resolvePermissions(u.role, u.permissions),
      has_custom_permissions: Boolean(u.permissions),
    }));

    return res.json({
      users,
      role_defaults: DEFAULT_ROLE_PERMISSIONS,
      all_sections: ALL_SECTIONS,
    });
  }
);

apiRouter.post(
  '/users',
  requireAuth,
  requireRole(['admin']),
  (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const email = String(b.email ?? '').trim().toLowerCase();
    const password = String(b.password ?? '');
    const role = String(b.role ?? '') as UserRole;
    const fullNameAr = String(b.full_name_ar ?? '').trim();
    const fullNameEn = String(b.full_name_en ?? '').trim() || fullNameAr;
    const phone = String(b.phone ?? '').trim();

    if (
      !email ||
      password.length < 6 ||
      !['admin', 'doctor', 'nurse', 'receptionist', 'patient'].includes(role) ||
      !fullNameAr
    ) {
      return res
        .status(400)
        .json({ error: 'Valid email, password (min 6 chars), role, and name are required' });
    }

    const exists = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(email);
    if (exists) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const permissionsJson = sanitizePermissionsInput(role, b.permissions);

    const tx = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO users (email, password_hash, role, full_name_ar, full_name_en, phone, permissions)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          email,
          hashPassword(password),
          role,
          fullNameAr,
          fullNameEn,
          phone,
          permissionsJson
        );
      const userId = Number(info.lastInsertRowid);

      // Sync with clinical directory tables when creating doctor or nurse/receptionist
      if (role === 'doctor') {
        const existingDoc = db.prepare('SELECT id FROM doctors WHERE LOWER(email) = ?').get(email);
        if (!existingDoc) {
          const lic = String(b.license_no ?? '').trim() || `SCFHS-${10000 + userId}`;
          db.prepare(
            `INSERT INTO doctors (user_id, name_ar, name_en, specialty_ar, specialty_en, license_no, phone, email, consultation_fee, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`
          ).run(
            userId,
            fullNameAr,
            fullNameEn,
            String(b.specialty_ar ?? '').trim() || 'طب عام',
            String(b.specialty_en ?? '').trim() || 'General Medicine',
            lic,
            phone || '0500000000',
            email,
            Number(b.consultation_fee ?? 250)
          );
        }
      } else if (role === 'nurse' || role === 'receptionist') {
        const existingStaff = db.prepare('SELECT id FROM staff WHERE LOWER(email) = ?').get(email);
        if (!existingStaff) {
          const defaultPosAr = role === 'nurse' ? 'ممرض / ممرضة' : 'موظف استقبال';
          const defaultPosEn = role === 'nurse' ? 'Registered Nurse' : 'Receptionist';
          const defaultDept = role === 'nurse' ? 'Nursing' : 'Front Desk';
          db.prepare(
            `INSERT INTO staff (user_id, name_ar, name_en, position_ar, position_en, department, phone, email, shift, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`
          ).run(
            userId,
            fullNameAr,
            fullNameEn,
            String(b.position_ar ?? '').trim() || defaultPosAr,
            String(b.position_en ?? '').trim() || defaultPosEn,
            String(b.department ?? '').trim() || defaultDept,
            phone || '0500000000',
            email,
            String(b.shift ?? 'morning')
          );
        }
      }

      return userId;
    });

    const createdId = tx();

    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'USER_CREATED',
      entityType: 'users',
      entityId: createdId,
      details: `Created user ${email} with role ${role}${permissionsJson ? ' (custom permissions)' : ''}`,
      ipAddress: getClientIp(req),
    });

    const row = db
      .prepare(
        'SELECT id, email, role, full_name_ar, full_name_en, phone, permissions, is_active, created_at FROM users WHERE id = ?'
      )
      .get(createdId) as {
      id: number;
      email: string;
      role: UserRole;
      full_name_ar: string;
      full_name_en: string;
      phone: string;
      permissions: string | null;
      is_active: number;
      created_at: string;
    };

    return res.status(201).json({
      user: {
        id: row.id,
        email: row.email,
        role: row.role,
        full_name_ar: row.full_name_ar,
        full_name_en: row.full_name_en,
        phone: row.phone,
        is_active: row.is_active,
        created_at: row.created_at,
        permissions: resolvePermissions(row.role, row.permissions),
        has_custom_permissions: Boolean(row.permissions),
      },
    });
  }
);

apiRouter.patch(
  '/users/:id',
  requireAuth,
  requireRole(['admin']),
  (req: AuthRequest, res) => {
    const targetId = Number(req.params.id);
    const existing = db
      .prepare(
        'SELECT id, email, role, full_name_ar, full_name_en, phone, permissions, is_active FROM users WHERE id = ?'
      )
      .get(targetId) as
      | {
          id: number;
          email: string;
          role: UserRole;
          full_name_ar: string;
          full_name_en: string;
          phone: string;
          permissions: string | null;
          is_active: number;
        }
      | undefined;

    if (!existing) {
      return res.status(404).json({ error: 'User not found' });
    }

    const b = req.body ?? {};
    const nextRole = (b.role ? String(b.role) : existing.role) as UserRole;
    if (!['admin', 'doctor', 'nurse', 'receptionist', 'patient'].includes(nextRole)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    const nextNameAr = String(b.full_name_ar ?? existing.full_name_ar).trim() || existing.full_name_ar;
    const nextNameEn = String(b.full_name_en ?? existing.full_name_en).trim() || nextNameAr;
    const nextPhone = String(b.phone ?? existing.phone);
    const nextActive =
      b.is_active !== undefined ? (b.is_active ? 1 : 0) : existing.is_active;

    // Prevent disabling the primary admin account accidentally
    if (existing.id === req.user!.id && nextActive === 0) {
      return res.status(400).json({ error: 'Cannot deactivate your own active session account' });
    }

    let nextPermissions = existing.permissions;
    if (b.permissions !== undefined) {
      nextPermissions = sanitizePermissionsInput(nextRole, b.permissions);
    } else if (nextRole !== existing.role && !existing.permissions) {
      nextPermissions = null;
    }

    if (b.password && String(b.password).length > 0) {
      const pw = String(b.password);
      if (pw.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
      }
      db.prepare(
        `UPDATE users SET role = ?, full_name_ar = ?, full_name_en = ?, phone = ?, permissions = ?, is_active = ?, password_hash = ? WHERE id = ?`
      ).run(
        nextRole,
        nextNameAr,
        nextNameEn,
        nextPhone,
        nextPermissions,
        nextActive,
        hashPassword(pw),
        targetId
      );
    } else {
      db.prepare(
        `UPDATE users SET role = ?, full_name_ar = ?, full_name_en = ?, phone = ?, permissions = ?, is_active = ? WHERE id = ?`
      ).run(
        nextRole,
        nextNameAr,
        nextNameEn,
        nextPhone,
        nextPermissions,
        nextActive,
        targetId
      );
    }

    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'USER_UPDATED',
      entityType: 'users',
      entityId: targetId,
      details: `Updated user ${existing.email} (role=${nextRole}, active=${nextActive}, customPerms=${Boolean(nextPermissions)})`,
      ipAddress: getClientIp(req),
    });

    const updated = db
      .prepare(
        'SELECT id, email, role, full_name_ar, full_name_en, phone, permissions, is_active, created_at FROM users WHERE id = ?'
      )
      .get(targetId) as {
      id: number;
      email: string;
      role: UserRole;
      full_name_ar: string;
      full_name_en: string;
      phone: string;
      permissions: string | null;
      is_active: number;
      created_at: string;
    };

    return res.json({
      user: {
        id: updated.id,
        email: updated.email,
        role: updated.role,
        full_name_ar: updated.full_name_ar,
        full_name_en: updated.full_name_en,
        phone: updated.phone,
        is_active: updated.is_active,
        created_at: updated.created_at,
        permissions: resolvePermissions(updated.role, updated.permissions),
        has_custom_permissions: Boolean(updated.permissions),
      },
    });
  }
);

apiRouter.put(
  '/settings',
  requireAuth,
  requireRole(['admin']),
  (req: AuthRequest, res) => {
    const entries = req.body?.settings;
    if (!entries || typeof entries !== 'object') {
      return res.status(400).json({ error: 'Settings object required' });
    }

    const stmt = db.prepare(
      `INSERT INTO clinic_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    );

    const tx = db.transaction(() => {
      for (const [k, v] of Object.entries(entries)) {
        if (typeof k === 'string' && typeof v === 'string') {
          stmt.run(k, v);
        }
      }
    });
    tx();

    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'SETTINGS_UPDATED',
      entityType: 'clinic_settings',
      entityId: 'global',
      details: 'Updated clinic configuration',
      ipAddress: getClientIp(req),
    });

    return res.json({ ok: true });
  }
);
