import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';

export const ME_KEY = ['me'] as const;

export function useMeQuery() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: () => unwrap(api.GET('/api/auth/me')),
    retry: false,
    staleTime: 5 * 60_000,
  });
}

/** Hanya dipakai di dalam rute yang sudah melewati RequireAuth. */
export function useMe() {
  const { data } = useMeQuery();
  if (!data) throw new Error('useMe dipakai di luar RequireAuth');
  return data;
}
