#!/usr/bin/env node
/**
 * Ralph Loop — оркестратор автономной работы по GitHub Issues.
 *
 * Плоский цикл: одна сессия `claude -p` на один Issue, следующая стартует
 * только после завершения предыдущей (без вложенных процессов).
 *
 * Запуск:
 *   node .claude/ralph-start.js                  # с начала (сброс счётчика)
 *   node .claude/ralph-start.js --resume         # продолжить с сохранённого места
 *
 * Флаги для пробного прогона (чтобы не править конфиг и не пачкать дерево):
 *   --force                 запустить даже при "active": false
 *   --phase <N>             только фаза N (нумерация с 1)
 *   --max-iterations <N>    ограничить число сессий в фазе
 */

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CONFIG_FILE = path.join(ROOT, '.claude', 'ralph.config.json');
const STATE_FILE = path.join(ROOT, '.claude', 'ralph.iterations.json');

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function gh(args) {
  const res = spawnSync('gh', args, { cwd: ROOT, encoding: 'utf8' });
  if (res.status !== 0) {
    throw new Error(`gh ${args.join(' ')} → ${res.stderr || res.stdout || res.error}`);
  }
  return res.stdout;
}

function git(args, { check = true } = {}) {
  const res = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
  if (check && res.status !== 0) {
    throw new Error(`git ${args.join(' ')} → ${res.stderr || res.stdout || res.error}`);
  }
  return res;
}

// Взводится, как только раннер увёл HEAD на ветку фазы.
let leftBaseBranch = false;

/**
 * Возвращает HEAD на базовую ветку, чтобы после прогона следующий коммит
 * (хоть человека, хоть агента) не улетел случайно в ветку последней фазы.
 * Вешается на 'exit', поэтому срабатывает и при выходе по лимиту/застреванию.
 */
function returnToBase() {
  if (!leftBaseBranch) return;
  leftBaseBranch = false;

  const res = git(['checkout', baseBranch], { check: false });
  if (res.status === 0) {
    console.log(`\n🌿 HEAD возвращён на ${baseBranch}`);
  } else {
    console.warn(
      `\n⚠️  Не удалось вернуться на ${baseBranch} — переключись вручную:\n${(res.stderr || '').trim()}`,
    );
  }
}
process.on('exit', returnToBase);

function refExists(ref) {
  return git(['rev-parse', '--verify', '--quiet', ref], { check: false }).status === 0;
}

/**
 * Ставит рабочее дерево на ветку фазы. Новая ветка всегда ответвляется от
 * baseBranch, иначе фазы наслаивались бы друг на друга и PR тащил бы чужие коммиты.
 */
function currentBranch() {
  return git(['branch', '--show-current']).stdout.trim();
}

function prepareBranch(branch) {
  if (currentBranch() === branch) {
    // Уже на нужной ветке — незакоммиченное здесь принадлежит ей самой
    // (например, недоделанная сессия), переключаться некуда и незачем.
    leftBaseBranch = true;
    return;
  }

  const dirty = git(['status', '--porcelain']).stdout.trim();
  if (dirty) {
    console.error('⛔ Рабочее дерево не чистое — закоммить или спрячь изменения перед запуском:');
    console.error(dirty);
    process.exit(1);
  }

  leftBaseBranch = true;

  if (refExists(`refs/heads/${branch}`)) {
    console.log(`🌿 Переключаюсь на существующую ветку ${branch}`);
    git(['checkout', branch]);
    return;
  }

  if (refExists(`refs/remotes/origin/${branch}`)) {
    console.log(`🌿 Забираю ветку ${branch} из origin`);
    git(['checkout', '-B', branch, `origin/${branch}`]);
    return;
  }

  console.log(`🌿 Создаю ${branch} от ${baseBranch}`);
  git(['checkout', baseBranch]);
  if (git(['pull', '--ff-only'], { check: false }).status !== 0) {
    console.warn(
      `⚠️  Не удалось обновить ${baseBranch} из origin — работаю с локальным состоянием.`,
    );
  }
  git(['checkout', '-b', branch]);
}

/** Сколько коммитов в ветке фазы ещё нет в базовой ветке. */
function commitsAhead(branch) {
  const res = git(['rev-list', '--count', `${baseBranch}..${branch}`], { check: false });
  return res.status === 0 ? Number(res.stdout.trim()) : 0;
}

function findOpenPr(branch) {
  const prs = JSON.parse(
    gh([
      'pr',
      'list',
      '--head',
      branch,
      '--state',
      'open',
      '--json',
      'number,title',
      '--limit',
      '1',
    ]),
  );
  return prs[0] || null;
}

function openIssues(milestone) {
  const issues = JSON.parse(
    gh([
      'issue',
      'list',
      '--milestone',
      milestone,
      '--state',
      'open',
      '--json',
      'number,title',
      '--limit',
      '100',
    ]),
  );
  // gh отдаёт Issues новыми вперёд, а фазы плана выстроены по зависимостям
  // (миграция -> домен -> эндпоинты -> тесты), поэтому берём по возрастанию номера.
  return issues.sort((a, b) => a.number - b.number);
}

/** Аргументы передаются массивом — никакого shell, значит и экранировать нечего. */
function runClaude(prompt, { model, maxTurns }) {
  const args = ['-p', prompt, '--max-turns', String(maxTurns)];
  if (model) args.push('--model', model);

  const res = spawnSync('claude', args, {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, RALPH_SESSION: '1' },
  });
  if (res.error) throw res.error;
  return res.status === 0;
}

