/**
 * @template {Record<string, () => Promise<unknown>>} T
 * @param {T} queries
 * @returns {Promise<{ [K in keyof T]: PromiseSettledResult<Awaited<ReturnType<T[K]>>> }>}
 */
export async function settleAdminOverviewQueries(queries) {
  const entries = Object.entries(queries);
  const results = await Promise.allSettled(entries.map(([, query]) => Promise.resolve().then(query)));
  return Object.fromEntries(
    entries.map(([name], index) => [name, results[index]]),
  );
}
