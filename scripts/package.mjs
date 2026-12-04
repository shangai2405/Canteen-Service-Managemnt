// Builds an upload-ready folder at release/public_html: the built frontend plus the PHP API.
// Upload the CONTENTS of release/public_html to your host's web root (e.g. public_html/).
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';

const out = 'release/public_html';
rmSync('release', { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync('dist', out, { recursive: true });
cpSync('api', `${out}/api`, {
  recursive: true,
  // Never ship a local config with real secrets from a developer machine.
  filter: (src) => !src.endsWith('config.local.php'),
});
if (!existsSync(`${out}/index.html`)) throw new Error('Build output missing. Run `npm run build` first.');
console.log(`Ready: upload the contents of ${out}/ to your web root, then create api/config.local.php there.`);
