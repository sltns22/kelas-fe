import { createBrowserRouter, Link } from 'react-router';
import { AppShell } from './components/AppShell';
import { Loading } from './components/feedback';
import { LoginPage } from './features/auth/LoginPage';
import { RequireAuth } from './features/auth/RequireAuth';

function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-4">
      <h1 className="text-2xl font-semibold">Halaman tidak ditemukan</h1>
      <Link className="btn btn-primary" to="/">
        Ke beranda
      </Link>
    </main>
  );
}

/** Halaman dimuat saat dibuka agar unduhan awal kecil di HP dan jaringan lambat. */
export const router = createBrowserRouter([
  { path: '/masuk', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        hydrateFallbackElement: <Loading />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./features/dashboard/DashboardPage')).DashboardPage }) },
          { path: 'absensi', lazy: async () => ({ Component: (await import('./features/attendance/AttendancePage')).AttendancePage }) },
          { path: 'nilai', lazy: async () => ({ Component: (await import('./features/grading/GradesPage')).GradesPage }) },
          { path: 'rapor', lazy: async () => ({ Component: (await import('./features/grading/ReportsPage')).ReportsPage }) },
          { path: 'rapor/:studentId', lazy: async () => ({ Component: (await import('./features/grading/ReportPage')).ReportPage }) },
          { path: 'anak', lazy: async () => ({ Component: (await import('./features/parent/ChildrenPage')).ChildrenPage }) },
          { path: 'anak/:id', lazy: async () => ({ Component: (await import('./features/parent/ChildPage')).ChildPage }) },
          { path: 'pengumuman', lazy: async () => ({ Component: (await import('./features/announcement/AnnouncementsPage')).AnnouncementsPage }) },
          { path: 'kelola', lazy: async () => ({ Component: (await import('./features/admin/AdminPage')).AdminPage }) },
        ],
      },
    ],
  },
  { path: '*', element: <NotFound /> },
]);
