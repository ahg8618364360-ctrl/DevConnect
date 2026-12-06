export function CardGridSkeleton({
  count = 6,
  columns = 3,
  label = 'Loading content…',
}: {
  count?: number;
  columns?: 2 | 3;
  label?: string;
}) {
  const gridClass =
    columns === 2 ? 'grid gap-5 md:grid-cols-2' : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div role="status" aria-live="polite" aria-label={label}>
      <span className="sr-only">{label}</span>
      <div className={gridClass}>
        {Array.from({ length: count }, (_, index) => (
          <div
            key={index}
            className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 shrink-0 rounded-full bg-slate-200" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-3/5 rounded bg-slate-200" />
                <div className="h-3 w-2/5 rounded bg-slate-100" />
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-3 w-full rounded bg-slate-100" />
              <div className="h-3 w-4/5 rounded bg-slate-100" />
            </div>
            <div className="mt-4 flex gap-2">
              <div className="h-6 w-16 rounded-md bg-slate-100" />
              <div className="h-6 w-20 rounded-md bg-slate-100" />
              <div className="h-6 w-14 rounded-md bg-slate-100" />
            </div>
            <div className="mt-5 flex gap-2 border-t border-slate-100 pt-3.5">
              <div className="h-9 flex-1 rounded-lg bg-slate-100" />
              <div className="h-9 w-24 rounded-lg bg-slate-200" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading developer profile…"
      className="animate-pulse space-y-6"
    >
      <span className="sr-only">Loading developer profile…</span>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="h-24 bg-slate-200 sm:h-28" />
        <div className="px-4 pb-6 sm:px-6">
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="h-24 w-24 rounded-full bg-slate-300 ring-4 ring-white sm:h-28 sm:w-28" />
              <div className="space-y-2 pt-1">
                <div className="h-7 w-48 rounded bg-slate-200" />
                <div className="h-4 w-64 rounded bg-slate-100" />
              </div>
            </div>
            <div className="h-10 w-32 rounded-lg bg-slate-200" />
          </div>
          <div className="mt-6 grid gap-6 border-t border-slate-100 pt-5 lg:grid-cols-3">
            <div className="space-y-2 lg:col-span-2">
              <div className="h-3 w-16 rounded bg-slate-200" />
              <div className="h-4 w-full rounded bg-slate-100" />
              <div className="h-4 w-3/4 rounded bg-slate-100" />
            </div>
            <div className="space-y-2">
              <div className="h-3 w-24 rounded bg-slate-200" />
              <div className="h-9 w-full rounded-lg bg-slate-100" />
              <div className="h-9 w-full rounded-lg bg-slate-100" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="h-44 rounded-xl border border-slate-200 bg-white p-6" />
          <div className="h-56 rounded-xl border border-slate-200 bg-white p-6" />
        </div>
        <div className="h-72 rounded-xl border border-slate-200 bg-white p-6" />
      </div>
    </div>
  );
}

export function FeedListSkeleton({
  rows = 3,
  label = 'Loading items…',
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <span className="sr-only">{label}</span>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            className="flex flex-col justify-between gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3.5">
              <div className="h-12 w-12 shrink-0 rounded-full bg-slate-200" />
              <div className="space-y-2">
                <div className="h-4 w-40 rounded bg-slate-200" />
                <div className="h-3 w-64 max-w-full rounded bg-slate-100" />
              </div>
            </div>
            <div className="flex gap-2">
              <div className="h-9 w-24 rounded-lg bg-slate-100" />
              <div className="h-9 w-20 rounded-lg bg-slate-200" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ArticleSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading article…"
      className="mx-auto max-w-3xl animate-pulse space-y-6"
    >
      <span className="sr-only">Loading article…</span>
      <div className="h-5 w-36 rounded bg-slate-200" />
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="h-4 w-28 rounded bg-slate-100" />
        <div className="mt-4 h-9 w-4/5 rounded bg-slate-200" />
        <div className="mt-3 h-5 w-3/5 rounded bg-slate-100" />
        <div className="mt-6 flex items-center gap-3 border-t border-slate-100 pt-5">
          <div className="h-12 w-12 rounded-full bg-slate-200" />
          <div className="space-y-2">
            <div className="h-4 w-32 rounded bg-slate-200" />
            <div className="h-3 w-24 rounded bg-slate-100" />
          </div>
        </div>
        <div className="mt-8 space-y-3 border-t border-slate-100 pt-6">
          <div className="h-4 w-full rounded bg-slate-100" />
          <div className="h-4 w-11/12 rounded bg-slate-100" />
          <div className="h-4 w-4/5 rounded bg-slate-100" />
          <div className="mt-4 h-36 w-full rounded-xl bg-slate-200/70" />
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading personalized dashboard…"
      className="animate-pulse space-y-6"
    >
      <span className="sr-only">Loading personalized dashboard…</span>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 shrink-0 rounded-full bg-slate-200" />
            <div className="space-y-2">
              <div className="h-6 w-52 rounded bg-slate-200" />
              <div className="h-4 w-72 max-w-full rounded bg-slate-100" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="h-10 w-28 rounded-lg bg-slate-100" />
            <div className="h-10 w-32 rounded-lg bg-slate-200" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="h-3 w-24 rounded bg-slate-100" />
            <div className="mt-3 h-8 w-14 rounded bg-slate-200" />
            <div className="mt-2 h-3 w-32 rounded bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="h-64 rounded-2xl border border-slate-200 bg-white p-6" />
          <div className="h-64 rounded-2xl border border-slate-200 bg-white p-6" />
        </div>
        <div className="space-y-6 lg:col-span-5">
          <div className="h-64 rounded-2xl border border-slate-200 bg-white p-6" />
          <div className="h-56 rounded-2xl border border-slate-200 bg-white p-6" />
        </div>
      </div>
    </div>
  );
}
