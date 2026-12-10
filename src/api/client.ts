import createClient from 'openapi-fetch';
import type { paths } from './schema';

/** Satu-satunya pintu ke API. Tipe berasal dari openapi.json backend (npm run api:types). */
export const api = createClient<paths>({ baseUrl: '/', credentials: 'same-origin' });
