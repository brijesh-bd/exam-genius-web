/**
 * Production build. The API is served from the same origin as the web app
 * (reverse proxy: /api -> backend), which keeps the CSP at connect-src 'self'.
 * If the API moves to its own origin: set the full URL here, add that origin to
 * connect-src in src/index.html, and add this site's origin to the backend's
 * CORS_ORIGINS.
 */
export const environment = {
  production: true,
  apiBaseUrl: '/api/v1',
};
