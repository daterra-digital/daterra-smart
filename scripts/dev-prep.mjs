#!/usr/bin/env node
/**
 * DATERRA Smart — Preparação multiplataforma (Windows & macOS) de desenvolvimento.
 * Executa sincronização segura com o GitHub, atualiza dependências apenas quando
 * necessário e valida a existência dos ficheiros locais ignorados (sem ler segredos).
 */

import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const STATE_PATH = join(ROOT, '.tmp', 'dev-prep-state.json');
const IS_WIN = process.platform === 'win32';
const FORCE_INSTALL = process.argv.includes('--install');
const SKIP_PULL = process.argv.includes('--no-pull');

const ENV_CHECKS = [
  { file: '.env.local', hint: 'copiar de .env.example', required: true },
  { file: 'functions/.env', hint: 'copiar de functions/.env.example', required: true },
  { file: 'functions/.secret.local', hint: 'opcional (emulador Firebase Functions)', required: false },
  { file: 'service-account.json', hint: 'opcional (scripts admin locais)', required: false },
];

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
}

function runNpm(args) {
  const res = spawnSync(IS_WIN ? 'npm.cmd' : 'npm', args, {
    cwd: ROOT,
    stdio: 'inherit',
    shell: IS_WIN,
  });
  if (res.status !== 0) {
    throw new Error(`Falha ao executar: npm ${args.join(' ')}`);
  }
}

function hashFile(relPath) {
  const full = join(ROOT, relPath);
  if (!existsSync(full)) return null;
  return createHash('sha256').update(readFileSync(full)).digest('hex');
}

function readState() {
  try {
    return JSON.parse(readFileSync(STATE_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function writeState(nextState) {
  mkdirSync(dirname(STATE_PATH), { recursive: true });
  writeFileSync(STATE_PATH, JSON.stringify(nextState, null, 2) + '\n', 'utf8');
}

function ensureDeps(label, lockRel, modulesRel, npmArgs, state, key) {
  const lockHash = hashFile(lockRel);
  const modulesExist = existsSync(join(ROOT, modulesRel));
  const changed = Boolean(lockHash && state[key] !== lockHash);

  if (FORCE_INSTALL || !modulesExist || changed) {
    const reason = !modulesExist
      ? `${modulesRel} em falta`
      : changed
        ? `${lockRel} atualizado`
        : 'forçado (--install)';
    console.log(`\n📦 [${label}] A instalar dependências (${reason})...`);
    runNpm(npmArgs);
  } else {
    console.log(`✅ [${label}] Dependências já atualizadas.`);
  }

  if (lockHash) state[key] = lockHash;
}

function main() {
  const osLabel = IS_WIN ? 'Windows' : process.platform === 'darwin' ? 'macOS' : process.platform;
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);

  console.log(`\n🌱 DATERRA Smart — dev:prep (${osLabel} | branch: ${branch})`);
  console.log('─'.repeat(58));

  const dirty = git(['status', '--porcelain']);
  if (dirty) {
    console.error('\n⚠️  Existem alterações locais por guardar nesta máquina:\n');
    console.error(dirty);
    console.error('\nGuarde ou faça commit/stash antes de sincronizar com o GitHub.');
    process.exit(1);
  }

  if (!SKIP_PULL) {
    console.log('🔄 A sincronizar com origin (git fetch + pull --ff-only)...');
    git(['fetch', 'origin', '--prune']);
    const pullRes = spawnSync('git', ['pull', '--ff-only', 'origin', branch], {
      cwd: ROOT,
      stdio: 'inherit',
    });
    if (pullRes.status !== 0) {
      console.error('\n❌ Não foi possível fazer fast-forward. Resolva a divergência manualmente com `git status`.');
      process.exit(1);
    }
  }

  const state = readState();
  ensureDeps('App', 'package-lock.json', 'node_modules', ['install'], state, 'rootLockHash');
  if (existsSync(join(ROOT, 'functions', 'package.json'))) {
    ensureDeps(
      'Functions',
      'functions/package-lock.json',
      'functions/node_modules',
      ['--prefix', 'functions', 'install'],
      state,
      'functionsLockHash'
    );
  }
  state.lastPrepAt = new Date().toISOString();
  writeState(state);

  console.log('\n🔐 Verificação de ficheiros locais (ignorados pelo Git):');
  let missingRequired = 0;
  for (const item of ENV_CHECKS) {
    const present = existsSync(join(ROOT, item.file));
    if (present) {
      console.log(`  ✅ ${item.file}`);
    } else if (item.required) {
      missingRequired += 1;
      console.log(`  ⚠️  ${item.file} em falta — ${item.hint}`);
    } else {
      console.log(`  ℹ️  ${item.file} ausente (${item.hint})`);
    }
  }

  const headSummary = git(['log', '-1', '--oneline']);
  console.log('\n─'.repeat(58));
  console.log(`✅ Ambiente sincronizado em: ${headSummary}`);
  if (missingRequired > 0) {
    console.log('⚠️  Recrie os ficheiros .env em falta antes de testar integrações.');
  }
  console.log('🚀 Pronto a desenvolver! Execute `npm run dev` (ou `npm run dev:rc`).\n');
}

try {
  main();
} catch (err) {
  console.error(`\n❌ [dev:prep] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
