import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchRowsInChunks } from '../src/lib/supabaseChunkQuery.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('Supabase chunked ID queries & placements query safety', () => {
  it('deduplicates, strips falsy IDs, and batches into bounded .in() requests', async () => {
    const rawIds = [null, '', undefined];
    for (let i = 0; i < 250; i += 1) {
      rawIds.push(`id-${i}`);
      if (i % 10 === 0) rawIds.push(`id-${i}`);
    }

    const receivedBatches = [];
    const rows = await fetchRowsInChunks(
      async (batch) => {
        receivedBatches.push(batch);
        return { data: batch.map((id) => ({ id })) };
      },
      rawIds,
      { chunkSize: 100 },
    );

    assert.deepEqual(
      receivedBatches.map((b) => b.length),
      [100, 100, 50],
    );
    assert.equal(rows.length, 250);
  });

  it('returns empty array immediately when no valid IDs are provided', async () => {
    let called = false;
    const rows = await fetchRowsInChunks(
      async () => {
        called = true;
        return { data: [{ id: 1 }] };
      },
      [null, '', undefined],
    );

    assert.equal(called, false);
    assert.deepEqual(rows, []);
  });

  it('adminPlacements.js never embeds student_profiles on job_applications or job_suitable_profiles', () => {
    const src = readFileSync(path.join(repoRoot, 'src/services/adminPlacements.js'), 'utf8');
    assert.doesNotMatch(src, /student\s*:\s*student_profiles\s*\(/);
    assert.match(src, /fetchRowsInChunks/);
  });

  it('adminNotificationAnalytics.js and api/admin-push-stats.js use fetchRowsInChunks for user_id/job_id batches', () => {
    for (const relPath of ['src/services/adminNotificationAnalytics.js', 'api/admin-push-stats.js']) {
      const src = readFileSync(path.join(repoRoot, relPath), 'utf8');
      assert.match(src, /fetchRowsInChunks/);
      assert.doesNotMatch(src, /\.in\(['"]user_id['"],\s*(?:allCandidateUserIds|allEmployerLookupIds)\)/);
      assert.doesNotMatch(src, /\.in\(['"]id['"],\s*allJobIds\)/);
    }
  });

  it('vercel.json excludes .php probes from SPA fallback rewrite', () => {
    const vercelSrc = readFileSync(path.join(repoRoot, 'vercel.json'), 'utf8');
    assert.match(vercelSrc, /webmanifest\|html\|php\)/);
  });
});
