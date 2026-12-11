import { useMutation } from '@tanstack/react-query';
import { DoorOpen, House, Phone, Share2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, useToast } from '../../components/feedback';
import { useUnsavedGuard } from '../../components/UnsavedGuard';
import { Field, SaveBar, SectionCard } from '../../components/ui';
import { ImageField } from './ImageField';
import { siteKeys, useRefreshSite, useSiteSettings, type MediaRef, type SiteSettings } from './queries';
import { counter, emailError, parseYear, phoneError, urlError, yearError } from './validate';

type Form = Omit<SiteSettings, 'heroMediaId'>;

/** heroMediaId tidak disimpan di formulir: gambar dipegang lewat heroMedia (beserta teks alternatifnya). */
function toForm(settings: SiteSettings): Form {
  const { heroMediaId, ...rest } = settings;
  void heroMediaId;
  return rest;
}

export function SettingsPage() {
  const settings = useSiteSettings();
  if (settings.error) return <ErrorAlert error={settings.error} />;
  if (!settings.data) {
    return (
      <div className="flex flex-col gap-6" role="status" aria-label="Memuat">
        <div className="skeleton rounded-box h-96" />
        <div className="skeleton rounded-box h-72" />
      </div>
    );
  }
  return <SettingsForm initial={toForm(settings.data)} />;
}

