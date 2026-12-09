import path from 'path';
import { fileURLToPath } from 'url';
import { runMigrations } from './migrate.js';
import { syncVerifiedOfficialDataset } from '../services/dataImporter.js';

export async function ensureSeeded(): Promise<void> {
  await runMigrations();
  const result = await syncVerifiedOfficialDataset();
  console.log(`[Seed] ${result.message}`);
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  ensureSeeded()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seeding failed:', err);
      process.exit(1);
    });
}
