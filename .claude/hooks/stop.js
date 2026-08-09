/**
 * Stop-хук Ralph Loop.
 *
 * Цикл итераций ведёт .claude/ralph-start.js (плоский цикл в отдельном процессе),
 * поэтому здесь новые сессии НЕ запускаются — иначе каждая сессия порождала бы
 * вложенную, и процессы копились бы стеком.
 *
 * Задача хука — только подсказать, если Ralph включён, а сессию запустили руками.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const CONFIG_FILE = path.join(ROOT, '.claude', 'ralph.config.json');

let config;
try {
  config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
} catch {
  process.exit(0);
}

if (!config.active) process.exit(0);

// Сессия запущена оркестратором — он сам возьмёт следующий Issue.
if (process.env.RALPH_SESSION === '1') process.exit(0);

console.log('ℹ️  Ralph активен. Цикл запускается командой: node .claude/ralph-start.js');
process.exit(0);
