# AGENTS.md — Governança e Protocolo de Desenvolvimento (`daterra-smart-app`)

## 1. Fonte Única da Verdade (*Top-Down*)
- Repositório satélite governado pela **Mothership** `C:\Users\pedro\Projetos-Code\daterra-digital-os` (`AGENTS.md`, `.agents/policies/trust-tiers.json`, `.agents/CAPABILITY_REGISTRY.json`, `.agents/REPOS_REGISTRY.json`).
- **Compartimentos Responsáveis:** **Compartimento 3 (`prod-studio-fullstack-ux` + `prod-devops-qa-releases`)**, **Compartimento 4 (`agro-aplicacao-deriva-uav` + `agro-ppp-culturas-regulamentar`)** e **Compartimento 1 (`1-maestro`)**.

## 2. Fronteiras & *Hard Blocks* Locais
- **Gate de Aprovação (3 Tópicos):** Proibido alterar/criar código sem apresentar antes: (1) *O que vai ser feito*, (2) *O que NÃO vai ser tocado*, (3) *Impacto Visual & Agronómico* e obter autorização expressa ("Aprovado"/"Avança"/"Sim"/"OK").
- **Visual First & Stitch:** Alterações visuais exigem Maquete Interativa em Artifact antes de tocar em `src/`; tokens Google Stitch mapeiam para `src/index.css`.
- **Zero Segredos/PII & Deploy Controlado:** Nunca expor `.env`, credenciais FTP cPanel ou chaves Supabase; publicação apenas via `.github/workflows/deploy-cpanel.yml` após aprovação explícita (`1.XXX-dev → rc → pages → prod`).
- **FinOps & Modularidade Cirúrgica:** Nenhum novo componente excede `200 LOC` (isolar em `src/features/...`, nunca inchar monólitos); UTF-8 sem BOM; PT-PT estrito; **PowerShell-First**.

## 3. Evolução Crítica (*Bottom-Up*)
- Avaliar criticamente se descobertas de UX, cálculo agronómico, LTI 1.3 ou offline-first neste satélite devem evoluir os Compartimentos 3 ou 4 em `daterra-digital-os`, propondo atualização estruturada ao `MAESTRO` (`develop` + `audit/decision-log.jsonl`).

## 4. Protocolo de Dúvida ao CEO (*Ask-Before-Assume*)
- Perante qualquer dúvida técnica, regulamentar ou conflito com a Mothership, apresentar **contexto + 2 opções** ao CEO antes de assumir; após decisão, atualizar `daterra-digital-os` (com *Audit Ledger*) e sincronizar este `AGENTS.md`.

## 5. Contexto Específico do Projeto (`daterra-smart-app`)
- **Stack & i18n:** React 19 / Vite 8 / Tailwind v4 / Dexie 4 (PWA offline-first); i18n `pt-PT` / `en-GB` (proibido PT-BR em `pt.json`).
- **UX & Blueprint Calculadoras (IMAGE-1 / IMAGE-3):** Zero poluição visual; cartão resultado `#114037` (`JetBrains Mono`), cartão "Valores Introduzidos", rodapé fixo (`Guardar Histórico`, `Histórico (N)`, `Guia`), `DaterraKeypad` obrigatório em inputs numéricos, `.touch-target >= 48px`, alto contraste solar (`#F2F2F2`, `#114037`, `#3CA64C`).
- **Rigor Agronómico & Terminologia:** Segregação estrita **SIFITO vs. Bioproteção vs. Uso Não Profissional**; bloqueio UAV vento `> 15 km/h` (DL 91/2016); proibido usar `"cuba"` (usar `"depósito"`), `"PF"` (usar `"produto fitofarmacêutico"`/`"calda"`), `"oficial/oficiais"` ou `"TOPPS/PROWADIS"`.
- **Validação Obrigatória:** Correr `npm run lint` (Oxlint) e testes matemáticos (`node test/calibracao-pulverizador-fase-a.test.mjs`, etc.) após qualquer alteração de código.
