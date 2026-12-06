import { useId, useMemo, useState } from 'react';
import type { RelationshipState, UserDiscoverySort } from '@devconnect/shared';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { DeveloperCard } from '../components/DeveloperCard';
import { useCurrentUser } from '../hooks/useAuth';
import {
  useAcceptedConnections,
  useReceivedRequests,
  useSentRequests,
} from '../hooks/useConnections';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { usePopularSkills } from '../hooks/useEndorsements';
import { useDiscoverUsers } from '../hooks/useUsers';
import { getApiErrorMessage } from '../lib/api';

const PAGE_SIZE_OPTIONS = [6, 9, 12, 24] as const;

export function DevelopersPage() {
  const skillsDatalistId = useId();
  const locationsDatalistId = useId();
  const { data: currentUser } = useCurrentUser();

  const acceptedQuery = useAcceptedConnections(Boolean(currentUser));
  const receivedQuery = useReceivedRequests(Boolean(currentUser));
  const sentQuery = useSentRequests(Boolean(currentUser));
  const isRelationshipLoading =
    Boolean(currentUser) &&
    (acceptedQuery.isLoading || receivedQuery.isLoading || sentQuery.isLoading);

  const relationshipMap = useMemo(() => {
    const map = new Map<string, { relationship: RelationshipState; connectionId: string | null }>();
    if (currentUser) {
      map.set(currentUser.id, { relationship: 'SELF', connectionId: null });
    }
    for (const item of acceptedQuery.data ?? []) {
      map.set(item.user.id, { relationship: 'ACCEPTED', connectionId: item.id });
    }
    for (const item of sentQuery.data ?? []) {
      map.set(item.user.id, { relationship: 'PENDING_SENT', connectionId: item.id });
    }
    for (const item of receivedQuery.data ?? []) {
      map.set(item.user.id, { relationship: 'PENDING_RECEIVED', connectionId: item.id });
    }
    return map;
  }, [currentUser, acceptedQuery.data, sentQuery.data, receivedQuery.data]);

  const [searchInput, setSearchInput] = useState('');
  const [skillInput, setSkillInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [sort, setSort] = useState<UserDiscoverySort>('newest');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<number>(9);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const debouncedSkill = useDebouncedValue(skillInput, 300);
  const debouncedLocation = useDebouncedValue(locationInput, 300);

  const discoveryQuery = useDiscoverUsers({
    q: debouncedSearch,
    skill: debouncedSkill,
    location: debouncedLocation,
    page,
    limit,
    sort,
  });
  const popularSkillsQuery = usePopularSkills(8);
  const popularSkills = popularSkillsQuery.data?.skills ?? [];

  const data = discoveryQuery.data;
  const users = data?.users ?? [];
  const pagination = data?.pagination ?? {
    page,
    limit,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  };
  const availableSkills = data?.filters.availableSkills ?? [];
  const availableLocations = data?.filters.availableLocations ?? [];

  const hasActiveFilters = Boolean(
    searchInput.trim() || skillInput.trim() || locationInput.trim() || sort !== 'newest',
  );

  const handleClearFilters = () => {
    setSearchInput('');
    setSkillInput('');
    setLocationInput('');
    setSort('newest');
    setPage(1);
  };

  const handleSelectSkillFromCard = (skillName: string) => {
    setSkillInput(skillName);
    setPage(1);
  };

  const startItem = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <AppShell>
      <div className="space-y-6">
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <p className="font-mono text-xs font-semibold tracking-wider text-[#1E3A8A] uppercase">
              Developer Directory
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              Discover Developers
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Search engineers across DevConnect by name, username, technical stack, or location.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5">
            <Users className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
            <span className="font-mono text-xs font-semibold text-[#0F172A]">
              {pagination.total} {pagination.total === 1 ? 'developer' : 'developers'}
            </span>
          </div>
        </section>

        {/* Search & Filter Controls */}
        <section
          aria-label="Developer search and filters"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="discover-search"
                className="block text-xs font-semibold tracking-wide text-slate-600 uppercase"
              >
                Search name or handle
              </label>
              <div className="relative mt-1.5">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="discover-search"
                  type="search"
                  value={searchInput}
                  onChange={(event) => {
                    setSearchInput(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Name or @username…"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="discover-skill"
                className="block text-xs font-semibold tracking-wide text-slate-600 uppercase"
              >
                Filter by skill
              </label>
              <div className="relative mt-1.5">
                <SlidersHorizontal
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="discover-skill"
                  type="text"
                  list={skillsDatalistId}
                  value={skillInput}
                  onChange={(event) => {
                    setSkillInput(event.target.value);
                    setPage(1);
                  }}
                  placeholder="e.g. TypeScript, PostgreSQL"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none"
                />
                <datalist id={skillsDatalistId}>
                  {availableSkills.map((skillName) => (
                    <option key={skillName} value={skillName} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label
                htmlFor="discover-location"
                className="block text-xs font-semibold tracking-wide text-slate-600 uppercase"
              >
                Filter by location
              </label>
              <div className="relative mt-1.5">
                <MapPin
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="discover-location"
                  type="text"
                  list={locationsDatalistId}
                  value={locationInput}
                  onChange={(event) => {
                    setLocationInput(event.target.value);
                    setPage(1);
                  }}
                  placeholder="e.g. Bengaluru, Singapore"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none"
                />
                <datalist id={locationsDatalistId}>
                  {availableLocations.map((loc) => (
                    <option key={loc} value={loc} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="discover-sort"
                  className="block text-xs font-semibold tracking-wide text-slate-600 uppercase"
                >
                  Sort
                </label>
                <select
                  id="discover-sort"
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value as UserDiscoverySort);
                    setPage(1);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none"
                >
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                  <option value="name_asc">Name (A–Z)</option>
                  <option value="name_desc">Name (Z–A)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="discover-limit"
                  className="block text-xs font-semibold tracking-wide text-slate-600 uppercase"
                >
                  Per page
                </label>
                <select
                  id="discover-limit"
                  value={limit}
                  onChange={(event) => {
                    setLimit(Number(event.target.value));
                    setPage(1);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              <span>
                {pagination.total === 0
                  ? '0 results'
                  : `Showing ${startItem}–${endItem} of ${pagination.total} developers`}
              </span>
              {discoveryQuery.isFetching && !discoveryQuery.isLoading && (
                <span className="inline-flex items-center gap-1 font-medium text-[#1E3A8A]">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  <span>Updating…</span>
                </span>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear filters</span>
              </button>
            )}
          </div>

          {popularSkills.length > 0 && (
            <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                <Award className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
                <span>Popular skills:</span>
              </span>
              {popularSkills.map((popular) => (
                <button
                  key={popular.name}
                  type="button"
                  onClick={() => handleSelectSkillFromCard(popular.name)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#1E3A8A]/40 hover:bg-blue-50 hover:text-[#1E3A8A]"
                >
                  <span>{popular.name}</span>
                  <span className="font-mono text-[10px] text-[#1E3A8A]">
                    {popular.endorsementCount}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Results */}
        {discoveryQuery.isLoading ? (
          <div
            className="flex min-h-[18rem] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="h-7 w-7 animate-spin text-[#1E3A8A]" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-600">Searching developers…</p>
          </div>
        ) : discoveryQuery.isError ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-xs"
          >
            <h2 className="text-base font-semibold text-[#0F172A]">
              Unable to load developer directory
            </h2>
            <p className="mt-1 text-sm text-rose-700">
              {getApiErrorMessage(
                discoveryQuery.error,
                'Could not fetch developers from the server.',
              )}
            </p>
            <button
              type="button"
              onClick={() => void discoveryQuery.refetch()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : users.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <Users className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-[#0F172A]">
              No developers matched your search
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              Try broadening your name, skill, or location filters to explore more engineers on
              DevConnect.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <span>Reset all filters</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {users.map((developer) => {
                const relation = relationshipMap.get(developer.id);
                return (
                  <DeveloperCard
                    key={developer.id}
                    developer={developer}
                    relationship={relation?.relationship ?? 'NONE'}
                    connectionId={relation?.connectionId ?? null}
                    isRelationshipLoading={isRelationshipLoading}
                    onSelectSkill={handleSelectSkillFromCard}
                  />
                );
              })}
            </div>

            {/* Pagination Bar */}
            <nav
              aria-label="Developer directory pagination"
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs"
            >
              <p className="font-mono text-xs text-slate-600">
                Page <span className="font-semibold text-[#0F172A]">{pagination.page}</span> of{' '}
                <span className="font-semibold text-[#0F172A]">{pagination.totalPages}</span> (
                {pagination.total} total)
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  disabled={!pagination.hasPrevPage || discoveryQuery.isFetching}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Previous</span>
                </button>

                {pagination.totalPages <= 7 && (
                  <div className="hidden items-center gap-1 sm:flex">
                    {Array.from({ length: pagination.totalPages }, (_, index) => index + 1).map(
                      (pageNumber) => (
                        <button
                          key={pageNumber}
                          type="button"
                          onClick={() => setPage(pageNumber)}
                          disabled={discoveryQuery.isFetching}
                          aria-current={pageNumber === pagination.page ? 'page' : undefined}
                          className={`min-w-[2rem] rounded-lg px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
                            pageNumber === pagination.page
                              ? 'bg-[#1E3A8A] text-white'
                              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {pageNumber}
                        </button>
                      ),
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.min(pagination.totalPages, prev + 1))}
                  disabled={!pagination.hasNextPage || discoveryQuery.isFetching}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </nav>
          </>
        )}
      </div>
    </AppShell>
  );
}
