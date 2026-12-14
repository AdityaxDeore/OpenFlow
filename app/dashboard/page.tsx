import Library from "./library";
import { readFilters } from "@/lib/practice-filters";

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filters = readFilters({
    get(name) {
      const value = params[name];
      return (Array.isArray(value) ? value[0] : value) ?? null;
    },
  });
  // Initialize from the URL on the server so shared links render correctly
  // before hydration. The client also uses this parser for browser navigation.
  return (
    <Library initialTrack={filters.track} initialQuery={filters.search} initialMissed={filters.review} />
  );
}
