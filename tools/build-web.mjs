import { cp, copyFile, mkdir, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
await rm(output, { recursive: true, force: true });
await mkdir(output);
for (const path of ['index.html', 'app.js', 'bible.js', 'library.js', 'matcher.js', 'style.css']) {
  await copyFile(new URL(path, root), new URL(path, output));
}
for (const path of ['assets/', 'data/']) {
  await cp(new URL(path, root), new URL(path, output), { recursive: true });
}
