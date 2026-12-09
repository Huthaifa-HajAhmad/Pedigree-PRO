import { spawnSync } from 'child_process';

function run(cmd, args) {
  const res = spawnSync(cmd, args, { stdio: 'inherit', shell: true });
  if (res.error || res.status !== 0) {
    console.error(`Command failed: ${cmd} ${args.join(' ')}`);
    process.exit(res.status || 1);
  }
}

// Pedigree PRO has no server and no external database, so a merge only needs the
// dependency tree in sync with the lockfile. Schema migrations are applied by the
// application itself (Rust `run_migrations` on desktop, `initDb` in the browser
// backend), which is why there is no `drizzle-kit push` step any more.
console.log('Running pnpm install --frozen-lockfile');
run('pnpm', ['install', '--frozen-lockfile']);

console.log('post-merge sequence complete.');
