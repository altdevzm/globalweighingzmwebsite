import { spawnSync } from 'node:child_process';
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');

const res = spawnSync('npx', ['vite', 'build'], {
  cwd: root,
  stdio: 'inherit',
  shell: true,
});

if (res.status !== 0) {
  process.exit(res.status || 1);
}

// Only public storefront routes are generated — never admin routes
const subRoutes = [
  'about-us',
  'services',
  'products',
  'products/industrial-products',
  'products/weighbridges',
  'products/retail-weighing',
  'products/instrumentation',
  'products/agric-scales',
  'products/process-weighing',
  'shop',
  'blog',
  'contact-us',
];
const indexHtml = join(dist, 'index.html');

for (const route of subRoutes) {
  const targetDir = join(dist, route);
  await mkdir(targetDir, { recursive: true });
  await copyFile(indexHtml, join(targetDir, 'index.html'));
  console.log(`Generated SPA entry for /${route}/index.html`);
}
