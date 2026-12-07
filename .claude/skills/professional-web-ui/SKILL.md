---
name: professional-web-ui
description: Design system and engineering rules for the Exam Genius AI Angular web app. Use for ANY UI work in exam-genius-web, such as creating or changing pages, components, styles, layouts, themes, forms, the question/mock-test screens, responsiveness, performance or accessibility.
---

# Exam Genius AI: Professional Web UI Rules

Exam Genius AI is an exam-prep web app for SSC, Banking and Railway students in Hindi and English.
Most users are on budget Android phones with slow 4G, so design for a 360px screen and a weak network first, then scale up.
The app should feel trustworthy, calm, focused and fast, like a serious study tool, not a flashy landing page.

Follow every rule below. If a rule blocks a requirement, say so; don't silently break it.

---

## 1. Design tokens (single source of truth)

All colors, font sizes, spacing, radius, shadows and z-index live as CSS custom properties in
`src/styles/_tokens.scss` (imported once in `styles.scss`). **Never hardcode a hex color, px font size
or random spacing inside a component.** Use `var(--token)` only.

### Colors (light theme)
| Token | Value | Use |
|---|---|---|
| `--color-primary` | `#4F46E5` (indigo 600) | main buttons, links, active states |
| `--color-primary-hover` | `#4338CA` | hover/pressed |
| `--color-primary-soft` | `#EEF2FF` | selected chips, light highlights |
| `--color-accent` | `#F59E0B` (amber) | streaks, badges, "new", small highlights only |
| `--color-success` | `#16A34A` / soft `#DCFCE7` | correct answer, success |
| `--color-danger` | `#DC2626` / soft `#FEE2E2` | wrong answer, errors |
| `--color-warning` | `#D97706` / soft `#FEF3C7` | timer < 5 min, warnings |
| `--color-info` | `#0284C7` / soft `#E0F2FE` | info notes |
| `--color-bg` | `#F8FAFC` | page background |
| `--color-surface` | `#FFFFFF` | cards, sheets, modals |
| `--color-border` | `#E2E8F0` | borders, dividers |
| `--color-text` | `#0F172A` | main text |
| `--color-text-muted` | `#475569` | secondary text |
| `--color-text-subtle` | `#94A3B8` | placeholders, hints (never for important text) |

### Dark theme
Provide a `[data-theme="dark"]` override: bg `#0B1120`, surface `#111827`, border `#1F2937`,
text `#F1F5F9`, muted `#94A3B8`, primary `#818CF8`, primary-soft `#1E1B4B`.
Follow `prefers-color-scheme` by default and let the user override it (saved in localStorage).

Rules:
- Text contrast must meet **WCAG AA** (4.5:1 body, 3:1 large text/icons). Check every new color pair.
- Never show correct/wrong with color alone. Add an icon (✓ / ✗) and text too.
- Amber is an accent. Never use it for large areas or body text.

### Typography
- Fonts: **"Inter"** for Latin, **"Noto Sans Devanagari"** for Hindi. Stack:
  `--font-sans: "Inter", "Noto Sans Devanagari", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;`
- Self-host the fonts (woff2, subset latin + devanagari), use `font-display: swap`, and preload only the main weight.
  Weights: 400, 500, 600, 700 only.
- Use a fluid type scale with `clamp()`, base 16px, and never body text below 14px:

| Token | Size | Use |
|---|---|---|
| `--fs-xs` | 12px | captions, badges |
| `--fs-sm` | 14px | secondary text, labels |
| `--fs-base` | 16px | body, options |
| `--fs-lg` | 18px | question text (mobile) |
| `--fs-xl` | clamp(18px, 1.2vw + 14px, 20px) | card titles, question text (desktop) |
| `--fs-2xl` | clamp(20px, 1.5vw + 15px, 24px) | section headings |
| `--fs-3xl` | clamp(24px, 2vw + 16px, 30px) | page titles |
| `--fs-4xl` | clamp(28px, 3vw + 16px, 40px) | hero only |

