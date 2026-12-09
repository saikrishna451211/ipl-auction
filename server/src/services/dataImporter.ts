import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool, withTransaction } from '../db/pool.js';

const __importerDir = path.dirname(fileURLToPath(import.meta.url));
const PROFILES_CACHE_PATH = path.resolve(__importerDir, '../data/playerProfilesCache.json');
import { env } from '../config/env.js';
import {
  FRANCHISES,
  OFFICIAL_SOURCE_NAME,
  OFFICIAL_SOURCE_URL,
  SEASON_FRANCHISE_SNAPSHOTS,
  SEASON_RULESETS,
  SNAPSHOT_LAST_UPDATED,
  VERIFIED_PLAYERS,
} from '../data/verifiedIplData.js';

export interface ImportResult {
  provider: string;
  status: 'SUCCESS' | 'PARTIAL' | 'CREDENTIALS_REQUIRED' | 'ERROR';
  recordsImported: number;
  message: string;
  missingCredentials?: string[];
  sourceUrl?: string;
}

export async function syncVerifiedOfficialDataset(): Promise<ImportResult> {
  let count = 0;

  await withTransaction(async (client) => {
    // 1. Upsert 10 official IPL franchises
    for (const f of FRANCHISES) {
      await client.query(
        `INSERT INTO franchises (
           code, name, short_name, city, home_stadium, primary_color, secondary_color, accent_color,
           titles_won, title_years, founded_year, source_name, source_url, last_updated
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (code) DO UPDATE SET
           name = EXCLUDED.name,
           short_name = EXCLUDED.short_name,
           city = EXCLUDED.city,
           home_stadium = EXCLUDED.home_stadium,
           primary_color = EXCLUDED.primary_color,
           secondary_color = EXCLUDED.secondary_color,
           accent_color = EXCLUDED.accent_color,
           titles_won = EXCLUDED.titles_won,
           title_years = EXCLUDED.title_years,
           source_name = EXCLUDED.source_name,
           source_url = EXCLUDED.source_url,
           last_updated = EXCLUDED.last_updated`,
        [
          f.code,
          f.name,
          f.shortName,
          f.city,
          f.homeStadium,
          f.primaryColor,
          f.secondaryColor,
          f.accentColor,
          f.titlesWon,
          f.titleYears,
          f.foundedYear,
          OFFICIAL_SOURCE_NAME,
          OFFICIAL_SOURCE_URL,
          SNAPSHOT_LAST_UPDATED,
        ]
      );
      count++;
    }

    // 2. Upsert season-specific official rulesets
    for (const r of SEASON_RULESETS) {
      await client.query(
        `INSERT INTO season_rulesets (
           season_year, auction_type, name, description, base_purse_cr, min_squad_size, max_squad_size,
           max_overseas, max_retentions, max_capped_retentions, max_uncapped_retentions, max_overseas_retentions,
           retention_slabs_json, rtm_enabled, rtm_mode, rtm_max_combined_with_retentions,
           bid_increments_json, base_price_tiers_cr, default_timer_seconds, match_fee_lakhs,
           source_name, source_url, last_updated
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
         ON CONFLICT (season_year, auction_type) DO UPDATE SET
           name = EXCLUDED.name,
           description = EXCLUDED.description,
           base_purse_cr = EXCLUDED.base_purse_cr,
           min_squad_size = EXCLUDED.min_squad_size,
           max_squad_size = EXCLUDED.max_squad_size,
           max_overseas = EXCLUDED.max_overseas,
           max_retentions = EXCLUDED.max_retentions,
           max_capped_retentions = EXCLUDED.max_capped_retentions,
           max_uncapped_retentions = EXCLUDED.max_uncapped_retentions,
           max_overseas_retentions = EXCLUDED.max_overseas_retentions,
           retention_slabs_json = EXCLUDED.retention_slabs_json,
           rtm_enabled = EXCLUDED.rtm_enabled,
           rtm_mode = EXCLUDED.rtm_mode,
           rtm_max_combined_with_retentions = EXCLUDED.rtm_max_combined_with_retentions,
           bid_increments_json = EXCLUDED.bid_increments_json,
           base_price_tiers_cr = EXCLUDED.base_price_tiers_cr,
           default_timer_seconds = EXCLUDED.default_timer_seconds,
           match_fee_lakhs = EXCLUDED.match_fee_lakhs,
           source_name = EXCLUDED.source_name,
           source_url = EXCLUDED.source_url,
           last_updated = EXCLUDED.last_updated`,
        [
          r.seasonYear,
          r.auctionType,
          r.name,
          r.description,
          r.basePurseCr,
          r.minSquadSize,
          r.maxSquadSize,
          r.maxOverseas,
          r.maxRetentions,
          r.maxCappedRetentions,
          r.maxUncappedRetentions,
          r.maxOverseasRetentions,
          JSON.stringify(r.retentionSlabs),
          r.rtmEnabled,
          r.rtmMode,
          r.rtmMaxCombinedWithRetentions,
          JSON.stringify(r.bidIncrements),
          JSON.stringify(r.basePriceTiersCr),
          r.defaultTimerSeconds,
          r.matchFeeLakhs,
          r.sourceName,
          r.sourceUrl,
          r.lastUpdated,
        ]
      );
      count++;
    }

    // 3. Upsert season franchise pre-auction snapshots
    for (const snap of SEASON_FRANCHISE_SNAPSHOTS) {
      await client.query(
        `INSERT INTO season_franchise_snapshots (
           season_year, franchise_code, total_purse_cr, retained_spent_cr, remaining_purse_cr,
           retained_players_count, overseas_retained_count, available_slots, source_name, source_url, last_updated
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT (season_year, franchise_code) DO UPDATE SET
           total_purse_cr = EXCLUDED.total_purse_cr,
           retained_spent_cr = EXCLUDED.retained_spent_cr,
           remaining_purse_cr = EXCLUDED.remaining_purse_cr,
           retained_players_count = EXCLUDED.retained_players_count,
           overseas_retained_count = EXCLUDED.overseas_retained_count,
           available_slots = EXCLUDED.available_slots,
           source_name = EXCLUDED.source_name,
           source_url = EXCLUDED.source_url,
           last_updated = EXCLUDED.last_updated`,
        [
          snap.seasonYear,
          snap.franchiseCode,
          snap.totalPurseCr,
          snap.retainedSpentCr,
          snap.remainingPurseCr,
          snap.retainedPlayersCount,
          snap.overseasRetainedCount,
          snap.availableSlots,
          OFFICIAL_SOURCE_NAME,
          snap.sourceUrl,
          snap.lastUpdated,
        ]
      );
      count++;
    }

    // 4. Upsert players, historical auction records, and season pools
    let profilesCache: Record<string, { photoUrl?: string | null; [k: string]: unknown }> = {};
    if (fs.existsSync(PROFILES_CACHE_PATH)) {
      try {
        profilesCache = JSON.parse(fs.readFileSync(PROFILES_CACHE_PATH, 'utf-8'));
      } catch {
        profilesCache = {};
      }
    }

    for (const p of VERIFIED_PLAYERS) {
      const cachedProfile = profilesCache[p.slug];
      const photoUrl = cachedProfile?.photoUrl ?? null;
      const statsJson = cachedProfile ? JSON.stringify(cachedProfile) : JSON.stringify({});

      const playerRes = await client.query<{ id: string }>(
        `INSERT INTO players (
           slug, name, nationality, is_overseas, playing_role, batting_style, bowling_style,
           is_capped, photo_url, stats_json, source_name, source_url, last_updated
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         ON CONFLICT (slug) DO UPDATE SET
           name = EXCLUDED.name,
           nationality = EXCLUDED.nationality,
           is_overseas = EXCLUDED.is_overseas,
           playing_role = EXCLUDED.playing_role,
           batting_style = EXCLUDED.batting_style,
           bowling_style = EXCLUDED.bowling_style,
           is_capped = EXCLUDED.is_capped,
           photo_url = COALESCE(EXCLUDED.photo_url, players.photo_url),
           stats_json = CASE WHEN EXCLUDED.stats_json <> '{}'::jsonb THEN EXCLUDED.stats_json ELSE players.stats_json END,
           source_name = EXCLUDED.source_name,
           source_url = EXCLUDED.source_url,
           last_updated = EXCLUDED.last_updated
         RETURNING id`,
        [
          p.slug,
          p.name,
          p.nationality,
          p.isOverseas,
          p.playingRole,
          p.battingStyle,
          p.bowlingStyle,
          p.isCapped,
          photoUrl,
          statsJson,
          OFFICIAL_SOURCE_NAME,
          OFFICIAL_SOURCE_URL,
          SNAPSHOT_LAST_UPDATED,
        ]
      );
      const playerId = playerRes.rows[0].id;
      count++;

      // Historical records (strictly separate table)
      for (const h of p.history) {
        await client.query(
          `INSERT INTO historical_auction_records (
             player_id, season_year, franchise_code, previous_franchise_code, acquisition_type,
             base_price_cr, final_price_cr, is_capped_at_auction, auction_set, notes,
             source_name, source_url, last_updated
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
           ON CONFLICT (player_id, season_year, acquisition_type) DO UPDATE SET
             franchise_code = EXCLUDED.franchise_code,
             previous_franchise_code = EXCLUDED.previous_franchise_code,
             base_price_cr = EXCLUDED.base_price_cr,
             final_price_cr = EXCLUDED.final_price_cr,
             is_capped_at_auction = EXCLUDED.is_capped_at_auction,
             auction_set = EXCLUDED.auction_set,
             source_name = EXCLUDED.source_name,
             source_url = EXCLUDED.source_url,
             last_updated = EXCLUDED.last_updated`,
          [
            playerId,
            h.seasonYear,
            h.franchiseCode,
            h.previousFranchiseCode ?? null,
            h.acquisitionType,
            h.basePriceCr ?? null,
            h.finalPriceCr,
            h.isCapped,
            h.auctionSet ?? null,
            h.notes ?? null,
            OFFICIAL_SOURCE_NAME,
            OFFICIAL_SOURCE_URL,
            SNAPSHOT_LAST_UPDATED,
          ]
        );
        count++;
      }

      // Season pools (strictly per-season)
      for (const [yearStr, s] of Object.entries(p.seasons)) {
        const seasonYear = Number(yearStr);
        await client.query(
          `INSERT INTO season_player_pools (
             season_year, player_id, previous_franchise_code, current_franchise_code,
             pre_auction_status, retention_price_cr, base_price_cr, auction_set, set_order,
             is_capped, source_name, source_url, last_updated
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
           ON CONFLICT (season_year, player_id) DO UPDATE SET
             previous_franchise_code = EXCLUDED.previous_franchise_code,
             current_franchise_code = EXCLUDED.current_franchise_code,
             pre_auction_status = EXCLUDED.pre_auction_status,
             retention_price_cr = EXCLUDED.retention_price_cr,
             base_price_cr = EXCLUDED.base_price_cr,
             auction_set = EXCLUDED.auction_set,
             set_order = EXCLUDED.set_order,
             is_capped = EXCLUDED.is_capped,
             source_name = EXCLUDED.source_name,
             source_url = EXCLUDED.source_url,
             last_updated = EXCLUDED.last_updated`,
          [
            seasonYear,
            playerId,
            s.previousFranchise ?? null,
            s.currentFranchise ?? null,
            s.preAuctionStatus,
            s.retentionPriceCr ?? null,
            s.basePriceCr,
            s.auctionSet,
            s.setOrder,
            s.isCapped,
            OFFICIAL_SOURCE_NAME,
            OFFICIAL_SOURCE_URL,
            SNAPSHOT_LAST_UPDATED,
          ]
        );
        count++;
      }
    }

    await client.query(
      `INSERT INTO data_import_logs (provider, season_year, status, records_imported, message, source_url)
       VALUES ($1, NULL, 'SUCCESS', $2, $3, $4)`,
      [
        'OFFICIAL_BCCI_IPL_SNAPSHOT',
        count,
        `Synced ${FRANCHISES.length} franchises, ${SEASON_RULESETS.length} season rulesets, ${VERIFIED_PLAYERS.length} verified players, historical records, and 2022–2027 season pools.`,
        OFFICIAL_SOURCE_URL,
      ]
    );
  });

  return {
    provider: 'OFFICIAL_BCCI_IPL_SNAPSHOT',
    status: 'SUCCESS',
    recordsImported: count,
    message: `Imported ${count} verified IPL records across franchises, rulesets, 2022–2027 pools, and historical archives.`,
    sourceUrl: OFFICIAL_SOURCE_URL,
  };
}

