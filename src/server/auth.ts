import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export type UserRole = 'admin' | 'doctor' | 'nurse' | 'receptionist' | 'patient';

export const ALL_SECTIONS = [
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
] as const;

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  admin: [...ALL_SECTIONS],
  doctor: [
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
  ],
  nurse: [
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
  ],
  receptionist: [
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
  ],
  patient: [
    'dashboard',
    'appointments',
    'emr',
    'prescriptions',
    'labs',
    'billing',
    'notifications',
  ],
};

export function resolvePermissions(role: UserRole, rawPermissions?: string | null): string[] {
  if (role === 'patient') {
    return [...DEFAULT_ROLE_PERMISSIONS.patient];
  }
  if (rawPermissions) {
    try {
      const parsed = JSON.parse(rawPermissions);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const set = new Set(
          parsed.filter((item): item is string =>
            typeof item === 'string' && (ALL_SECTIONS as readonly string[]).includes(item)
          )
        );
        set.add('dashboard');
        return Array.from(set);
      }
    } catch {
      // fall back to role defaults
    }
  }
  return [...DEFAULT_ROLE_PERMISSIONS[role]];
}

export interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
  full_name_ar: string;
  full_name_en: string;
  doctorId: number | null;
  patientId: number | null;
  permissions: string[];
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expectedBuffer = Buffer.from(keyHex, 'hex');
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  if (expectedBuffer.length !== derivedBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, derivedBuffer);
}

interface TokenPayload {
  uid: number;
  role: UserRole;
  exp: number;
}

export function createSessionToken(uid: number, role: UserRole): string {
  const payload: TokenPayload = {
    uid,
    role,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payloadB64 || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed || typeof parsed.uid !== 'number' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Insufficient role permissions' });
    }
    return next();
  };
}

export function requirePermissionOrRole(allowedRoles: UserRole[], section: string) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (req.user.role === 'admin') {
      return next();
    }
    if (req.user.role === 'patient') {
      if (!allowedRoles.includes('patient')) {
        return res.status(403).json({ error: 'Forbidden: Patient access restricted' });
      }
      return next();
    }
    // Staff roles: allow if their individualized permissions include the section
    if (req.user.permissions.includes(section)) {
      return next();
    }
    return res.status(403).json({ error: 'Forbidden: Permission not granted for this module' });
  };
}

export function canAccessPatient(user: AuthUser, patientId: number): boolean {
  if (
    user.role === 'admin' ||
    user.role === 'doctor' ||
    user.role === 'nurse' ||
    user.role === 'receptionist'
  ) {
    return true;
  }
  return user.role === 'patient' && user.patientId === patientId;
}
