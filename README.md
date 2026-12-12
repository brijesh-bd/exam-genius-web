# ExamGenius AI — Web

Angular 22 web client for the ExamGenius AI backend (`../examgenius_backend`).
Requires Node 24 LTS (`.nvmrc`; `nvm use 24`).

## Run

```bash
npm install
# backend on http://localhost:3000 (its own README), then:
npm start            # http://localhost:4200, /api proxied to :3000 (proxy.conf.json)
npm test             # unsafe-HTML check + unit tests (Vitest)
npm run build        # unsafe-HTML check + production build -> dist/exam-genius-web/browser
```

## Structure

- `src/app/core/auth`: token storage, `AuthService` (signals), HTTP interceptor, guards
- `src/app/core/api`: API models, URL helper, error messages
- `src/app/core/security/plain-text.ts` and `shared/ai-text.ts`: the only way to show AI content
- `src/app/features/*`: lazy-loaded pages

## Auth

- **Remember me** stores the JWT in `localStorage`; otherwise it goes in `sessionStorage`
  and ends with the tab. Only one copy exists at a time.
- The token is attached **only** to requests under `environment.apiBaseUrl`.
- Logout, or any 401 from the API (except bad credentials on login/register), clears
  the token from both stores and returns the user to `/login?returnUrl=…`. `returnUrl`
  accepts same-app paths only.
- On startup `/auth/me` validates a stored token. A 401 or 403 clears it. A network
  error keeps it.

## Security rules

- AI content is untrusted. It is rendered only as text, through `<app-ai-text>`
  or interpolation. Never use `[innerHTML]` and never bypass the sanitizer.
  `scripts/check-unsafe-html.mjs` fails `npm test` and `npm run build` if any
  HTML sink or `bypassSecurityTrust*` appears under `src/`.
- **CSP**: `src/index.html` carries a strict policy as a meta tag: `script-src 'self'`,
  no eval, `object-src 'none'`, and Trusted Types (`require-trusted-types-for 'script'`).
  Critical-CSS inlining is turned off because it adds an inline `onload` handler that
  this policy would block. `style-src` allows `'unsafe-inline'` because Angular injects
  component styles at runtime.
  The extra Trusted Types policies are for note diagrams only
  (`src/app/shared/ui/mermaid-diagram.ts`): `dompurify` is Mermaid's own sanitiser,
  `eg-diagram` parses the finished SVG before it is scrubbed, and `default` accepts only
  strings without `<` (Mermaid's style text), so no markup can pass through it. If the
  server sends a policy without these names, diagrams stay hidden.
- **Production hosting** must also send the policy as a response header, plus the
  directives a meta tag cannot carry:

  ```
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types angular angular#bundler default dompurify eg-diagram
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  ```

## API origin

The default setup is same-origin: the reverse proxy serves `/api` from the backend, so
the backend's `TRUST_PROXY_HOPS` must match the proxy setup. If the API moves to its
own origin:

1. Set `apiBaseUrl` in `src/environments/environment.ts` to the full API URL.
2. Add that origin to `connect-src`, both in the meta tag and in the header.
3. Add this site's origin to the backend's `CORS_ORIGINS`.
