import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Megaphone, MessageCircle, School, SquarePen, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { CardGridSkeleton, ErrorAlert, useToast } from '../../components/feedback';
import { EmptyState, Field, PageHeader, SectionCard, StatusBadge } from '../../components/ui';
import { formatInstantDate } from '../../lib/format';
import { useClasses } from '../academic/queries';
import { canAnnounce } from '../auth/roles';
import { useMe } from '../auth/useAuth';
import { ANNOUNCEMENTS_KEY, useAnnouncements } from './queries';

/** Tautan WhatsApp biasa. Guru menekan kirim sendiri; tanpa API resmi untuk demo. */
function whatsappLink(title: string, body: string, schoolName: string): string {
  const text = `*${title}*\n${body}\n\n${schoolName}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function ComposeForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const classes = useClasses();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [classId, setClassId] = useState('');

  const create = useMutation({
    mutationFn: () => unwrap(api.POST('/api/announcements', { body: { title, body, classId: classId || null } })),
    onSuccess: () => {
      setTitle('');
      setBody('');
      setClassId('');
      onDone();
      void queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_KEY });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <SectionCard as="form" onSubmit={submit} title="Buat pengumuman" description="Tampil untuk guru, siswa, dan orang tua." icon={SquarePen}>
      <div className="flex flex-col gap-4">
        <Field label="Judul">
          <input className="input w-full" aria-label="Judul" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} required />
        </Field>
        <Field label="Isi pengumuman" hint={`${body.length}/2000 karakter`}>
          <textarea className="textarea w-full" aria-label="Isi pengumuman" rows={5} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} required />
        </Field>
        <Field label="Tujuan">
          <select className="select w-full" aria-label="Tujuan" value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">Seluruh sekolah</option>
            {classes.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        {create.error && <ErrorAlert error={create.error} />}
        <button className="btn btn-primary" disabled={create.isPending}>
          {create.isPending && <span className="loading loading-spinner loading-sm" />}
          <Megaphone size={18} aria-hidden="true" /> Kirim pengumuman
        </button>
      </div>
    </SectionCard>
  );
}

export function AnnouncementsPage() {
  const me = useMe();
  const { show, toast } = useToast();
  const list = useAnnouncements();
  const writable = canAnnounce(me.roles);

  const feed = (
    <div className="flex flex-col gap-4">
      {list.isPending && <CardGridSkeleton count={3} className="" />}
      {list.error && <ErrorAlert error={list.error} />}
      {list.data?.length === 0 && (
        <SectionCard>
          <EmptyState icon={Megaphone} title="Belum ada pengumuman" description="Pengumuman dari sekolah akan muncul di sini." />
        </SectionCard>
      )}
      {list.data?.map((a) => (
        <article key={a.id} className="card bg-base-100 border-base-300 border shadow-sm">
          <div className="flex gap-4 p-5 sm:p-6">
            <span className="bg-primary/10 text-primary rounded-box hidden size-11 shrink-0 items-center justify-center sm:flex">
              <Megaphone size={22} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-base-content/70 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <StatusBadge tone={a.className ? 'info' : 'primary'} icon={a.className ? Users : School}>
                  {a.className ?? 'Seluruh sekolah'}
                </StatusBadge>
                <span>{formatInstantDate(a.createdAt)}</span>
                {a.authorName && <span>· {a.authorName}</span>}
              </div>
              <h2 className="mt-2 text-lg leading-snug font-semibold">{a.title}</h2>
              <p className="text-base-content/80 mt-1 whitespace-pre-line">{a.body}</p>
              {writable && (
                <div className="mt-4">
                  <a className="btn btn-sm btn-ghost text-success -ml-3" href={whatsappLink(a.title, a.body, me.schoolName)} target="_blank" rel="noopener noreferrer">
                    <MessageCircle size={18} aria-hidden="true" /> Bagikan lewat WhatsApp
                  </a>
                </div>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader title="Pengumuman" description="Kabar terbaru dari sekolah dan wali kelas." icon={Megaphone} />
      {writable ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="order-2 lg:order-1">{feed}</div>
          <div className="order-1 lg:sticky lg:top-24 lg:order-2">
            <ComposeForm onDone={() => show('Pengumuman dibuat')} />
          </div>
        </div>
      ) : (
        <div className="max-w-3xl">{feed}</div>
      )}
      {toast}
    </>
  );
}
