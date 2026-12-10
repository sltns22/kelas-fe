import { useMutation, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Plus, Search, ShieldCheck, UserCog, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, TableSkeleton, useToast } from '../../components/feedback';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { DataTable, EmptyState, Field, PersonCell, SectionCard, StatusBadge } from '../../components/ui';
import { generatePassword } from '../../lib/password';
import { useMe } from '../auth/useAuth';
import { ROLE_LABEL, type Role } from '../auth/roles';
import { useAdminUsers } from './ClassesTab';

const ALL_ROLES = Object.keys(ROLE_LABEL) as Role[];
const MIN_PASSWORD = 10;

type User = { id: string; loginId: string; fullName: string; isActive: boolean; mustChangePassword: boolean; roles: Role[] };

function PasswordField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Field label="Kata sandi sementara" hint={`Minimal ${MIN_PASSWORD} karakter. Pengguna wajib menggantinya saat masuk.`}>
      <div className="join w-full">
        <input className="input join-item w-full font-mono" aria-label="Kata sandi sementara" minLength={MIN_PASSWORD} value={value} onChange={(e) => onChange(e.target.value)} required />
        <button type="button" className="btn join-item" onClick={() => onChange(generatePassword())}>
          Buat acak
        </button>
      </div>
    </Field>
  );
}

function Credentials({ loginId, password }: { loginId?: string; password: string }) {
  return (
    <div className="bg-base-200 border-base-300 rounded-field flex flex-col gap-1 border border-dashed p-4 font-mono text-lg">
      {loginId && <p>ID: {loginId}</p>}
      <p>Kata sandi: {password}</p>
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
        <div className="flex flex-col gap-4">
          <p>Berikan data ini kepada pengguna. Kata sandi tidak akan ditampilkan lagi.</p>
          <Credentials loginId={created.loginId} password={created.password} />
          <p className="text-base-content/70 text-sm">Pengguna wajib menggantinya saat masuk pertama kali.</p>
          <div className="modal-action mt-0">
            <button className="btn btn-primary" onClick={close}>
              Selesai
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="ID pengguna" hint="Huruf kecil, tanpa spasi. Dipakai untuk masuk.">
            <input className="input w-full" placeholder="Contoh: guru3" aria-label="ID pengguna" maxLength={50} value={loginId} onChange={(e) => setLoginId(e.target.value.toLowerCase())} required />
          </Field>
          <Field label="Nama lengkap">
            <input className="input w-full" aria-label="Nama lengkap" maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </Field>
          <Field label="Peran">
            <select className="select w-full" aria-label="Peran" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </Field>
          <PasswordField value={password} onChange={setPassword} />
          {create.error && <ErrorAlert error={create.error} />}
          <div className="modal-action mt-2">
            <button type="button" className="btn btn-ghost" onClick={close}>
              Batal
            </button>
            <button className="btn btn-primary" disabled={create.isPending}>
              {create.isPending && <span className="loading loading-spinner loading-sm" />}
              Buat akun
            </button>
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
        <div className="flex flex-col gap-4">
          <p>Berikan kata sandi sementara ini. Semua sesi pengguna sudah dikeluarkan.</p>
          <Credentials password={shown} />
          <div className="modal-action mt-0">
            <button className="btn btn-primary" onClick={onClose}>
              Selesai
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <PasswordField value={password} onChange={setPassword} />
          {reset.error && <ErrorAlert error={reset.error} />}
          <div className="modal-action mt-2">
            <button className="btn btn-ghost" onClick={onClose}>
              Batal
            </button>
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
    <Modal
      open={user !== null}
      title={`Peran: ${user?.fullName ?? ''}`}
      description="Peran menentukan menu dan data yang boleh dibuka."
      onClose={onClose}
      actions={
        <button className="btn" onClick={onClose}>
          Tutup
        </button>
      }
    >
      <ul className="divide-base-200 border-base-300 rounded-field divide-y border">
        {ALL_ROLES.map((role) => {
          const has = current.includes(role);
          return (
            <li key={role} className="flex items-center justify-between gap-2 px-4 py-2.5">
              <span className="flex items-center gap-2">
                {has && <ShieldCheck size={18} className="text-success" aria-hidden="true" />}
                <span className={has ? 'font-medium' : 'text-base-content/80'}>{ROLE_LABEL[role]}</span>
              </span>
              {has ? (
                <button className="btn btn-sm btn-ghost text-error" disabled={remove.isPending} onClick={() => remove.mutate(role)}>
                  Cabut
                </button>
              ) : (
                <button className="btn btn-sm" disabled={add.isPending} onClick={() => add.mutate(role)}>
                  Tambah
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {(add.error || remove.error) && (
        <div className="mt-3">
          <ErrorAlert error={add.error ?? remove.error} />
        </div>
      )}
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
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="input w-full sm:w-80">
          <Search size={18} className="text-base-content/50" aria-hidden="true" />
          <input type="search" className="grow" placeholder="Cari nama atau ID" aria-label="Cari pengguna" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>
          <Plus size={18} aria-hidden="true" /> Buat akun
        </button>
      </div>
      {users.isPending && <TableSkeleton rows={6} cols={4} />}
      {users.error && <ErrorAlert error={users.error} />}
      {users.data && (
        <SectionCard title="Pengguna" description={`${filtered.length} dari ${users.data.length} akun`} icon={Users} padded={false}>
          {filtered.length === 0 ? (
            <EmptyState icon={Search} title="Tidak ada yang cocok" description="Coba kata kunci lain." />
          ) : (
            <DataTable label="Daftar pengguna">
              <thead>
                <tr>
                  <th>Pengguna</th>
                  <th>Peran</th>
                  <th>Status</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id} className={u.isActive ? '' : 'opacity-70'}>
                    <td className="min-w-56">
                      <PersonCell name={u.fullName} detail={u.loginId} />
                    </td>
                    <td className="min-w-40">
                      <div className="flex flex-wrap gap-1">
                        {u.roles.length === 0 ? (
                          <span className="text-base-content/60 text-sm">Tanpa peran</span>
                        ) : (
                          u.roles.map((r) => (
                            <span key={r} className="badge badge-ghost font-medium whitespace-nowrap">
                              {ROLE_LABEL[r]}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        {u.isActive ? <StatusBadge tone="success">Aktif</StatusBadge> : <StatusBadge tone="error">Nonaktif</StatusBadge>}
                        {u.mustChangePassword && <StatusBadge tone="warning">Belum ganti sandi</StatusBadge>}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <button className="btn btn-sm btn-ghost" onClick={() => setRoleUser(u)}>
                          <UserCog size={16} aria-hidden="true" /> Peran
                        </button>
                        <button className="btn btn-sm btn-ghost" onClick={() => setResetting(u)}>
                          <KeyRound size={16} aria-hidden="true" /> Atur ulang sandi
                        </button>
                        {u.id !== me.userId && (
                          <button className={`btn btn-sm btn-ghost ${u.isActive ? 'text-error' : 'text-success'}`} onClick={() => (u.isActive ? setToggling(u) : toggle.mutate(u))}>
                            {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </SectionCard>
      )}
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
