import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from '../db/pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_PATH = path.resolve(__dirname, '../data/playerProfilesCache.json');

interface FormatStats {
  matches?: string;
  runs?: string;
  batAvg?: string;
  hundredsFifties?: string;
  topScore?: string;
  wickets?: string;
  bowlAvg?: string;
  bestBowling?: string;
  catchesStumpings?: string;
}

interface PlayerProfileData {
  photoUrl: string | null;
  bio: string | null;
  wikipediaUrl: string | null;
  t20?: FormatStats;
  t20i?: FormatStats;
  statsSource?: string;
}

function cleanWikiVal(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/\{\{[^}]*\}\}/g, '')
    .replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g, '$2')
    .replace(/'''?/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim();
  if (!cleaned || cleaned === '–' || cleaned === '-' || cleaned === '—' || cleaned === 'N/A') {
    return undefined;
  }
  return cleaned;
}

function parseInfoboxStats(wikitext: string): { t20?: FormatStats; t20i?: FormatStats } {
  const fields: Record<string, string> = {};
  const lines = wikitext.split('\n');
  for (const line of lines) {
    const m = line.match(/^\|\s*([a-zA-Z0-9_]+)\s*=\s*(.+)$/);
    if (m) {
      fields[m[1].trim().toLowerCase()] = m[2].trim();
    }
  }

  let t20: FormatStats | undefined;
  let t20i: FormatStats | undefined;

  for (let col = 1; col <= 6; col++) {
    const colHeader = (fields[`column${col}`] || '').toLowerCase();
    if (!colHeader) continue;

    const stats: FormatStats = {
      matches: cleanWikiVal(fields[`matches${col}`]),
      runs: cleanWikiVal(fields[`runs${col}`]),
      batAvg: cleanWikiVal(fields[`bat_avg${col}`]),
      hundredsFifties: cleanWikiVal(fields[`100s_50s${col}`]),
      topScore: cleanWikiVal(fields[`top_score${col}`]),
      wickets: cleanWikiVal(fields[`wickets${col}`]),
      bowlAvg: cleanWikiVal(fields[`bowl_avg${col}`]),
      bestBowling: cleanWikiVal(fields[`best_bowling${col}`]),
      catchesStumpings: cleanWikiVal(fields[`catches_stumpings${col}`]),
    };

    if (!stats.matches && !stats.runs && !stats.wickets) continue;

    if (colHeader.includes('t20i') || colHeader.includes('twenty20 international')) {
      t20i = stats;
    } else if (colHeader.includes('t20') || colHeader.includes('twenty20') || colHeader.includes('ipl')) {
      t20 = stats;
    }
  }

  return { t20, t20i };
}

async function fetchWikipediaSummary(title: string) {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'IPLAuctionSimulator/1.0 (https://localhost)' },
  });
  if (!resp.ok) return null;
  const json = (await resp.json()) as {
    type?: string;
    title?: string;
    description?: string;
    thumbnail?: { source?: string };
    originalimage?: { source?: string };
    content_urls?: { desktop?: { page?: string } };
  };
  if (json.type === 'disambiguation') return null;
  return json;
}

async function searchWikipediaCricketer(name: string): Promise<string | null> {
  const q = encodeURIComponent(`${name} cricketer`);
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${q}&srlimit=3&format=json`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'IPLAuctionSimulator/1.0 (https://localhost)' },
  });
  if (!resp.ok) return null;
  const json = (await resp.json()) as {
    query?: { search?: Array<{ title: string; snippet: string }> };
  };
  const hits = json.query?.search || [];
  const exact = hits.find((h) => h.title.toLowerCase().includes(name.toLowerCase().split(' ').pop() || ''));
  return exact?.title || hits[0]?.title || null;
}

async function fetchCricketerData(name: string): Promise<PlayerProfileData | null> {
  let summary = await fetchWikipediaSummary(name);
  let resolvedTitle = summary?.title || name;

  const isCricketer =
    summary?.description?.toLowerCase().includes('cricket') ||
    summary?.description?.toLowerCase().includes('sport');

  if (!summary || !isCricketer) {
    const foundTitle = await searchWikipediaCricketer(name);
    if (!foundTitle) return null;
    summary = await fetchWikipediaSummary(foundTitle);
    resolvedTitle = foundTitle;
  }

  if (!summary) return null;

  // Verify it's actually a cricketer/athlete
  const desc = (summary.description || '').toLowerCase();
  if (desc && !desc.includes('cricket') && !desc.includes('sport') && !desc.includes('player')) {
    return null;
  }

  let t20: FormatStats | undefined;
  let t20i: FormatStats | undefined;

  try {
    const infoUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      resolvedTitle
    )}&prop=revisions&rvprop=content&rvsection=0&format=json`;
    const infoResp = await fetch(infoUrl, {
      headers: { 'User-Agent': 'IPLAuctionSimulator/1.0 (https://localhost)' },
    });
    if (infoResp.ok) {
      const infoJson = (await infoResp.json()) as {
        query?: { pages?: Record<string, { revisions?: Array<{ '*': string }> }> };
      };
      const page = Object.values(infoJson.query?.pages || {})[0];
      const wikitext = page?.revisions?.[0]?.['*'] || '';
      if (wikitext.toLowerCase().includes('infobox cricketer')) {
        const parsed = parseInfoboxStats(wikitext);
        t20 = parsed.t20;
        t20i = parsed.t20i;
      }
    }
  } catch {
    // non-fatal
  }

  return {
    photoUrl: summary.thumbnail?.source || summary.originalimage?.source || null,
    bio: summary.description || null,
    wikipediaUrl: summary.content_urls?.desktop?.page || null,
    ...(t20 ? { t20 } : {}),
    ...(t20i ? { t20i } : {}),
    statsSource: t20 || t20i ? 'Wikipedia / ESPNcricinfo Career Infobox' : 'Wikipedia Profile',
  };
}

async function run() {
  const playersRes = await pool.query<{ id: string; slug: string; name: string }>(
    'SELECT id, slug, name FROM players ORDER BY name ASC'
  );
  const players = playersRes.rows;

  let existingCache: Record<string, PlayerProfileData> = {};
  if (fs.existsSync(CACHE_PATH)) {
    try {
      existingCache = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf-8'));
    } catch {
      existingCache = {};
    }
  }

  const pending = players.filter((p) => !existingCache[p.slug] || !existingCache[p.slug].photoUrl);
  console.log(`Enriching ${pending.length} remaining players (${Object.keys(existingCache).length} already cached)...`);

  const cache: Record<string, PlayerProfileData> = { ...existingCache };
  let withPhoto = Object.values(cache).filter((c) => c.photoUrl).length;
  let withStats = Object.values(cache).filter((c) => c.t20 || c.t20i).length;

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const batchSize = 2;
  for (let i = 0; i < pending.length; i += batchSize) {
    const batch = pending.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (p) => {
        try {
          const data = await fetchCricketerData(p.name);
          if (!data) return;
          cache[p.slug] = {
            ...(cache[p.slug] || {}),
            ...data,
            photoUrl: data.photoUrl || cache[p.slug]?.photoUrl || null,
          };
          if (data.photoUrl) withPhoto++;
          if (data.t20 || data.t20i) withStats++;

          await pool.query(
            `UPDATE players
             SET photo_url = COALESCE($1, photo_url),
                 stats_json = $2::jsonb,
                 last_updated = NOW()
             WHERE id = $3`,
            [cache[p.slug].photoUrl, JSON.stringify(cache[p.slug]), p.id]
          );
        } catch {
          // ignore
        }
      })
    );
    await sleep(220);
    if ((i + batchSize) % 30 === 0 || i + batchSize >= pending.length) {
      console.log(`Processed ${Math.min(i + batchSize, pending.length)}/${pending.length} (Total Photos: ${withPhoto}, Total Stats: ${withStats})`);
    }
  }

  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));
  console.log(`Saved enriched cache to ${CACHE_PATH}. Photos: ${withPhoto}/${players.length}, Stats: ${withStats}/${players.length}`);
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
