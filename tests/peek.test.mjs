import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
test(
  'Peek, Focus and Follow share one stream through dashboard changes and transfer to Threads',
  {
    skip: !existsSync(chrome) && 'Set CHROME_PATH to a Chromium executable',
  },
  () => {
    const temp = mkdtempSync(join(tmpdir(), 't3-peek-'));
    try {
      const app = join(temp, 'app');
      cpSync(new URL('../app/', import.meta.url), app, { recursive: true });
      copyFileSync(new URL('peek.fixture.js', import.meta.url), join(app, 'client.js'));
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
          pathToFileURL(join(app, 'index.html')).href,
        ],
        { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] },
      );
      assert.match(html.slice(-250), /<body[^>]*>PASS all dashboards<\/body>/);
    } finally {
      rmSync(temp, { recursive: true, force: true, maxRetries: 5 });
    }
  },
);
