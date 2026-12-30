import { build } from 'esbuild';

const only = process.argv[2];
const entries = { server: 'server/cli.ts', main: 'electron/main.ts', import: 'server/import-cli.ts' };
for (const [name, entry] of Object.entries(entries)) {
  if (only && only !== name) continue;
  await build({
    entryPoints: [entry], outfile: `dist/${name}.cjs`, bundle: true, platform: 'node', format: 'cjs',
    target: 'node22', external: ['electron'], loader: { '.sql': 'text' }, logLevel: 'warning',
  });
}
