import {readFileSync} from 'node:fs';
import {scan} from './scan.js';

try {
  const [config, changes, notes] = process.argv.slice(2);
  if (!notes) throw Error('Usage: node scripts/impact.js tsconfig.json changes.json notes.md');
  const report = scan(config, JSON.parse(readFileSync(changes,'utf8')), readFileSync(notes,'utf8'));
  console.log(JSON.stringify(report,null,2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
