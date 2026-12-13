#!/usr/bin/env node
// Re-renders assets/stats.svg from the contribution calendar (run by .github/workflows/refresh.yml).
//   node scripts/update.mjs                 -> fetch live data (uses GITHUB_TOKEN if set)
//   node scripts/update.mjs --sample f.json -> use a saved data file (offline test)
import { readFileSync, writeFileSync } from 'node:fs';
import { loadData, summarize } from './lib/data.mjs';
import { render as stats } from './cards/stats.mjs';

const login = process.env.PROFILE_LOGIN || 'iftekharahmed0427';
const token = process.env.GITHUB_TOKEN || '';
const sampleIdx = process.argv.indexOf('--sample');
const now = process.env.NOW ? new Date(process.env.NOW) : new Date();
const raw = sampleIdx > -1 ? JSON.parse(readFileSync(process.argv[sampleIdx + 1], 'utf8')) : await loadData(login, token);
const S = summarize(raw, now);
writeFileSync(new URL('../assets/stats.svg', import.meta.url), stats(S));
console.log(`stats: ${S.total} contributions, streak ${S.currentStreak}, best day ${S.bestDay.count}, ${S.activeDays} active days`);
