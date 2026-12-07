import { environment } from '../../../environments/environment';

const base = environment.apiBaseUrl.replace(/\/$/, '');

export const apiUrl = (path: string): string => `${base}${path.startsWith('/') ? path : `/${path}`}`;

/** True only for requests to our own API: the token is never sent anywhere else. */
export function isApiRequest(url: string): boolean {
  return url === base || url.startsWith(`${base}/`);
}
