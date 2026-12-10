import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { EmptyState, ErrorAlert, Loading, PageHeader, useToast } from '../../components/feedback';
import { useClasses } from '../academic/queries';
import { canAnnounce } from '../auth/roles';
import { useMe } from '../auth/useAuth';

export const ANNOUNCEMENTS_KEY = ['announcements'] as const;

export function useAnnouncements() {
  return useQuery({
    queryKey: ANNOUNCEMENTS_KEY,
    queryFn: () => unwrap(api.GET('/api/announcements')),
  });
}

/** Tautan WhatsApp biasa. Guru menekan kirim sendiri; tanpa API resmi untuk demo. */
function whatsappLink(title: string, body: string, schoolName: string): string {
  const text = `*${title}*\n${body}\n\n${schoolName}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

export function AnnouncementsPage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const { show, toast } = useToast();
  const list = useAnnouncements();
  const classes = useClasses();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [classId, setClassId] = useState('');
  const writable = canAnnounce(me.roles);

  const create = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/api/announcements', { body: { title, body, classId: classId || null } })),
    onSuccess: () => {
      setTitle('');
      setBody('');
      setClassId('');
      show('Pengumuman dibuat');
      void queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_KEY });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <>
      <PageHeader title="Pengumuman" />

      {writable && (
        <form onSubmit={submit} className="card bg-base-100 mb-4 shadow-sm">
          <div className="card-body gap-2">
            <h2 className="card-title text-lg">Buat pengumuman</h2>
            <input
              className="input w-full"
              placeholder="Judul"
              aria-label="Judul"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <textarea
              className="textarea w-full"
              placeholder="Isi pengumuman"
              aria-label="Isi pengumuman"
              rows={3}
              maxLength={2000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
            />
            <select className="select w-full sm:w-64" aria-label="Tujuan" value={classId} onChange={(e) => setClassId(e.target.value)}>
              <option value="">Seluruh sekolah</option>
              {classes.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {create.error && <ErrorAlert error={create.error} />}
            <div className="card-actions justify-end">
              <button className="btn btn-primary" disabled={create.isPending}>
                Kirim pengumuman
              </button>
            </div>
          </div>
        </form>
      )}

      {list.isPending && <Loading />}
      {list.error && <ErrorAlert error={list.error} />}
      {list.data?.length === 0 && <EmptyState>Belum ada pengumuman.</EmptyState>}
      <div className="flex flex-col gap-3">
        {list.data?.map((a) => (
          <article key={a.id} className="card bg-base-100 shadow-sm">
            <div className="card-body gap-1">
              <h2 className="card-title text-lg">{a.title}</h2>
              <p className="text-base-content/60 text-xs">
                {formatDate(a.createdAt)} · {a.className ?? 'Seluruh sekolah'}
                {a.authorName ? ` · ${a.authorName}` : ''}
              </p>
              <p className="whitespace-pre-line">{a.body}</p>
              {writable && (
                <div className="card-actions justify-end">
                  <a
                    className="btn btn-sm"
                    href={whatsappLink(a.title, a.body, me.schoolName)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle size={16} /> Bagikan lewat WhatsApp
                  </a>
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
      {toast}
    </>
  );
}
