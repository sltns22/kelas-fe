import { Compass } from 'lucide-react';
import { createBrowserRouter, Link } from 'react-router';
import { AppShell } from './components/AppShell';
import { Loading } from './components/feedback';
import { ChangePasswordPage } from './features/auth/ChangePasswordPage';
import { LoginPage } from './features/auth/LoginPage';
import { RequireAuth } from './features/auth/RequireAuth';
import { RequireRole } from './features/auth/RequireRole';
import { canManageSite, canTeach, isAdmin, isStaff } from './features/auth/roles';

function NotFound() {
  return (
    <main className="bg-base-200 flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="bg-primary/10 text-primary flex size-14 items-center justify-center rounded-full">
        <Compass size={28} aria-hidden="true" />
      </span>
      <div>
        <p className="text-base-content/60 text-sm font-semibold tracking-wider uppercase">Galat 404</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Halaman tidak ditemukan</h1>
        <p className="text-base-content/70 mt-2 max-w-sm">Alamat ini tidak ada atau sudah dipindahkan.</p>
      </div>
      <Link className="btn btn-primary" to="/">
        Ke beranda
      </Link>
    </main>
  );
}

const notStaff = (roles: Parameters<typeof isStaff>[0]) => !isStaff(roles);

/**
 * Halaman dimuat saat dibuka agar unduhan awal kecil di HP dan jaringan lambat.
 * Pembatasan per peran di sini hanya kenyamanan tampilan; server tetap memeriksa izin.
 */
export const router = createBrowserRouter([
  { path: '/masuk', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      { path: 'ganti-sandi', element: <ChangePasswordPage /> },
      {
        element: <AppShell />,
        hydrateFallbackElement: <Loading />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./features/dashboard/DashboardPage')).DashboardPage }) },
          { path: 'izin', lazy: async () => ({ Component: (await import('./features/leave/LeavePage')).LeavePage }) },
          { path: 'jadwal', lazy: async () => ({ Component: (await import('./features/schedule/SchedulePage')).SchedulePage }) },
          { path: 'pengumuman', lazy: async () => ({ Component: (await import('./features/announcement/AnnouncementsPage')).AnnouncementsPage }) },
          { path: 'rapor/:studentId', lazy: async () => ({ Component: (await import('./features/grading/ReportPage')).ReportPage }) },
          {
            element: <RequireRole allow={isStaff} />,
            children: [
              { path: 'absensi', lazy: async () => ({ Component: (await import('./features/attendance/AttendancePage')).AttendancePage }) },
              { path: 'tugas', lazy: async () => ({ Component: (await import('./features/learning/AssignmentsPage')).AssignmentsPage }) },
              { path: 'tugas/:id', lazy: async () => ({ Component: (await import('./features/learning/AssignmentDetailPage')).AssignmentDetailPage }) },
              { path: 'rapor', lazy: async () => ({ Component: (await import('./features/grading/ReportsPage')).ReportsPage }) },
            ],
          },
          {
            element: <RequireRole allow={canTeach} />,
            children: [{ path: 'nilai', lazy: async () => ({ Component: (await import('./features/grading/GradesPage')).GradesPage }) }],
          },
          {
            element: <RequireRole allow={notStaff} />,
            children: [
              { path: 'anak', lazy: async () => ({ Component: (await import('./features/parent/ChildrenPage')).ChildrenPage }) },
              { path: 'anak/:id', lazy: async () => ({ Component: (await import('./features/parent/ChildPage')).ChildPage }) },
            ],
          },
          {
            element: <RequireRole allow={isAdmin} />,
            children: [{ path: 'kelola', lazy: async () => ({ Component: (await import('./features/admin/AdminPage')).AdminPage }) }],
          },
          {
            element: <RequireRole allow={canManageSite} />,
            children: [
              {
                path: 'situs',
                lazy: async () => ({ Component: (await import('./features/site/SiteLayout')).SiteLayout }),
                children: [
                  { index: true, lazy: async () => ({ Component: (await import('./features/site/OverviewPage')).OverviewPage }) },
                  { path: 'beranda', lazy: async () => ({ Component: (await import('./features/site/SettingsPage')).SettingsPage }) },
                  { path: 'halaman', lazy: async () => ({ Component: (await import('./features/site/PagesPage')).PagesPage }) },
                  { path: 'berita', lazy: async () => ({ Component: (await import('./features/site/PostsPage')).PostsPage }) },
                  { path: 'berita/:id', lazy: async () => ({ Component: (await import('./features/site/PostEditPage')).PostEditPage }) },
                  { path: 'kegiatan', lazy: async () => ({ Component: (await import('./features/site/AlbumsPage')).AlbumsPage }) },
                  { path: 'kegiatan/:id', lazy: async () => ({ Component: (await import('./features/site/AlbumEditPage')).AlbumEditPage }) },
                  { path: 'guru', lazy: async () => ({ Component: (await import('./features/site/StaffPage')).StaffPage }) },
                  { path: 'prestasi', lazy: async () => ({ Component: (await import('./features/site/AchievementsPage')).AchievementsPage }) },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFound /> },
]);
