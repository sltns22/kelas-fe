export type Role =
  | 'school_admin'
  | 'principal'
  | 'teacher'
  | 'homeroom_teacher'
  | 'student'
  | 'guardian';

type Roles = readonly Role[];

const has = (roles: Roles, allowed: readonly Role[]) => roles.some((r) => allowed.includes(r));

/** Petunjuk tampilan saja. Server tetap memeriksa izin pada setiap permintaan. */
export const isStaff = (roles: Roles) =>
  has(roles, ['school_admin', 'principal', 'teacher', 'homeroom_teacher']);
export const isAdmin = (roles: Roles) => has(roles, ['school_admin']);
export const canTeach = (roles: Roles) => has(roles, ['school_admin', 'teacher', 'homeroom_teacher']);
export const canPublishReports = (roles: Roles) =>
  has(roles, ['school_admin', 'principal', 'homeroom_teacher']);
export const canWriteReportNote = (roles: Roles) => has(roles, ['school_admin', 'homeroom_teacher']);
export const canAnnounce = (roles: Roles) => has(roles, ['school_admin', 'principal']);
/** Izin site:manage di server: mengubah isi website sekolah. */
export const canManageSite = (roles: Roles) => has(roles, ['school_admin', 'principal']);

export const ROLE_LABEL: Record<Role, string> = {
  school_admin: 'Admin sekolah',
  principal: 'Kepala sekolah',
  teacher: 'Guru',
  homeroom_teacher: 'Wali kelas',
  student: 'Siswa',
  guardian: 'Orang tua/wali',
};
