import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import type { paths } from '../../api/schema';

type Json<P extends keyof paths, M extends 'get' | 'post' | 'put', S extends 200 | 201> = paths[P][M] extends {
  responses: { [K in S]: { content: { 'application/json': infer T } } };
}
  ? T
  : never;
type Body<P extends keyof paths, M extends 'post' | 'put'> = paths[P][M] extends { requestBody?: { content: { 'application/json': infer T } } } ? T : never;

export type SiteSettings = Json<'/api/admin/site/settings', 'get', 200>;
export type SettingsInput = Body<'/api/admin/site/settings', 'put'>;
export type SitePage = Json<'/api/admin/site/pages', 'get', 200>[number];
export type PageSlug = SitePage['slug'];
export type PostSummary = Json<'/api/admin/site/posts', 'get', 200>[number];
export type PostDetail = Json<'/api/admin/site/posts/{id}', 'get', 200>;
export type PostInput = Body<'/api/admin/site/posts', 'post'>;
export type AlbumSummary = Json<'/api/admin/site/albums', 'get', 200>[number];
export type AlbumDetail = Json<'/api/admin/site/albums/{id}', 'get', 200>;
export type AlbumInput = Body<'/api/admin/site/albums', 'post'>;
export type Staff = Json<'/api/admin/site/staff', 'get', 200>[number];
export type StaffInput = Body<'/api/admin/site/staff', 'post'>;
export type Achievement = Json<'/api/admin/site/achievements', 'get', 200>[number];
export type AchievementInput = Body<'/api/admin/site/achievements', 'post'>;
export type MediaItem = Json<'/api/admin/site/media', 'get', 200>[number];
export type MediaRef = { id: string; alt: string; width: number; height: number };

export const SITE_KEY = ['site'] as const;
export const siteKeys = {
  settings: [...SITE_KEY, 'settings'] as const,
  pages: [...SITE_KEY, 'pages'] as const,
  posts: [...SITE_KEY, 'posts'] as const,
  post: (id: string) => [...SITE_KEY, 'posts', id] as const,
  albums: [...SITE_KEY, 'albums'] as const,
  album: (id: string) => [...SITE_KEY, 'albums', id] as const,
  staff: [...SITE_KEY, 'staff'] as const,
  achievements: [...SITE_KEY, 'achievements'] as const,
  media: [...SITE_KEY, 'media'] as const,
};

/** Pratinjau gambar untuk admin, termasuk yang belum terbit. Cookie sesi ikut terkirim. */
export const mediaUrl = (id: string) => `/api/admin/site/media/${id}/file`;

/** Alamat website publik sekolah. */
export const SITE_URL: string = (import.meta.env.VITE_SITE_URL as string | undefined) || 'http://localhost:4321/';

export const useSiteSettings = () => useQuery({ queryKey: siteKeys.settings, queryFn: () => unwrap(api.GET('/api/admin/site/settings')) });
export const useSitePages = () => useQuery({ queryKey: siteKeys.pages, queryFn: () => unwrap(api.GET('/api/admin/site/pages')) });
export const useSitePosts = () => useQuery({ queryKey: siteKeys.posts, queryFn: () => unwrap(api.GET('/api/admin/site/posts')) });
export const useSiteAlbums = () => useQuery({ queryKey: siteKeys.albums, queryFn: () => unwrap(api.GET('/api/admin/site/albums')) });
export const useSiteStaff = () => useQuery({ queryKey: siteKeys.staff, queryFn: () => unwrap(api.GET('/api/admin/site/staff')) });
export const useSiteAchievements = () => useQuery({ queryKey: siteKeys.achievements, queryFn: () => unwrap(api.GET('/api/admin/site/achievements')) });
export const useSiteMedia = (enabled = true) => useQuery({ queryKey: siteKeys.media, queryFn: () => unwrap(api.GET('/api/admin/site/media')), enabled });

export function usePost(id: string | undefined) {
  return useQuery({
    queryKey: siteKeys.post(id ?? 'baru'),
    queryFn: () => unwrap(api.GET('/api/admin/site/posts/{id}', { params: { path: { id: id ?? '' } } })),
    enabled: id !== undefined,
  });
}

export function useAlbum(id: string | undefined) {
  return useQuery({
    queryKey: siteKeys.album(id ?? 'baru'),
    queryFn: () => unwrap(api.GET('/api/admin/site/albums/{id}', { params: { path: { id: id ?? '' } } })),
    enabled: id !== undefined,
  });
}

/** Menyegarkan data situs setelah perubahan. Tanpa argumen: semua data situs. */
export function useRefreshSite() {
  const queryClient = useQueryClient();
  return useCallback((key: readonly unknown[] = SITE_KEY) => queryClient.invalidateQueries({ queryKey: key }), [queryClient]);
}

export type PostState = 'draft' | 'scheduled' | 'published';

/** Draf, terjadwal (terbit dengan tanggal di masa depan), atau terbit. */
export function postState(post: { status: 'draft' | 'published'; publishedAt: string | null }, now = Date.now()): PostState {
  if (post.status === 'draft') return 'draft';
  return post.publishedAt && Date.parse(post.publishedAt) > now ? 'scheduled' : 'published';
}

export const POST_STATE_LABEL: Record<PostState, string> = { draft: 'Draf', scheduled: 'Terjadwal', published: 'Terbit' };
export const POST_STATE_TONE: Record<PostState, 'neutral' | 'info' | 'success'> = { draft: 'neutral', scheduled: 'info', published: 'success' };
export const POST_KIND_LABEL = { berita: 'Berita', pengumuman: 'Pengumuman' } as const;
