import { MANIFEST } from '../src/manifest';
import { licenceReport } from './licences';

/** Prints who made the clips. With --strict it fails while any clip may not be used commercially: run that before a paid release. */
const { bySource, blocked } = licenceReport(MANIFEST);
for (const [source, count] of Object.entries(bySource).sort((a, b) => b[1] - a[1])) console.log(`${String(count).padStart(6)}  ${source}`);
console.log(blocked.length === 0 ? 'Every clip may be used commercially.' : `${blocked.length} clips may not be used commercially (first: ${blocked.slice(0, 3).join(', ')}).`);
if (process.argv.includes('--strict') && blocked.length > 0) process.exitCode = 1;