- Line height: 1.5 for English, **1.7 when `lang="hi"`** (Devanagari needs more room). Headings 1.25.
- Set the `lang` attribute (`hi` / `en`) on `<html>` and on any mixed-language block, so fonts and screen readers work correctly.
- Reading width: long text (notes, explanations) max ~70ch.

### Spacing, radius, shadow, motion
- 4px grid: `--space-1: 4px` … `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-5: 20px`,
  `--space-6: 24px`, `--space-8: 32px`, `--space-10: 40px`, `--space-12: 48px`, `--space-16: 64px`.
- Radius: `--radius-sm: 6px` (inputs, chips), `--radius-md: 10px` (buttons, options), `--radius-lg: 16px` (cards, modals), `--radius-full`.
- Shadows: subtle only, `--shadow-sm`, `--shadow-md`, `--shadow-lg`. Prefer borders over heavy shadows.
- Motion: 150–250ms, ease-out, and animate only `transform`/`opacity`. Respect `prefers-reduced-motion` (disable non-essential animation).
- z-index tokens: dropdown 1000, sticky 1100, overlay 1200, modal 1300, toast 1400.

---

## 2. Responsive layout (all screen sizes)

Write mobile-first CSS with `min-width` media queries and these breakpoints (as SCSS mixins in `_breakpoints.scss`):

| Name | Min width | Target |
|---|---|---|
| base | 0 | phones from 320px (test at 320 and 360) |
| `sm` | 600px | large phones / small tablets |
| `md` | 960px | tablets / small laptops |
| `lg` | 1280px | laptops |
| `xl` | 1440px | large desktops |

- Container: fluid with side padding `--space-4` (mobile) → `--space-6` (md+), and `max-width: 1200px` centered.
- Navigation: **bottom nav bar on mobile** (Home, Practice, Mock Tests, Notes, Profile), **left sidebar or top nav on md+**.
- Use CSS Grid/Flexbox with `gap`. No fixed widths/heights that break on small screens, and no horizontal scroll at any width.
- Touch targets must be at least **44×44px**, with at least 8px between tappable items.
- Use `100dvh`, not `100vh`, for full-height screens, and respect safe-area insets (`env(safe-area-inset-*)`).
- Images: use `NgOptimizedImage` with width/height set (no layout shift) and modern formats (WebP/AVIF).
- Test every page at 320, 360, 414, 768, 1024, 1280 and 1440 wide, in both Hindi and English (Hindi text is longer and taller).

---

## 3. Reusable component library

Shared UI lives in `src/app/shared/ui/`. **Before creating any new UI, check whether a shared component already exists. Extend it instead of duplicating it.**

Build and reuse these components:
- `ui-button` (variants: primary, secondary, ghost, danger; sizes: sm, md, lg; loading and disabled states; full-width option)
- `ui-card`, `ui-badge`, `ui-chip`, `ui-avatar`, `ui-icon` (one icon set only, e.g. Lucide/Material Symbols, tree-shaken)
- `ui-input`, `ui-select`, `ui-checkbox`, `ui-radio`, `ui-otp-input`, `ui-form-field` (label, hint, error message)
- `ui-modal` / `ui-bottom-sheet` (bottom sheet on mobile, centered modal on desktop), `ui-toast`, `ui-tooltip`
- `ui-tabs`, `ui-progress-bar`, `ui-progress-ring`, `ui-skeleton`, `ui-empty-state`, `ui-error-state`, `ui-page-header`
- Exam-specific: `question-card`, `option-button` (states: default, selected, correct, wrong, disabled),
  `question-palette` (answered / not answered / marked for review / not visited, same as real exam colors and legend),
  `exam-timer`, `result-summary`, `language-toggle` (हिंदी / English)

Component rules:
- Standalone components, `ChangeDetectionStrategy.OnPush`, and signals (`input()`, `output()`, `computed()`, `signal()`).
- Keep **presentational (dumb) components** separate from **container (smart) pages**. UI components never call APIs.
- Styles stay inside the component (`:host` based) and use tokens only. No `::ng-deep`.
- Every component handles **loading, empty, error and success** states.
- Use the new control flow (`@if`, `@for` with `track`, `@defer`).

---

## 4. Architecture

