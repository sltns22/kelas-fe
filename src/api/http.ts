export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ApiResult<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

interface ErrorBody {
  error?: { code?: string; message?: string };
}

/** Mengubah hasil openapi-fetch menjadi data, atau melempar ApiError berisi pesan dari server. */
export async function unwrap<T>(request: Promise<ApiResult<T>>): Promise<T> {
  const { data, error, response } = await request;
  if (!response.ok || data === undefined) {
    const body = error as ErrorBody | undefined;
    throw new ApiError(
      response.status,
      body?.error?.code ?? 'UNKNOWN',
      body?.error?.message ?? 'Terjadi kesalahan. Coba lagi.',
    );
  }
  return data;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Terjadi kesalahan. Coba lagi.';
}
