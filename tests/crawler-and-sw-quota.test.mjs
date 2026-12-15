import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createThrottledSwUpdateChecker,
  SW_UPDATE_MIN_INTERVAL_MS,
  SW_UPDATE_POLL_INTERVAL_MS,
} from '../src/lib/swUpdateThrottle.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 1. Verify robots.txt explicitly blocks noisy crawlers while preserving /admin block
const robotsTxt = readFileSync(path.join(repoRoot, 'public/robots.txt'), 'utf8');
assert.match(robotsTxt, /User-agent:\s*ShapBot\s+Disallow:\s*\//);
assert.match(robotsTxt, /User-agent:\s*PerplexityBot\s+Disallow:\s*\//);
assert.match(robotsTxt, /User-agent:\s*meta-webindexer\s+Disallow:\s*\//);
assert.match(robotsTxt, /User-agent:\s*meta-externalads\s+Disallow:\s*\//);
assert.match(robotsTxt, /User-agent:\s*Amazonbot\s+Disallow:\s*\//);
assert.match(robotsTxt, /Disallow:\s*\/admin/);

// 1b. Verify lean PWA precache, single manifest, and zero missing screenshot references
const viteConfigSrc = readFileSync(path.join(repoRoot, 'vite.config.js'), 'utf8');
assert.match(viteConfigSrc, /manifestFilename:\s*'manifest\.json'/);
assert.match(viteConfigSrc, /includeAssets:\s*\[\s*\]/);
assert.match(viteConfigSrc, /includeManifestIcons:\s*false/);
assert.doesNotMatch(viteConfigSrc, /screenshot1\.png|screenshot2\.png/);
assert.match(viteConfigSrc, /\*\*\/assets\/xlsx-\*\.js/);

const indexHtmlSrc = readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
assert.doesNotMatch(indexHtmlSrc, /rel="manifest"/);

const vercelJsonSrc = readFileSync(path.join(repoRoot, 'vercel.json'), 'utf8');
assert.match(vercelJsonSrc, /"source":\s*"\/manifest\.json"/);

const { existsSync } = await import('node:fs');
assert.equal(existsSync(path.join(repoRoot, 'public/manifest.json')), false);
assert.equal(existsSync(path.join(repoRoot, 'public/favicon.ico')), true);

// 2. Verify SW update checker suppresses bursty focus/visibility checks inside cooldown window
let clock = 1_000_000;
let online = true;
let updateCalls = 0;
const registration = {
  update: () => {
    updateCalls += 1;
    return Promise.resolve();
  },
};

const checkForUpdate = createThrottledSwUpdateChecker(registration, {
  now: () => clock,
  isOnline: () => online,
});

// Rapid tab switches right after load must not trigger extra checks
assert.equal(checkForUpdate(), false);
clock += 60_000;
assert.equal(checkForUpdate(), false);
assert.equal(updateCalls, 0);

// Offline resume must skip update check even after cooldown elapses
clock += SW_UPDATE_MIN_INTERVAL_MS;
online = false;
assert.equal(checkForUpdate(), false);
assert.equal(updateCalls, 0);

// Once back online after cooldown, triggers once and blocks immediate simultaneous focus+visibility duplicate
online = true;
assert.equal(checkForUpdate(), true);
assert.equal(checkForUpdate(), false);
assert.equal(updateCalls, 1);

// Verify polling interval >= 30 minutes and pwaRecovery wires the throttle
assert.ok(SW_UPDATE_POLL_INTERVAL_MS >= 30 * 60 * 1000);
const pwaRecoverySrc = readFileSync(path.join(repoRoot, 'src/lib/pwaRecovery.js'), 'utf8');
assert.match(pwaRecoverySrc, /createThrottledSwUpdateChecker/);
assert.match(pwaRecoverySrc, /SW_UPDATE_POLL_INTERVAL_MS/);

console.log('crawler-and-sw-quota.test.mjs: ALL TESTS PASSED! OK');
