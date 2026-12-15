// @ts-check
import { defineConfig } from 'astro/config';

// BASE_PATH is set by the GitHub Pages workflow (for example "/mapthegap" on a project site,
// or "" on a custom domain). Locally the site runs at "/".
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site: process.env.SITE_URL || 'https://diagnoseyourdistrict.github.io',
  base,
  trailingSlash: 'always',
  build: { format: 'directory' },
});
