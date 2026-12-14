import { normalizeBlogBodyMarkdown } from '../lib/blogBodyMarkdown.js';
import {
  clearTimedStorageCacheByPrefix,
  readTimedStorageCache,
  writeTimedStorageCache,
} from '../lib/timedStorageCache.js';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

const CACHE_DURATION = 15 * 60 * 1000;
const BLOG_CACHE_STORAGE_PREFIX = 'vizagJobs_blog_v1:';
const DEFAULT_TABLE_NAME = 'blog_posts';
const blogTable = import.meta.env.VITE_SUPABASE_BLOG_TABLE || DEFAULT_TABLE_NAME;
const SUMMARY_COLUMNS = 'id, slug, title, excerpt, status, published_at, created_at, updated_at';
const FULL_COLUMNS = `${SUMMARY_COLUMNS}, body`;

const postsCache = new Map();
const inFlightListPromises = new Map();

const generateListCacheKey = (limit, includeBody) =>
  `list:${limit ?? 'all'}:${includeBody ? 'full' : 'summary'}`;

const retryWithBackoff = async (fn, maxRetries = 3, baseDelay = 1000) => {
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === maxRetries) {
        throw error;
      }

      const delay = baseDelay * 2 ** (attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  return [];
};

const mapRowToPost = (row) => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  excerpt: row.excerpt || '',
  body: row.body ? normalizeBlogBodyMarkdown(row.body) : '',
  status: row.status,
  publishedAt: row.published_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

/**
 * @param {{ limit?: number, includeBody?: boolean }} [options]
 * @param {boolean} [forceRefresh]
 */
export const fetchPublishedPosts = async (options = {}, forceRefresh = false) => {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
    );
  }

  const { limit, includeBody = true } = options;
  const cacheKey = generateListCacheKey(limit, includeBody);
  const storageKey = `${BLOG_CACHE_STORAGE_PREFIX}${blogTable}:${cacheKey}`;

  if (!forceRefresh) {
    const cached = postsCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return cached.posts;
    }

    const stored = readTimedStorageCache(storageKey, CACHE_DURATION);
    if (stored && Array.isArray(stored.data)) {
      postsCache.set(cacheKey, { posts: stored.data, timestamp: stored.timestamp });
      return stored.data;
    }

    if (inFlightListPromises.has(cacheKey)) {
      return inFlightListPromises.get(cacheKey);
    }
  }

  const requestPromise = (async () => {
    try {
      const rows = await retryWithBackoff(async () => {
        let query = supabase
          .from(blogTable)
          .select(includeBody ? FULL_COLUMNS : SUMMARY_COLUMNS)
          .eq('status', 'published')
          .order('published_at', { ascending: false })
          .order('created_at', { ascending: false });

        if (limit !== undefined && limit !== null) {
          query = query.limit(Number(limit));
        }

        const { data, error } = await query;

        if (error) {
          throw new Error(`Supabase blog query failed: ${error.message}`);
        }

        if (!Array.isArray(data)) {
          throw new Error('Supabase returned an invalid blog response.');
        }

        return data;
      });

      const posts = rows.map(mapRowToPost);
      const now = Date.now();
      postsCache.set(cacheKey, { posts, timestamp: now });
      writeTimedStorageCache(storageKey, posts, { now: () => now });
      return posts;
    } finally {
      inFlightListPromises.delete(cacheKey);
    }
  })();

  inFlightListPromises.set(cacheKey, requestPromise);
  return requestPromise;
};

/**
 * @param {string} slug
 * @param {boolean} [forceRefresh]
 */
export const fetchPublishedPostBySlug = async (slug, forceRefresh = false) => {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
    );
  }

  const normalizedSlug = String(slug || '').trim();
  if (!normalizedSlug) {
    return null;
  }

  const cacheKey = `slug:${normalizedSlug}`;
  const storageKey = `${BLOG_CACHE_STORAGE_PREFIX}${blogTable}:${cacheKey}`;

  if (!forceRefresh) {
    const cached = postsCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return cached.post;
    }

    const stored = readTimedStorageCache(storageKey, CACHE_DURATION);
    if (stored && stored.data) {
      postsCache.set(cacheKey, { post: stored.data, timestamp: stored.timestamp });
      return stored.data;
    }
  }

  const row = await retryWithBackoff(async () => {
    const { data, error } = await supabase
      .from(blogTable)
      .select(FULL_COLUMNS)
      .eq('status', 'published')
      .eq('slug', normalizedSlug)
      .maybeSingle();

    if (error) {
      throw new Error(`Supabase blog query failed: ${error.message}`);
    }

    return data;
  });

  const post = row ? mapRowToPost(row) : null;
  const now = Date.now();
  postsCache.set(cacheKey, { post, timestamp: now });
  if (post) {
    writeTimedStorageCache(storageKey, post, { now: () => now });
  }
  return post;
};

export const clearBlogCache = () => {
  postsCache.clear();
  inFlightListPromises.clear();
  clearTimedStorageCacheByPrefix(BLOG_CACHE_STORAGE_PREFIX);
};
