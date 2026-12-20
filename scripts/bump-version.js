const fs = require('fs');
const path = require('path');

const versionFile = path.join(__dirname, '..', 'web', 'src', 'config', 'version.ts');
const content = fs.readFileSync(versionFile, 'utf8');
const match = content.match(/APP_VERSION\s*=\s*['"]v(\d+)\.(\d+)\.(\d+)['"]/);

if (!match) {
  console.error('Could not parse APP_VERSION in', versionFile);
  process.exit(1);
}

const major = Number(match[1]);
const minor = Number(match[2]);
const patch = Number(match[3]) + 1;
const nextVersion = `v${major}.${minor}.${patch}`;

const updated = content.replace(/APP_VERSION\s*=\s*['"]v\d+\.\d+\.\d+['"]/, `APP_VERSION = '${nextVersion}'`);
fs.writeFileSync(versionFile, updated, 'utf8');
console.log(`Bumped version: v${match[1]}.${match[2]}.${match[3]} -> ${nextVersion}`);
