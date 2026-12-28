// Exporta la web con la agenda fija de las pruebas, sin tocar la real.
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const cli = path.join(root, 'node_modules/expo/bin/cli');
const { status } = spawnSync(process.execPath, [cli, 'export', '--platform', 'web', '--output-dir', 'dist-e2e', '--clear'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, EXPO_PUBLIC_AGENDA: 'fixture' },
});
process.exit(status ?? 1);
