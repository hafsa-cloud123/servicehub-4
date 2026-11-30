#!/usr/bin/env node
// Secrets check: looks for passwords, keys and tokens that must NEVER be committed to GitHub.
//
// Run it before every commit/push:   node scripts/check-secrets.js
// It has no dependencies. It exits with code 1 if it finds a problem (so GitHub Actions can fail the build).
//
// To allow a harmless test value, add the comment  secrets-ok  on the same line.

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', '.git', 'coverage']);
const SKIP_FILES = new Set(['package-lock.json']);
const BINARY = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.docx', '.zip', '.woff', '.woff2', '.ttf']);

// Values that are obviously examples, not real secrets
const PLACEHOLDER = /^(<.*>|\{\{.*\}\}|\$\{.*\}|your|my|replace|change|example|placeholder|xxx|\*+|password|username|user\b|pass\b|secret\b)/i;

const entropy = (text) => {
  const counts = {};
  for (const ch of text) counts[ch] = (counts[ch] || 0) + 1;
  return -Object.values(counts).reduce((sum, n) => sum + (n / text.length) * Math.log2(n / text.length), 0);
};

const findings = [];
const add = (file, line, message) => findings.push({ file: path.relative(ROOT, file), line, message });

// ---- content rules, applied line by line ----
const RULES = [
  {
    name: 'Database connection string with a real username and password',
    regex: /mongodb(?:\+srv)?:\/\/([^:\s/@<>]+):([^@\s/<>]+)@/,
    isReal: (m) => !PLACEHOLDER.test(m[1]) && !PLACEHOLDER.test(m[2]),
  },
  { name: 'Private key', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/, isReal: () => true },
  { name: 'AWS access key', regex: /\bAKIA[0-9A-Z]{16}\b/, isReal: () => true },
  { name: 'GitHub token', regex: /\b(?:ghp|gho|ghs|ghu)_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}\b/, isReal: () => true },
  { name: 'Slack or Stripe key', regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b|\bsk_live_[A-Za-z0-9]{16,}\b/, isReal: () => true },
  { name: 'A real signed JWT token', regex: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/, isReal: () => true },
  { name: 'A bcrypt password hash', regex: /\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}/, isReal: () => true },
  {
    name: 'A secret value written in a file',
    regex: /\b(JWT_SECRET|SECRET_KEY|API_KEY|ACCESS_TOKEN|PRIVATE_KEY|CLIENT_SECRET)\b\s*[:=]\s*['"]?([^\s'"#]+)/,
    isReal: (m) => m[2].length >= 20 && !PLACEHOLDER.test(m[2]) && entropy(m[2]) >= 3.3,
  },
];

const walk = (dir, files = []) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    // Local .env files are SUPPOSED to hold secrets. They are not scanned, because what matters is
    // that Git never tracks them (checked below). Only .env.example is scanned.
    if (/^\.env(\..+)?$/.test(entry.name) && entry.name !== '.env.example') continue;
    if (entry.isDirectory()) walk(full, files);
    else if (!SKIP_FILES.has(entry.name) && !BINARY.has(path.extname(entry.name).toLowerCase())) files.push(full);
  }
  return files;
};

let scanned = 0;
for (const file of walk(ROOT)) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  scanned++;
  text.split('\n').forEach((line, i) => {
    if (line.includes('secrets-ok')) return;
    for (const rule of RULES) {
      const match = line.match(rule.regex);
      if (match && rule.isReal(match)) add(file, i + 1, rule.name);
    }
  });
}

// ---- repository rules ----
const gitignorePath = path.join(ROOT, '.gitignore');
const gitignore = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, 'utf8') : '';
if (!/^\s*\.env\s*$/m.test(gitignore)) add(gitignorePath, 0, '.gitignore must contain a line with ".env"');

if (fs.existsSync(path.join(ROOT, '.git'))) {
  try {
    const tracked = execSync('git ls-files', { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
    for (const f of tracked) {
      const base = path.basename(f);
      if (/^\.env(\..+)?$/.test(base) && base !== '.env.example') add(path.join(ROOT, f), 0, 'An .env file is tracked by Git. Remove it with: git rm --cached ' + f);
    }
  } catch {
    /* git is not available: skip */
  }
}

// ---- result ----
if (findings.length === 0) {
  console.log(`Secrets check passed: ${scanned} files scanned, no secrets found.`);
  process.exit(0);
}
console.error(`Secrets check FAILED: ${findings.length} problem(s) found.\n`);
for (const f of findings) console.error(`  ${f.file}${f.line ? ':' + f.line : ''}  ${f.message}`);
console.error('\nRemove the secret from the file, put it in a .env file instead, and change the real secret (it is no longer private).');
process.exit(1);
