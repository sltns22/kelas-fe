import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, ListSkeleton, useToast } from '../../components/feedback';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { generatePassword } from '../../lib/password';
import { useMe } from '../auth/useAuth';
import { ROLE_LABEL, type Role } from '../auth/roles';
import { useAdminUsers } from './ClassesTab';

const ALL_ROLES = Object.keys(ROLE_LABEL) as Role[];
const MIN_PASSWORD = 10;

type User = { id: string; loginId: string; fullName: string; isActive: boolean; mustChangePassword: boolean; roles: Role[] };

function PasswordField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="join w-full">
      <input className="input join-item w-full font-mono" aria-label="Kata sandi sementara" minLength={MIN_PASSWORD} value={value} onChange={(e) => onChange(e.target.value)} required />
      <button type="button" className="btn join-item" onClick={() => onChange(generatePassword())}>
        Buat acak
      </button>
    </div>
  );
}

function CreateDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (message: string) => void }) {
  const queryClient = useQueryClient();
  const [loginId, setLoginId] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<Role>('teacher');
  const [password, setPassword] = useState(() => generatePassword());
  const [created, setCreated] = useState<{ loginId: string; password: string } | null>(null);

  const create = useMutation({
    mutationFn: () => unwrap(api.POST('/api/admin/users', { body: { loginId, fullName, password, role } })),
    onSuccess: () => {
      setCreated({ loginId, password });
      onDone('Akun dibuat');
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  function close() {
    setCreated(null);
    setLoginId('');
    setFullName('');
    setPassword(generatePassword());
    create.reset();
    onClose();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <Modal open={open} title={created ? 'Akun siap dipakai' : 'Buat akun'} onClose={close}>
      {created ? (
        <div className="flex flex-col gap-3">
          <p>Berikan data ini kepada pengguna. Kata sandi tidak akan ditampilkan lagi.</p>
          <div className="bg-base-200 rounded-field p-3 font-mono">
            <p>ID: {created.loginId}</p>
            <p>Kata sandi: {created.password}</p>
          </div>
          <p className="text-base-content/60 text-sm">Pengguna wajib menggantinya saat masuk pertama kali.</p>
          <div className="modal-action">
            <button className="btn btn-primary" onClick={close}>Selesai</button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-2">
          <input className="input w-full" placeholder="ID pengguna, contoh: guru3" aria-label="ID pengguna" maxLength={50} value={loginId} onChange={(e) => setLoginId(e.target.value.toLowerCase())} required />
          <input className="input w-full" placeholder="Nama lengkap" aria-label="Nama lengkap" maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          <select className="select w-full" aria-label="Peran" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ALL_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
          <PasswordField value={password} onChange={setPassword} />
          {create.error && <ErrorAlert error={create.error} />}
          <div className="modal-action">
            <button type="button" className="btn" onClick={close}>Batal</button>
            <button className="btn btn-primary" disabled={create.isPending}>Buat akun</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function ResetDialog({ user, onClose, onDone }: { user: User | null; onClose: () => void; onDone: (message: string) => void }) {
  const [password, setPassword] = useState(() => generatePassword());
  const [shown, setShown] = useState<string | null>(null);

  const reset = useMutation({
    mutationFn: () => unwrap(api.POST('/api/admin/users/{id}/reset-password', { params: { path: { id: user?.id ?? '' } }, body: { password } })),
    onSuccess: () => {
      setShown(password);
      onDone('Kata sandi diatur ulang');
    },
  });

  return (
    <Modal open={user !== null} title={`Atur ulang sandi: ${user?.fullName ?? ''}`} onClose={onClose}>
      {shown ? (
        <div className="flex flex-col gap-3">
          <p>Berikan kata sandi sementara ini. Semua sesi pengguna sudah dikeluarkan.</p>
          <p className="bg-base-200 rounded-field p-3 font-mono">{shown}</p>
          <div className="modal-action">
            <button className="btn btn-primary" onClick={onClose}>Selesai</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <PasswordField value={password} onChange={setPassword} />
          {reset.error && <ErrorAlert error={reset.error} />}
          <div className="modal-action">
            <button className="btn" onClick={onClose}>Batal</button>
            <button className="btn btn-primary" disabled={reset.isPending || password.length < MIN_PASSWORD} onClick={() => reset.mutate()}>
              Atur ulang
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function RolesDialog({ user, onClose }: { user: User | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
  const add = useMutation({
    mutationFn: (role: Role) => unwrap(api.POST('/api/admin/users/{id}/roles', { params: { path: { id: user?.id ?? '' } }, body: { role } })),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (role: Role) => unwrap(api.DELETE('/api/admin/users/{id}/roles/{role}', { params: { path: { id: user?.id ?? '', role } } })),
    onSuccess: refresh,
  });
  const users = useAdminUsers();
  const current = users.data?.find((u) => u.id === user?.id)?.roles ?? user?.roles ?? [];

  return (
    <Modal open={user !== null} title={`Peran: ${user?.fullName ?? ''}`} onClose={onClose} actions={<button className="btn" onClick={onClose}>Tutup</button>}>
      <ul className="flex flex-col gap-2">
        {ALL_ROLES.map((role) => {
          const has = current.includes(role);
          return (
            <li key={role} className="bg-base-200 rounded-field flex items-center justify-between p-2">
              <span>{ROLE_LABEL[role]}</span>
              {has ? (
                <button className="btn btn-sm btn-ghost text-error" disabled={remove.isPending} onClick={() => remove.mutate(role)}>Cabut</button>
              ) : (
                <button className="btn btn-sm" disabled={add.isPending} onClick={() => add.mutate(role)}>Tambah</button>
              )}
            </li>
          );
        })}
      </ul>
      {(add.error || remove.error) && <ErrorAlert error={add.error ?? remove.error} />}
    </Modal>
  );
}

export function UsersTab() {
  const me = useMe();
  const queryClient = useQueryClient();
  const { show, toast } = useToast();
  const users = useAdminUsers();
  const [creating, setCreating] = useState(false);
  const [resetting, setResetting] = useState<User | null>(null);
  const [roleUser, setRoleUser] = useState<User | null>(null);
  const [toggling, setToggling] = useState<User | null>(null);
  const [query, setQuery] = useState('');

  const toggle = useMutation({
    mutationFn: (u: User) => unwrap(api.PATCH('/api/admin/users/{id}', { params: { path: { id: u.id } }, body: { isActive: !u.isActive } })),
    onSuccess: (_data, u) => {
      setToggling(null);
      show(u.isActive ? 'Akun dinonaktifkan' : 'Akun diaktifkan');
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  const filtered = users.data?.filter((u) => `${u.fullName} ${u.loginId}`.toLowerCase().includes(query.trim().toLowerCase())) ?? [];

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <input className="input w-full sm:w-72" type="search" placeholder="Cari nama atau ID" aria-label="Cari pengguna" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="btn btn-primary btn-sm" onClick={() => setCreating(true)}>
          <Plus size={16} /> Buat akun
        </button>
      </div>
      {users.isPending && <ListSkeleton />}
      {users.error && <ErrorAlert error={users.error} />}
      <ul className="flex flex-col gap-2">
        {filtered.map((u) => (
          <li key={u.id} className="bg-base-100 rounded-box flex flex-wrap items-center justify-between gap-2 p-3 shadow-sm">
            <div>
              <p className="font-medium">
                {u.fullName} {!u.isActive && <span className="badge badge-error badge-soft badge-sm">nonaktif</span>}{' '}
                {u.mustChangePassword && <span className="badge badge-warning badge-soft badge-sm">belum ganti sandi</span>}
              </p>
              <p className="text-base-content/60 text-xs">
                {u.loginId} · {u.roles.map((r) => ROLE_LABEL[r]).join(', ') || 'tanpa peran'}
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              <button className="btn btn-sm" onClick={() => setRoleUser(u)}>Peran</button>
              <button className="btn btn-sm" onClick={() => setResetting(u)}>Atur ulang sandi</button>
              {u.id !== me.userId && (
                <button className={`btn btn-sm btn-ghost ${u.isActive ? 'text-error' : ''}`} onClick={() => (u.isActive ? setToggling(u) : toggle.mutate(u))}>
                  {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <CreateDialog open={creating} onClose={() => setCreating(false)} onDone={show} />
      <ResetDialog key={resetting?.id ?? 'r'} user={resetting} onClose={() => setResetting(null)} onDone={show} />
      <RolesDialog user={roleUser} onClose={() => setRoleUser(null)} />
      <ConfirmDialog
        open={toggling !== null}
        title="Nonaktifkan akun?"
        message={`${toggling?.fullName ?? ''} langsung keluar dan tidak bisa masuk lagi sampai diaktifkan kembali.`}
        confirmLabel="Nonaktifkan"
        danger
        busy={toggle.isPending}
        onConfirm={() => toggling && toggle.mutate(toggling)}
        onCancel={() => setToggling(null)}
      />
      {toast}
    </>
  );
}
