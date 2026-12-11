import { useEffect, useRef } from 'react';
import { useBlocker } from 'react-router';
import { ConfirmDialog } from './Modal';

/**
 * Mencegah perubahan hilang tanpa sengaja: menahan perpindahan halaman di dalam aplikasi
 * (dengan dialog) dan menutup tab atau memuat ulang (dengan peringatan bawaan peramban).
 * `allowNext()` melewatkan satu perpindahan, misalnya setelah simpan lalu pindah ke halaman baru.
 */
export function useUnsavedGuard(dirty: boolean) {
  const skip = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (skip.current) {
      skip.current = false;
      return false;
    }
    // Keluar dan sesi habis selalu boleh lewat: data sesi sudah dihapus, halaman ini tidak bisa tampil lagi.
    if (nextLocation.pathname === '/masuk' || nextLocation.pathname === '/ganti-sandi') return false;
    return dirty && (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search);
  });

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const dialog = (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      title="Tinggalkan tanpa menyimpan?"
      message="Ada perubahan yang belum disimpan. Bila Anda pindah sekarang, perubahan itu hilang."
      confirmLabel="Tinggalkan"
      cancelLabel="Tetap di sini"
      danger
      onConfirm={() => blocker.proceed?.()}
      onCancel={() => blocker.reset?.()}
    />
  );

  return {
    dialog,
    allowNext: () => {
      skip.current = true;
    },
  };
}
