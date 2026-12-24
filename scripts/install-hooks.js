#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const hooksDir = path.resolve(ROOT, execFileSync('git', ['rev-parse', '--git-path', 'hooks'], {
  cwd: ROOT,
  encoding: 'utf8',
}).trim());
fs.mkdirSync(hooksDir, { recursive: true });

const hookPath = path.join(hooksDir, 'pre-push');
const verify = `${JSON.stringify(process.execPath)} ${JSON.stringify(path.join(ROOT, 'scripts', 'test-providers.js'))}`;
const hook = `#!/bin/sh
if [ "$SKIP_PROVIDER_TESTS" = "1" ]; then
  echo "Pre-push provider verification skipped." >&2
  exit 0
fi
echo "Verifying providers before push..." >&2
exec ${verify}
`;
fs.writeFileSync(hookPath, hook, { mode: 0o755 });
console.log(`Installed pre-push provider verification at ${hookPath}`);
