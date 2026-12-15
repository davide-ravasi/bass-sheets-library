import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { SearchInput } from "@/components/search-input/search-input";
import { buildHref } from "@/lib/utils";

type Status = "to-learn" | "practicing" | "mastered";

const statusOptions: { label: string; value: Status | "" }[] = [
  { label: "All", value: "" },
  { label: "To learn", value: "to-learn" },
  { label: "Practicing", value: "practicing" },
  { label: "Mastered", value: "mastered" },
];

const statusStyle: Record<Status, string> = {
  "to-learn":
    "border-mauve-200 bg-mauve-100 text-mauve-800 dark:border-mauve-800 dark:bg-mauve-950 dark:text-mauve-200",
  practicing:
    "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200",
  mastered:
    "border-teal-200 bg-teal-100 text-teal-800 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-200",
};

const filterBase = "text-sm rounded-md border px-2 py-1 transition-colors";
const filterIdle = "border-border text-muted-foreground hover:bg-muted";
const filterAllActive = "border-border bg-muted text-foreground";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; difficulty?: string; genre?: string; tags?: string; q?: string; sort?: string }>;
}) {
  const {
    status: statusParam,
    difficulty: difficultyParam,
    genre: genreParam,
    tags: tagsParam,
    q: queryParam,
    sort: sortParam,
  } = await searchParams;
  const status =
    statusParam === "to-learn" ||
    statusParam === "practicing" ||
    statusParam === "mastered"
      ? statusParam
      : undefined;

  const sort = sortParam === "newest" || sortParam === "difficulty" || sortParam === "title" ? sortParam : undefined;

  const supabase = await createClient();
  let query = supabase
    .from("sheets")
    .select("id, title, artist, thumbnail_url, created_at")


  if (sort) {
    if (sort === "newest") {
      query = query.order("created_at", { ascending: false });
    } else {
      query = query.order(sort, { ascending: true });
    }
  } else {
    query = query.order("created_at", { ascending: false });
  }

  // Genres ----------------------------------
  let genreQuery = supabase.from("sheets").select("genre");
  const { data: genresData, error: genreError } = await genreQuery;
  let genresList = genresData?.filter((genre) => Array.isArray(genre.genre) && genre.genre.length !== 0)
                            .reduce((acc, curr) => [...acc, ...curr.genre], [] as string[]);
  genresList = [...new Set(genresList)];
  genresList?.sort((a, b) => a.localeCompare(b));
  genresList?.unshift("All");

  // Tags
  let tagsQuery = supabase.from("sheets").select("tags");
  const { data: tagsData, error: tagsError } = await tagsQuery;
  let tagsList = tagsData?.filter((tag) => Array.isArray(tag.tags) && tag.tags.length !== 0)
                            .reduce((acc, curr) => [...acc, ...curr.tags], [] as string[]);
  tagsList = [...new Set(tagsList)];
  tagsList?.sort((a, b) => a.localeCompare(b));
  tagsList?.unshift("All");

  if (status) {
    query = query.eq("status", status);
  }

  const difficulty = difficultyParam === "1" ||
                      difficultyParam === "2" ||
                      difficultyParam === "3" ||
                      difficultyParam === "4" ||
                      difficultyParam === "5" ? difficultyParam : undefined;
 
  if (difficulty) {
    query = query.eq("difficulty", difficulty);
  }

  // genre is TEXT[] in the DB. .eq would require the whole array to equal
  // the string; .contains (PostgREST cs) keeps rows whose array includes
  // every value we pass. One value → [genres] → cs.{funk}. Several values
  // (funk,rock) → cs.{funk,rock} = AND (all must be present), not OR.
  // Use overlaps (ov) later if we want "any of these".
  const genres = genreParam ? genreParam : undefined;

  if (genres) {
    query = query.contains("genre", [genres]);
  }

  // Tags ----------------------------------
  const tags = tagsParam ? tagsParam : undefined;
  if (tags) {
    query = query.contains("tags", [tags]);
  }

  if (queryParam) {
    query = query.or(
      `title.ilike.%${queryParam}%,artist.ilike.%${queryParam}%`,
    );
  }

  const { data: sheets, error } = await query;

  if (error) {
    return <div className="text-red-500">Error: {error.message}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight">Sheet catalog</h1>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">
            Filter by genre:
          </span>
          {genresList?.map((genre) => {
            const isActive = genre === "All" ? !genres : genres === genre;
            const href = buildHref({ status, difficulty, genre: genre === "All" ? undefined : genre, tags, query: queryParam, sort });

            return (
              <Link
                key={genre}
                href={href}
                className={cn(filterBase, isActive ? filterAllActive : filterIdle)}
              >
                {genre.charAt(0).toUpperCase() + genre.slice(1)}
              </Link>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">
            Filter by status:
          </span>
          {statusOptions.map(({ value, label }) => {
            const isActive = value === "" ? !status : status === value;
            const href = buildHref({ status: value, difficulty, genre: genres, tags, query: queryParam, sort });
            const activeClass =
              value === "" ? filterAllActive : statusStyle[value];

            return (
              <Link
                key={label}
                href={href}
                className={cn(filterBase, isActive ? activeClass : filterIdle)}
              >
                {label}
              </Link>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">
            Filter by tags:
          </span>
          {tagsList?.map((tag) => {
            const isActive = tag === "All" ? !tags : tags === tag;
            const href = buildHref({ status, difficulty, genre: genres, tags: tag === "All" ? undefined : tag, query: queryParam, sort });

            return (
              <Link
                key={tag}
                href={href}
                className={cn(filterBase, isActive ? filterAllActive : filterIdle)}
              >
                {tag.charAt(0).toUpperCase() + tag.slice(1)}
              </Link>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">
            Filter by difficulty:
          </span>
          {[0, 1, 2, 3, 4, 5].map((level) => {
            const href = buildHref({ status, difficulty: level === 0 ? undefined : level.toString(), genre: genres, tags, query: queryParam, sort });

            const isActive =
              level === 0
                ? !difficulty
                : difficulty === level.toString();

            return (
              <Link
                key={level}
                href={href}
                className={cn(filterBase, isActive ? filterAllActive : filterIdle)}
              >
                {level === 0 ? "All" : level}
              </Link>
            );
          })}
        </div>

        <SearchInput
          searchParams={{ status, q: queryParam, difficulty, genre: genres, tags, sort: sortParam }}
        />
        {(status || queryParam || difficulty || genres || tags) && (
          <Link
            href={buildHref({ sort })}
            className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Clear filters
          </Link>
        )}
      </div>

      {sheets && sheets.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sheets.map((sheet) => (
            <Link
              href={`/sheets/${sheet.id}`}
              key={sheet.id}
              className="focus-visible:ring"
            >
              <Card className="cursor-pointer hover:shadow-lg transition-shadow duration-300">
                <CardHeader>
                  <CardTitle>{sheet.title}</CardTitle>
                  <CardDescription>{sheet.artist}</CardDescription>
                </CardHeader>
                <CardContent>
                  <img
                    src={sheet.thumbnail_url}
                    alt={sheet.title}
                    className="w-full h-auto"
                  />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>No sheets yet</CardTitle>
            <CardDescription>
              When you upload the first photo, it will show up here.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm">
              Go to{" "}
              <Link
                href="/upload"
                className="text-primary underline underline-offset-4"
              >
                Upload
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