function SettingsForm({ initial }: { initial: Form }) {
  const refresh = useRefreshSite();
  const { show, toast } = useToast();
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));
  const text = (key: Exclude<keyof Form, 'ppdbOpen' | 'heroMedia' | 'foundedYear'>) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => set(key, e.target.value),
  });

  const changes = (Object.keys(form) as (keyof Form)[]).filter((k) => JSON.stringify(form[k]) !== JSON.stringify(saved[k])).length;
  const errors = {
    email: emailError(form.email),
    phone: phoneError(form.phone),
    whatsapp: phoneError(form.whatsapp),
    mapsUrl: urlError(form.mapsUrl),
    facebookUrl: urlError(form.facebookUrl),
    instagramUrl: urlError(form.instagramUrl),
    youtubeUrl: urlError(form.youtubeUrl),
    foundedYear: yearError(form.foundedYear, new Date().getFullYear()),
  };
  const invalid = Object.values(errors).filter(Boolean).length;
  const guard = useUnsavedGuard(changes > 0);

  const save = useMutation({
    mutationFn: () => {
      const { heroMedia, ...rest } = form;
      return unwrap(api.PUT('/api/admin/site/settings', { body: { ...rest, heroMediaId: heroMedia?.id ?? null } }));
    },
    onSuccess: (data) => {
      const next = toForm(data);
      setSaved(next);
      setForm(next);
      setTried(false);
      show('Pengaturan website tersimpan');
      void refresh(siteKeys.settings);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (invalid === 0) save.mutate();
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <SectionCard title="Bagian utama beranda" description="Yang pertama dilihat pengunjung website." icon={House}>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-4">
            <Field label="Judul besar" hint={`Kalimat sambutan singkat. ${counter(form.heroTitle, 120)}`}>
              <input className="input w-full" maxLength={120} placeholder="Contoh: Belajar gembira, tumbuh berkarakter" {...text('heroTitle')} />
            </Field>
            <Field label="Subjudul" hint={`Satu atau dua kalimat penjelas. ${counter(form.heroSubtitle, 300)}`}>
              <textarea className="textarea w-full" rows={3} maxLength={300} {...text('heroSubtitle')} />
            </Field>
            <Field label="Tagline" hint={`Muncul di bawah nama sekolah dan saat tautan website dibagikan. ${counter(form.tagline, 160)}`}>
              <input className="input w-full" maxLength={160} placeholder="Contoh: Sekolah ramah anak di kaki bukit" {...text('tagline')} />
            </Field>
            <Field
              label="Tahun berdiri sekolah"
              error={errors.foundedYear}
              hint="Opsional. Bila diisi, beranda menampilkan berapa tahun sekolah sudah melayani."
            >
              <input
                className={`input w-full sm:w-40 ${errors.foundedYear ? 'input-error' : ''}`}
                inputMode="numeric"
                maxLength={4}
                placeholder="Contoh: 1982"
                aria-invalid={Boolean(errors.foundedYear)}
                value={form.foundedYear ?? ''}
                onChange={(e) => set('foundedYear', parseYear(e.target.value))}
              />
            </Field>
          </div>
          <ImageField label="Gambar utama" value={form.heroMedia} onChange={(m: MediaRef | null) => set('heroMedia', m)} hint="Foto mendatar, misalnya gedung sekolah atau kegiatan bersama." />
        </div>
      </SectionCard>

      <SectionCard title="Kontak" description="Tampil di bagian bawah setiap halaman dan di halaman kontak." icon={Phone}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Alamat" className="sm:col-span-2" hint="Tulis lengkap sampai kecamatan dan kabupaten.">
            <textarea className="textarea w-full" rows={2} maxLength={300} {...text('address')} />
          </Field>
          <Field label="Telepon" error={errors.phone}>
            <input className={`input w-full ${errors.phone ? 'input-error' : ''}`} type="tel" inputMode="tel" maxLength={30} placeholder="0274 123456" aria-invalid={Boolean(errors.phone)} {...text('phone')} />
          </Field>
          <Field label="WhatsApp" error={errors.whatsapp} hint="Dipakai untuk tombol chat. Contoh: 0812 3456 7890.">
            <input className={`input w-full ${errors.whatsapp ? 'input-error' : ''}`} type="tel" inputMode="tel" maxLength={30} placeholder="0812 3456 7890" aria-invalid={Boolean(errors.whatsapp)} {...text('whatsapp')} />
          </Field>
          <Field label="Email" error={errors.email}>
            <input className={`input w-full ${errors.email ? 'input-error' : ''}`} type="email" inputMode="email" maxLength={120} placeholder="sdn.demo@gmail.com" aria-invalid={Boolean(errors.email)} {...text('email')} />
          </Field>
          <Field label="Tautan peta" error={errors.mapsUrl} hint="Buka Google Maps, cari sekolah, tekan Bagikan, lalu salin tautannya.">
            <input className={`input w-full ${errors.mapsUrl ? 'input-error' : ''}`} type="url" inputMode="url" maxLength={300} placeholder="https://maps.app.goo.gl/..." aria-invalid={Boolean(errors.mapsUrl)} {...text('mapsUrl')} />
          </Field>
        </div>
      </SectionCard>

      <SectionCard title="Media sosial" description="Kosongkan yang tidak dipakai." icon={Share2}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Facebook" error={errors.facebookUrl}>
            <input className={`input w-full ${errors.facebookUrl ? 'input-error' : ''}`} type="url" inputMode="url" maxLength={300} placeholder="https://facebook.com/..." aria-invalid={Boolean(errors.facebookUrl)} {...text('facebookUrl')} />
          </Field>
          <Field label="Instagram" error={errors.instagramUrl}>
            <input className={`input w-full ${errors.instagramUrl ? 'input-error' : ''}`} type="url" inputMode="url" maxLength={300} placeholder="https://instagram.com/..." aria-invalid={Boolean(errors.instagramUrl)} {...text('instagramUrl')} />
          </Field>
          <Field label="YouTube" error={errors.youtubeUrl}>
            <input className={`input w-full ${errors.youtubeUrl ? 'input-error' : ''}`} type="url" inputMode="url" maxLength={300} placeholder="https://youtube.com/@..." aria-invalid={Boolean(errors.youtubeUrl)} {...text('youtubeUrl')} />
          </Field>
        </div>
      </SectionCard>

      <SectionCard title="Penerimaan murid baru (PPDB)" icon={DoorOpen}>
        <label className="flex cursor-pointer items-start gap-4">
          <input type="checkbox" className="toggle toggle-success mt-0.5" checked={form.ppdbOpen} onChange={(e) => set('ppdbOpen', e.target.checked)} />
          <span>
            <span className="block font-medium">{form.ppdbOpen ? 'Pendaftaran sedang dibuka' : 'Pendaftaran ditutup'}</span>
            <span className="text-base-content/70 block text-sm">Bila dibuka, beranda website menampilkan pengumuman dan tombol menuju info PPDB. Isi info PPDB diatur di menu Halaman.</span>
          </span>
        </label>
      </SectionCard>

      {save.error && <ErrorAlert error={save.error} />}

      <SaveBar
        floating={changes > 0}
        status={
          tried && invalid > 0 ? (
            <span className="text-error font-medium">{invalid} isian belum benar. Perbaiki yang bertanda merah.</span>
          ) : changes > 0 ? (
            <>
              <span className="font-semibold">{changes} perubahan</span> belum disimpan
            </>
          ) : (
            <span className="text-base-content/70">Semua pengaturan sudah tersimpan.</span>
          )
        }
      >
        {changes > 0 && (
          <button type="button" className="btn btn-ghost hidden sm:inline-flex" disabled={save.isPending} onClick={() => setForm(saved)}>
            Batalkan
          </button>
        )}
        <button className="btn btn-primary" disabled={changes === 0 || save.isPending}>
          {save.isPending && <span className="loading loading-spinner loading-sm" />}
          Simpan
        </button>
      </SaveBar>
      {guard.dialog}
      {toast}
    </form>
  );
}