export async function importFromExternalProvider(
  provider: 'OFFICIAL_SNAPSHOT' | 'CRICAPI' | 'ROANUZ' | 'CUSTOM_JSON_FEED',
  seasonYear?: number,
  customFeedUrl?: string
): Promise<ImportResult> {
  if (provider === 'OFFICIAL_SNAPSHOT') {
    return syncVerifiedOfficialDataset();
  }

  if (provider === 'CRICAPI') {
    if (!env.cricApiKey) {
      const msg = 'CRICAPI_KEY is not configured in .env. Add CRICAPI_KEY to enable live CricAPI player profile & photo syncing.';
      await pool.query(
        `INSERT INTO data_import_logs (provider, season_year, status, records_imported, message, source_url)
         VALUES ('CRICAPI', $1, 'CREDENTIALS_REQUIRED', 0, $2, 'https://api.cricapi.com/v1/players')`,
        [seasonYear ?? null, msg]
      );
      return {
        provider: 'CRICAPI',
        status: 'CREDENTIALS_REQUIRED',
        recordsImported: 0,
        message: msg,
        missingCredentials: ['CRICAPI_KEY'],
        sourceUrl: 'https://api.cricapi.com/v1/players',
      };
    }

    // Live CricAPI sync when key is provided
    try {
      const resp = await fetch(`https://api.cricapi.com/v1/players?apikey=${encodeURIComponent(env.cricApiKey)}&offset=0`);
      const json = (await resp.json()) as { status?: string; data?: Array<{ id: string; name: string; country?: string }> };
      if (!resp.ok || json.status !== 'success' || !Array.isArray(json.data)) {
        const errMsg = `CricAPI returned status=${json.status || resp.status}`;
        await pool.query(
          `INSERT INTO data_import_logs (provider, season_year, status, records_imported, message, source_url)
           VALUES ('CRICAPI', $1, 'ERROR', 0, $2, 'https://api.cricapi.com/v1/players')`,
          [seasonYear ?? null, errMsg]
        );
        return { provider: 'CRICAPI', status: 'ERROR', recordsImported: 0, message: errMsg };
      }

      let updated = 0;
      for (const item of json.data) {
        const res = await pool.query(
          `UPDATE players SET stats_json = stats_json || jsonb_build_object('cricapiId', $1::text), last_updated = NOW()
           WHERE LOWER(name) = LOWER($2)`,
          [item.id, item.name]
        );
        updated += res.rowCount ?? 0;
      }

      const msg = `Matched and updated ${updated} players from CricAPI live feed.`;
      await pool.query(
        `INSERT INTO data_import_logs (provider, season_year, status, records_imported, message, source_url)
         VALUES ('CRICAPI', $1, 'SUCCESS', $2, $3, 'https://api.cricapi.com/v1/players')`,
        [seasonYear ?? null, updated, msg]
      );
      return { provider: 'CRICAPI', status: 'SUCCESS', recordsImported: updated, message: msg, sourceUrl: 'https://api.cricapi.com/v1/players' };
    } catch (err) {
      const msg = `CricAPI network error: ${err instanceof Error ? err.message : String(err)}`;
      await pool.query(
        `INSERT INTO data_import_logs (provider, season_year, status, records_imported, message)
         VALUES ('CRICAPI', $1, 'ERROR', 0, $2)`,
        [seasonYear ?? null, msg]
      );
      return { provider: 'CRICAPI', status: 'ERROR', recordsImported: 0, message: msg };
    }
  }

  if (provider === 'ROANUZ') {
    const missing: string[] = [];
    if (!env.roanuzProjectKey) missing.push('ROANUZ_PROJECT_KEY');
    if (!env.roanuzApiKey) missing.push('ROANUZ_API_KEY');
    if (missing.length > 0) {
      const msg = `Roanuz Cricket Auction API credentials missing (${missing.join(', ')}). Configure them in .env to pull live BCCI/IPL auction feeds.`;
      await pool.query(
        `INSERT INTO data_import_logs (provider, season_year, status, records_imported, message, source_url)
         VALUES ('ROANUZ', $1, 'CREDENTIALS_REQUIRED', 0, $2, 'https://www.roanuz.com/cricket-api/')`,
        [seasonYear ?? null, msg]
      );
      return {
        provider: 'ROANUZ',
        status: 'CREDENTIALS_REQUIRED',
        recordsImported: 0,
        message: msg,
        missingCredentials: missing,
        sourceUrl: 'https://www.roanuz.com/cricket-api/',
      };
    }

    return {
      provider: 'ROANUZ',
      status: 'PARTIAL',
      recordsImported: 0,
      message: 'Roanuz keys detected. Connect a live tournament key endpoint to sync real-time squad updates.',
      sourceUrl: 'https://www.roanuz.com/cricket-api/',
    };
  }

  // CUSTOM_JSON_FEED
  if (!customFeedUrl) {
    return {
      provider: 'CUSTOM_JSON_FEED',
      status: 'ERROR',
      recordsImported: 0,
      message: 'Please supply a valid HTTPS JSON feed URL.',
    };
  }

  try {
    const resp = await fetch(customFeedUrl);
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const payload = (await resp.json()) as Array<{
      name: string;
      nationality: string;
      playingRole: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
      isCapped?: boolean;
      basePriceCr?: number;
      previousFranchise?: string | null;
      auctionSet?: string;
      photoUrl?: string | null;
    }>;

    if (!Array.isArray(payload)) {
      throw new Error('JSON feed must return an array of player objects.');
    }

    const targetSeason = seasonYear || 2025;
    let imported = 0;

    await withTransaction(async (client) => {
      for (const row of payload) {
        if (!row.name || !row.nationality || !row.playingRole) continue;
        const slug = row.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const isOverseas = row.nationality !== 'India';
        const pRes = await client.query<{ id: string }>(
          `INSERT INTO players (
             slug, name, nationality, is_overseas, playing_role, is_capped, photo_url,
             source_name, source_url, last_updated
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,'Custom Verified JSON Feed',$8,NOW())
           ON CONFLICT (slug) DO UPDATE SET
             photo_url = COALESCE(EXCLUDED.photo_url, players.photo_url),
             source_url = EXCLUDED.source_url,
             last_updated = NOW()
           RETURNING id`,
          [slug, row.name, row.nationality, isOverseas, row.playingRole, row.isCapped ?? true, row.photoUrl ?? null, customFeedUrl]
        );
        await client.query(
          `INSERT INTO season_player_pools (
             season_year, player_id, previous_franchise_code, pre_auction_status,
             base_price_cr, auction_set, set_order, is_capped, source_name, source_url, last_updated
           ) VALUES ($1,$2,$3,'AVAILABLE',$4,$5,999,$6,'Custom Verified JSON Feed',$7,NOW())
           ON CONFLICT (season_year, player_id) DO UPDATE SET
             base_price_cr = EXCLUDED.base_price_cr,
             auction_set = EXCLUDED.auction_set,
             last_updated = NOW()`,
          [
            targetSeason,
            pRes.rows[0].id,
            row.previousFranchise ?? null,
            row.basePriceCr ?? 0.5,
            row.auctionSet ?? 'ACCELERATED',
            row.isCapped ?? true,
            customFeedUrl,
          ]
        );
        imported++;
      }

      await client.query(
        `INSERT INTO data_import_logs (provider, season_year, status, records_imported, message, source_url)
         VALUES ('CUSTOM_JSON_FEED', $1, 'SUCCESS', $2, $3, $4)`,
        [targetSeason, imported, `Imported ${imported} players from custom JSON feed.`, customFeedUrl]
      );
    });

    return {
      provider: 'CUSTOM_JSON_FEED',
      status: 'SUCCESS',
      recordsImported: imported,
      message: `Imported ${imported} players for IPL ${targetSeason} from ${customFeedUrl}.`,
      sourceUrl: customFeedUrl,
    };
  } catch (err) {
    const msg = `Custom feed import failed: ${err instanceof Error ? err.message : String(err)}`;
    await pool.query(
      `INSERT INTO data_import_logs (provider, season_year, status, records_imported, message, source_url)
       VALUES ('CUSTOM_JSON_FEED', $1, 'ERROR', 0, $2, $3)`,
      [seasonYear ?? null, msg, customFeedUrl]
    );
    return { provider: 'CUSTOM_JSON_FEED', status: 'ERROR', recordsImported: 0, message: msg };
  }
}
