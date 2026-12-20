import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(process.cwd());

describe('GitHub Pages deployment configuration', () => {
  it('ships public/.nojekyll for dist/ output without placing a root .nojekyll that masks branch-deploy misconfiguration', () => {
    expect(existsSync(resolve(ROOT, 'public/.nojekyll'))).toBe(true);
    expect(existsSync(resolve(ROOT, '.nojekyll'))).toBe(false);
  });

  it('configures .github/workflows/deploy.yml to deploy ./dist via GitHub Actions Pages', () => {
    const workflow = readFileSync(resolve(ROOT, '.github/workflows/deploy.yml'), 'utf8');

    expect(workflow).toContain('pages: write');
    expect(workflow).toContain('id-token: write');
    expect(workflow).toContain('actions/upload-pages-artifact@');
    expect(workflow).toContain('path: ./dist');
    expect(workflow).toContain('actions/deploy-pages@');
  });

  it('builds a static site with canonical site URL https://cloudcasters.org', () => {
    const astroConfig = readFileSync(resolve(ROOT, 'astro.config.mjs'), 'utf8');

    expect(astroConfig).toContain("site: 'https://cloudcasters.org'");
    expect(astroConfig).toContain("output: 'static'");
  });
});
