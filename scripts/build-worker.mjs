// scripts/build-worker.mjs
// Compile workers/worker.cpp on any OS.
// • Windows: tries MSVC (cl) first, falls back to g++ if available
// • macOS/Linux: uses g++

import { execSync } from 'node:child_process';
import { platform } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const cppPath  = join(__dirname, '..', 'workers', 'worker.cpp');
const outDir   = join(__dirname, '..', 'workers');

function run(cmd) {
  console.log(`> ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
}

function fileExists(p) { try { fs.accessSync(p); return true; } catch { return false; } }

try {
  switch (platform()) {
    case 'win32': {
      // Prefer MSVC (cl) if VS Build Tools are installed
      const hasCl = !!process.env.VSINSTALLDIR || !!process.env.VCINSTALLDIR;
      if (hasCl) {
        run(`cl /nologo /EHsc /O2 "${cppPath}" /Fe:"${join(outDir, 'worker.exe')}"`);
      } else {
        // MinGW / Git-for-Windows g++
        run(`g++ "${cppPath}" -O2 -std=c++17 -o "${join(outDir, 'worker.exe')}"`);
      }
      break;
    }
    default: {
      // macOS / Linux
      run(`g++ "${cppPath}" -O2 -std=c++17 -o "${join(outDir, 'worker')}"`);
    }
  }

  // sanity-check output
  const expected = platform() === 'win32'
    ? join(outDir, 'worker.exe')
    : join(outDir, 'worker');

  if (!fileExists(expected)) throw new Error('compiler finished but no binary produced');

  console.log('✅  Native worker compiled');
} catch (err) {
  console.error('❌  Failed to build workers/worker.[exe] — install a C++ compiler (MSVC or g++)');
  console.error(err.message ?? err);
  process.exit(1);
}
