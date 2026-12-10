import { Navigate, Outlet, useLocation } from 'react-router';
import { ApiError } from '../../api/http';
import { ErrorAlert, Loading } from '../../components/feedback';
import { useMeQuery } from './useAuth';

export function RequireAuth() {
  const { data, error, isPending } = useMeQuery();
  const location = useLocation();

  if (isPending) return <Loading />;
  if (error instanceof ApiError && error.status === 401) return <Navigate to="/masuk" replace />;
  if (error || !data) return <ErrorAlert error={error} />;
  if (data.mustChangePassword && location.pathname !== '/ganti-sandi') {
    return <Navigate to="/ganti-sandi" replace />;
  }
  return <Outlet />;
}
