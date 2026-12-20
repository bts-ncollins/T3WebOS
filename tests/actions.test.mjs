import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
for (const [fragment, title] of [
  ['', 'TV actions target the highlighted thread, review once and preserve reader navigation'],
  ['#exercise-multi', 'Multi-view shares streams, targets the focused thread and releases unused panes'],
])
  test(
    title,
    {
      skip: !existsSync(chrome) && 'Set CHROME_PATH to a Chromium executable',
    },
    () => {
      const temp = mkdtempSync(join(tmpdir(), 't3-actions-'));
      try {
        const app = join(temp, 'app');
        cpSync(new URL('../app/', import.meta.url), app, { recursive: true });
        copyFileSync(new URL('actions.fixture.js', import.meta.url), join(app, 'client.js'));
        const html = execFileSync(
          chrome,
          [
            '--headless',
            '--disable-gpu',
            '--allow-file-access-from-files',
            '--user-data-dir=' + join(temp, 'profile'),
            '--window-size=1920,1080',
            '--force-prefers-reduced-motion',
            '--virtual-time-budget=2500',
            '--dump-dom',
            pathToFileURL(join(app, 'index.html')).href + fragment,
          ],
          { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] },
        );
        assert.match(html.slice(-650), /<body[^>]*>PASS all actions<\/body>/);
      } finally {
        rmSync(temp, { recursive: true, force: true, maxRetries: 5 });
      }
    },
  );
