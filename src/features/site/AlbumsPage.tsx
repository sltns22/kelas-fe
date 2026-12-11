import { CalendarDays, Images, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { CardGridSkeleton, ErrorAlert, useFlashToast, useToast } from '../../components/feedback';
import { EmptyState } from '../../components/ui';
import { formatDate } from '../../lib/format';
import { mediaUrl, useSiteAlbums } from './queries';

export function AlbumsPage() {
  const albums = useSiteAlbums();
  const { show, toast } = useToast();
  useFlashToast(show);

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-base-content/70 max-w-xl">Kenangan kegiatan sekolah dalam album foto. Album draf belum terlihat di website.</p>
        <Link to="/situs/kegiatan/baru" className="btn btn-primary shrink-0">
          <Plus size={18} aria-hidden="true" /> Buat album
        </Link>
      </div>
      {albums.isPending && <CardGridSkeleton count={6} />}
      {albums.error && <ErrorAlert error={albums.error} />}
      {albums.data &&
        (albums.data.length === 0 ? (
          <div className="card bg-base-100 border-base-300 border shadow-sm">
            <EmptyState
              icon={Images}
              title="Belum ada album kegiatan"
              description="Buat album untuk upacara, lomba, atau kegiatan kelas, lalu unggah fotonya."
              action={
                <Link to="/situs/kegiatan/baru" className="btn btn-primary">
                  <Plus size={18} aria-hidden="true" /> Buat album pertama
                </Link>
              }
            />
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {albums.data.map((a) => (
              <li key={a.id}>
                <Link to={`/situs/kegiatan/${a.id}`} className="card bg-base-100 border-base-300 hover:border-primary/40 group h-full overflow-hidden border shadow-sm transition-[border-color,box-shadow] duration-150 hover:shadow-md">
                  <figure className="bg-base-200 relative aspect-video">
                    {a.cover ? (
                      <img src={mediaUrl(a.cover.id)} alt="" loading="lazy" className="size-full object-cover" />
                    ) : (
                      <Images size={32} className="text-base-content/30" aria-hidden="true" />
                    )}
                    <span className="badge bg-base-100/95 absolute top-3 left-3 gap-1.5 border-0 font-medium shadow-sm">
                      <span className={`status ${a.status === 'published' ? 'status-success' : 'status-neutral'}`} aria-hidden="true" />
                      {a.status === 'published' ? 'Terbit' : 'Draf'}
                    </span>
                  </figure>
                  <div className="flex flex-col gap-1 p-4">
                    <h2 className="group-hover:text-primary line-clamp-2 font-semibold leading-snug wrap-anywhere">{a.title}</h2>
                    <p className="text-base-content/70 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                      <span className="flex items-center gap-1.5">
                        <CalendarDays size={14} aria-hidden="true" /> {formatDate(a.eventDate)}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Images size={14} aria-hidden="true" /> {a.photoCount} foto
                      </span>
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ))}
      {toast}
    </>
  );
}
