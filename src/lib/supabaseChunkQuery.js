export const DEFAULT_IN_CHUNK_SIZE = 100;

/**
 * Execute `.in(...)` lookups in bounded batches so PostgREST GET query URLs
 * stay well below gateway URI limits (~40 KB+ URLs fail with HTTP 400).
 */
export const fetchRowsInChunks = async (
  queryFactory,
  ids = [],
  { chunkSize = DEFAULT_IN_CHUNK_SIZE, onError = null } = {},
) => {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))];
  if (uniqueIds.length === 0) return [];

  const size = Math.max(1, Number(chunkSize) || DEFAULT_IN_CHUNK_SIZE);
  const batches = [];
  for (let i = 0; i < uniqueIds.length; i += size) {
    batches.push(uniqueIds.slice(i, i + size));
  }

  const results = await Promise.all(
    batches.map(async (batch) => {
      try {
        const res = await queryFactory(batch);
        if (res?.error) {
          onError?.(res.error);
          return [];
        }
        return Array.isArray(res?.data) ? res.data : [];
      } catch (err) {
        onError?.(err);
        return [];
      }
    }),
  );

  return results.flat();
};