function fillPrompt(template, phase) {
  return template.split('{milestone}').join(phase.milestone).split('{branch}').join(phase.branch);
}

const argv = process.argv.slice(2);
function flagValue(name) {
  const i = argv.indexOf(name);
  return i === -1 ? null : argv[i + 1];
}

const config = readJson(CONFIG_FILE, null);
if (!config) {
  console.error(`❌ Не читается ${CONFIG_FILE}`);
  process.exit(1);
}
if (!config.active && !argv.includes('--force')) {
  console.error('⛔ В ralph.config.json стоит "active": false. Включи или запусти с --force.');
  process.exit(1);
}

const allPhases = config.phases || [{ milestone: config.milestone, branch: config.branch }];

const onlyPhase = flagValue('--phase');
let phases = allPhases;
if (onlyPhase !== null) {
  const idx = Number(onlyPhase) - 1;
  if (!Number.isInteger(idx) || idx < 0 || idx >= allPhases.length) {
    console.error(`❌ --phase вне диапазона 1..${allPhases.length}`);
    process.exit(1);
  }
  phases = [allPhases[idx]];
  console.log(`🎯 Только фаза ${idx + 1}: ${phases[0].milestone}`);
}

const maxIterations = Number(flagValue('--max-iterations') ?? config.maxIterations ?? 10);
const maxTurns = config.maxTurns ?? 500;
const baseBranch = config.baseBranch || 'master';
const issueModel = config.issueModel || 'claude-sonnet-5';
const reviewModel = config.reviewModel || 'claude-sonnet-5';
// Сколько раз подряд один и тот же Issue может остаться открытым, прежде чем сдаться.
const maxStalls = config.maxStalls ?? 2;

const resume = argv.includes('--resume');
const state =
  resume && onlyPhase === null
    ? readJson(STATE_FILE, { count: 0, phaseIndex: 0 })
    : { count: 0, phaseIndex: 0 };

function saveState() {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state));
}
saveState();

for (let phaseIndex = state.phaseIndex; phaseIndex < phases.length; phaseIndex++) {
  const phase = phases[phaseIndex];
  state.phaseIndex = phaseIndex;
  saveState();

  console.log(
    `\n➡️  Фаза ${phaseIndex + 1}/${phases.length}: ${phase.milestone} → ${phase.branch}`,
  );

  prepareBranch(phase.branch);

  let lastIssueNumber = null;
  let stalls = 0;

  for (;;) {
    if (state.count >= maxIterations) {
      console.error(`⛔ Лимит итераций (${maxIterations}) достигнут на фазе ${phaseIndex + 1}.`);
      process.exit(1);
    }

    const issues = openIssues(phase.milestone);
    if (issues.length === 0) break;

    const next = issues[0];
    if (next.number === lastIssueNumber) {
      stalls++;
      if (stalls >= maxStalls) {
        console.error(
          `⛔ Issue #${next.number} «${next.title}» не закрылся за ${stalls} попыток. Останавливаюсь.`,
        );
        process.exit(1);
      }
      console.log(`↺ Повторная попытка (${stalls + 1}) по Issue #${next.number}`);
    } else {
      lastIssueNumber = next.number;
      stalls = 0;
    }

    state.count++;
    saveState();

    console.log(
      `\n🔄 Фаза ${phaseIndex + 1} — итерация ${state.count}/${maxIterations} — Issue #${next.number}: ${next.title}`,
    );
    console.log(`📋 Осталось в milestone: ${issues.length}`);

    if (!runClaude(fillPrompt(config.prompt, phase), { model: issueModel, maxTurns })) {
      console.warn(`⚠️  Сессия по Issue #${next.number} завершилась с ошибкой.`);
    }
  }

  console.log(`\n✅ Фаза ${phaseIndex + 1} завершена.`);

  const ahead = commitsAhead(phase.branch);
  if (ahead === 0) {
    console.warn(
      `⚠️  В ${phase.branch} нет коммитов поверх ${baseBranch} — PR не создаю. Проверь, что milestone «${phase.milestone}» существует и в нём есть Issues.`,
    );
    state.count = 0;
    saveState();
    continue;
  }

  let pr = findOpenPr(phase.branch);
  if (pr) {
    console.log(`ℹ️  PR #${pr.number} для ${phase.branch} уже открыт — создавать не нужно.`);
  } else {
    console.log(`📬 Создаём PR (${ahead} коммитов)...`);
    runClaude(
      `Создай PR из ветки ${phase.branch} в ${baseBranch} с названием 'feat: ${phase.milestone}'.`,
      { model: reviewModel, maxTurns: 10 },
    );
    pr = findOpenPr(phase.branch);
  }

  if (!pr) {
    console.warn(`⚠️  Открытый PR для ${phase.branch} не найден — ревью пропускаю.`);
  } else {
    console.log(`🔍 Code review PR #${pr.number} (${reviewModel})...`);
    runClaude(
      `Проведи детальное code review PR #${pr.number}. Проверь архитектуру, безопасность, производительность и соответствие PRD. Оставь комментарии в PR через gh cli.`,
      { model: reviewModel, maxTurns },
    );
  }

  state.count = 0;
  saveState();
}

if (onlyPhase === null) {
  state.phaseIndex = phases.length;
  saveState();
  console.log('\n🎉 Все фазы завершены!');
} else {
  console.log(`\n🎉 Фаза ${onlyPhase} завершена.`);
}
