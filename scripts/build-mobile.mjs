/**
 * Збірка для Android (статичний експорт у ./out).
 * Статичний експорт не підтримує серверні роути /api, тому на час збірки тимчасово
 * перейменовуємо src/app/api → src/app/_api (папки з «_» Next.js ігнорує), а потім повертаємо.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, renameSync } from 'node:fs';

const API = 'src/app/api';
const HIDDEN = 'src/app/_api';

// Якщо попередня збірка обірвалася — спершу повертаємо папку на місце
if (existsSync(HIDDEN) && !existsSync(API)) renameSync(HIDDEN, API);

const restore = () => {
  if (existsSync(HIDDEN) && !existsSync(API)) renameSync(HIDDEN, API);
};
process.on('SIGINT', () => {
  restore();
  process.exit(130);
});

renameSync(API, HIDDEN);
let code = 1;
try {
  const result = spawnSync('npx', ['next', 'build'], {
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, BUILD_TARGET: 'mobile' },
  });
  code = result.status ?? 1;
} finally {
  restore();
}
process.exit(code);
