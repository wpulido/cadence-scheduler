# Cadence — Clinical & Team Resource Scheduler

**Live Demo:** [https://cadence-scheduler-theta.vercel.app](https://cadence-scheduler-theta.vercel.app/)  
**Portfolio:** [https://portfolio-wp-beige.vercel.app](https://portfolio-wp-beige.vercel.app/)

An open-source **Senior Frontend reference architecture** demonstrating multi-resource clinical scheduling, pure conflict-detection algorithms, **TanStack Query v5 optimistic updates with automatic rollback**, **Zustand UI state separation**, keyboard navigation, and automated CI testing.

Built by **[Wistremiro Pulido](https://portfolio-wp-beige.vercel.app/)** with **Next.js 15 (App Router)**, **React 19**, **strict TypeScript**, **Tailwind CSS v4**, and **Vitest**.

---

## Key Features

- **Day & Week Resource Views:** Multi-clinician column timeline (08:00–18:00, 30-minute increments) plus a 5-day business week overview.
- **Pure Conflict Detection Engine (`src/lib/scheduling.ts`):** Prevents double-booking per clinician, allows back-to-back slots (`[startA, endA)` half-open interval math), ignores cancelled visits, and computes next available time slots.
- **Optimistic Mutations + Live Error Rollback:** Create, edit, quick-shift (`±30m`), or delete visits with instant UI feedback. Toggle **Simulate Error** in the toolbar to inject HTTP `503` responses and watch TanStack Query revert the optimistic cache cleanly with an accessible toast alert.
- **Keyboard-First Workflow:** `N` (New Appointment), `T` (Jump to Today), `D` / `W` (Day / Week view), `/` (Focus Search), `Esc` (Close Drawer).
- **Accessible Booking Drawer:** Pre-submission conflict alerts, one-click suggested open slots, and semantic `role="dialog"` / `role="alert"` / `aria-live="polite"` regions.

---

## Architecture Decisions (ADRs)

### 1. Server State (TanStack Query) vs. Client UI State (Zustand)
- **TanStack Query (`src/hooks/useAppointments.ts`)** owns remote schedule data, caching, optimistic snapshots (`onMutate`), rollback (`onError`), and revalidation (`onSettled`).
- **Zustand (`src/store/useSchedulerStore.ts`)** owns purely ephemeral UI state: selected date, Day/Week mode, clinician/status filters, search text, active drawer draft, toast queue, and the `simulateApiError` test switch.
- Keeping these two layers separate prevents duplicated source-of-truth bugs and makes optimistic rollback trivial.

### 2. Pure Domain Scheduling Module (`src/lib/scheduling.ts`)
- All interval overlap, workday boundary, and slot-suggestion logic lives in pure TypeScript functions shared by **both** the client booking drawer (instant UI feedback) and Next.js Route Handlers (authoritative HTTP `409 Conflict` / `422 Unprocessable Entity` enforcement).
- Complexity is $O(n)$ per conflict check over appointments in scope—zero external calendar library bloat and 100% unit-testable in milliseconds.

### 3. Browser-Isolated Persistence via Repository Adapter (`src/lib/scheduleRepository.ts`)
- Public recruiter demos backed by a single unauthenticated shared database suffer from cross-visitor pollution and free-tier DB hibernation.
- Instead, TanStack Query talks to a decoupled async `scheduleRepository` backed by `localStorage` (with a one-click **Reset Demo** action and realistic latency/error simulation). Each visitor gets a clean, persistent personal sandbox across page reloads on Vercel, while swapping to REST (`/api/appointments`, included as reference Route Handlers) or Postgres requires changing only the repository adapter.

---

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Verification Scripts

```bash
npm run typecheck   # Strict TypeScript check (noUncheckedIndexedAccess)
npm test            # Vitest unit + React Testing Library suite
npm run build       # Production Next.js build
```

Every push and pull request runs `typecheck`, `test`, and `build` automatically via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).
