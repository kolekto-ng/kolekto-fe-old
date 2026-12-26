// Supabase (PostgREST) returns at most `max_rows` rows per request (1000 on
// this project). A select() without .range() silently stops at 1000 rows, with
// no error — that is how a collection with more than 1,000 paid contributions
// showed a wrong balance and an incomplete contributor list.
//
// fetchAllRows() pages through a query until every row is read. Pass a
// function that builds a FRESH query each call (a builder can only be awaited
// once). Returns { data, error } like a normal Supabase call. A tiebreaker
// .order("id") is appended so pages never overlap or skip rows.
//
//   const { data, error } = await fetchAllRows(() =>
//     supabase.from("contributions").select("*").eq("collection_id", id));

export const SUPABASE_PAGE_SIZE = 1000;

type PageResult<T> = { data: T[] | null; error: any };

export async function fetchAllRows<T = any>(
  buildQuery: () => any,
  {
    pageSize = SUPABASE_PAGE_SIZE,
    tiebreaker = "id" as string | null,
    maxPages = 1000,
  }: { pageSize?: number; tiebreaker?: string | null; maxPages?: number } = {},
): Promise<PageResult<T>> {
  const rows: T[] = [];
  for (let page = 0; page < maxPages; page += 1) {
    const from = page * pageSize;
    let query = buildQuery();
    if (tiebreaker) query = query.order(tiebreaker, { ascending: true });
    const { data, error } = await query.range(from, from + pageSize - 1);
    if (error) return { data: null, error };
    const batch = (data || []) as T[];
    rows.push(...batch);
    if (batch.length < pageSize) return { data: rows, error: null };
  }
  return {
    data: null,
    error: new Error(`fetchAllRows: exceeded ${maxPages} pages — refusing to return a partial result`),
  };
}

export default fetchAllRows;
