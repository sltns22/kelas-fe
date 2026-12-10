import { ServerStatus } from './features/status/ServerStatus';

export function App() {
  return (
    <main className="min-h-dvh bg-base-200 p-4">
      <div className="card bg-base-100 mx-auto max-w-md shadow-sm">
        <div className="card-body">
          <h1 className="card-title text-2xl">KELAS</h1>
          <p>Kelola Layanan dan Akademik Sekolah</p>
          <ServerStatus />
        </div>
      </div>
    </main>
  );
}