```
src/app/
  core/        auth, interceptors (token, error, request-id), guards, api config, theme, language services
  shared/ui/   reusable components (section 3)
  shared/      pipes, directives, utils, models
  features/    auth, home, practice, mock-test, notes, profile  (each lazy-loaded)
  layout/      shell, bottom-nav, sidebar, header
```
- Every feature is **lazy-loaded** via `loadComponent`/`loadChildren`.
- API calls go through typed services, with environment-based base URLs. All language/API mapping lives in ONE language service.
- Typed models for every API response, with no `any`. TypeScript strict mode stays on.
- Use a global HTTP error interceptor with user-friendly toasts (Hindi/English) and retry only for safe GET requests.
- UI text (buttons, labels, messages) comes from translation files (`hi.json` / `en.json`) and is never hardcoded in templates.

---

## 5. Performance (budget phones, slow 4G)

- Target: **Lighthouse ≥ 90** (Performance, Accessibility, Best Practices, SEO) on mobile, with LCP < 2.5s, CLS < 0.1 and INP < 200ms.
- Set Angular build budgets in `angular.json`: initial JS ≤ 250 KB (gzipped warning) and fail at 400 KB.
- Lazy-load routes, use `@defer` for below-the-fold/heavy parts (charts, result analysis), and avoid heavy libraries
  (no full Lodash/Moment; use native APIs or small imports).
- Use `track` in every `@for` and virtual scrolling for long lists (question lists, history).
- Cache static API data (exams, subjects, topics) in memory/session, and don't refetch on every navigation.
- Use skeleton loaders instead of full-screen spinners.
- Make it a PWA: service worker, cache the app shell and fonts, install prompt, and an offline page.

---

## 6. SEO and public pages

- Use Angular SSR with hydration (or prerender) for **public pages**: landing, exam pages, topic notes pages and sample questions.
- Every public page gets a unique `<title>`, meta description, canonical URL, Open Graph tags and `lang`.
- Generate `sitemap.xml` and `robots.txt`, use clean URLs (e.g. `/ssc/maths/time-and-work`), and use one H1 per page with semantic HTML.
- Logged-in areas (tests, profile) get `noindex`.

---

## 7. Accessibility

- Use semantic HTML first (`button`, `nav`, `main`, `header`, and `label` for every input); ARIA only when needed.
- All functionality must work by keyboard, with a visible focus ring (`:focus-visible` using the primary color, 2px outline + offset).
- Options in a question form a proper radio group; the timer has an accessible label; toasts use `aria-live`.
- Every image and icon-only button has alt text or an aria-label.

---

## 8. Exam screens (most important UX)

- Question screen: question text is large and readable, and options are full-width tap targets with clear selected states.
  Next/Previous/Mark for review sit in a sticky bottom bar on mobile.
- Mock test: sticky header with the timer (turns warning color under 5 min, danger under 1 min) and a question palette in a bottom sheet (mobile)
  or side panel (desktop). Confirm before submit, showing a count of unanswered questions.
- Never lose progress: save answers locally and sync. Warn before leaving an active test.
- Math/reasoning: keep numbers, symbols and formulas exact, and don't break them across lines.
- The whole test uses the chosen language. English-subject questions stay in English, even in a Hindi test.

---

## 9. Security (non-negotiable)

- Never render AI-generated or user content with `innerHTML`/`bypassSecurityTrust*` unless it's sanitized (DOMPurify / Angular sanitizer).
- Use a strict Content-Security-Policy with no inline scripts. Clear tokens on logout and 401.
- Never put secrets or API keys in frontend code or environment files.

---

## 10. Definition of done (check before saying a task is finished)

- [ ] Uses tokens only (no hardcoded colors/sizes) and reuses shared components
- [ ] Looks right at 320 / 360 / 768 / 1280 / 1440, in light and dark, and in Hindi and English
- [ ] Loading, empty and error states are handled
- [ ] Keyboard and screen-reader friendly, contrast AA
- [ ] No console errors, no `any`, lint passes, unit tests for logic/services pass
- [ ] Build passes within budgets, and the feature is lazy-loaded
- [ ] Briefly report what changed and how to test it
