#!/usr/bin/env node
/**
 * DATERRA Smart — Hook PreInvocation de deteção de inatividade (Windows & macOS).
 * Guarda o timestamp local em .tmp/antigravity-activity.json (ignorado pelo Git)
 * e, no primeiro prompt após inatividade (>= 2h ou novo dia), instrui o agente
 * a cumprimentar e confirmar se o utilizador quer sincronizar/iniciar o projeto.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const STATE_PATH = join(ROOT, '.tmp', 'antigravity-activity.json');

const INACTIVITY_HOURS = Number(process.env.DATERRA_INACTIVITY_HOURS || 2);
const INACTIVITY_MS = Math.max(0.25, INACTIVITY_HOURS) * 60 * 60 * 1000;

function readStdin() {
  try {
    const raw = readFileSync(0, 'utf8').trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function localDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getGreeting(hour) {
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 20) return 'Boa tarde';
  return 'Boa noite';
}

function readState() {
  try {
    return JSON.parse(readFileSync(STATE_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function writeState(state) {
  mkdirSync(dirname(STATE_PATH), { recursive: true });
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + '\n', 'utf8');
}

function main() {
  const payload = readStdin();
  const now = new Date();
  const nowMs = now.getTime();
  const today = localDateKey(now);
  const state = readState();

  const lastAt = typeof state.lastActivityAt === 'number' ? state.lastActivityAt : 0;
  const elapsedMs = lastAt > 0 ? nowMs - lastAt : Number.POSITIVE_INFINITY;
  const isNewDay = Boolean(state.lastDate && state.lastDate !== today);
  const shouldPrompt = !lastAt || isNewDay || elapsedMs >= INACTIVITY_MS;

  writeState({
    lastActivityAt: nowMs,
    lastDate: today,
    lastConversationId: payload.conversationId || state.lastConversationId || null,
    platform: process.platform,
  });

  if (!shouldPrompt) {
    process.stdout.write('{}');
    return;
  }

  const greeting = getGreeting(now.getHours());
  const osLabel =
    process.platform === 'win32'
      ? 'Windows'
      : process.platform === 'darwin'
        ? 'macOS'
        : process.platform;

  const reason = !lastAt
    ? 'primeira sessão neste computador'
    : isNewDay
      ? 'novo dia de trabalho'
      : `mais de ${INACTIVITY_HOURS}h de inatividade`;

  const instruction = [
    `[INÍCIO DE SESSÃO DATERRA SMART — ${osLabel} (${reason})]`,
    `Começa a tua resposta com "${greeting}!" e pergunta de forma breve e direta se o utilizador pretende iniciar e sincronizar o projeto DATERRA Smart agora.`,
    `Explica numa frase que, ao confirmar, vais executar \`npm run dev:prep\` (para fazer \`git pull --ff-only\`, atualizar dependências se necessário e verificar os ficheiros \`.env*\`) antes de avançar para o pedido dele.`,
    `NÃO executes \`npm run dev:prep\` nem alteres ficheiros antes de o utilizador confirmar.`,
  ].join(' ');

  const response = {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: instruction,
        },
      },
    ],
  };

  process.stdout.write(JSON.stringify(response));
}

try {
  main();
} catch {
  process.stdout.write('{}');
}
