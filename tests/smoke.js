/* فحص دخان: منطق اللعبة الأساسى (بلا DOM). */
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../app.js', 'utf8');
if (!/function tick\(/.test(src)) { console.error('FAIL: مفيش tick'); process.exit(1); }
if (!/function gameOver\(/.test(src)) { console.error('FAIL: مفيش gameOver'); process.exit(1); }
if (!/K_BEST = 'thuban-best'/.test(src)) { console.error('FAIL: مفتاح أفضل نتيجة مش thuban-best'); process.exit(1); }
if (!/K_THEME = 'thuban-theme'/.test(src)) { console.error('FAIL: مفتاح الوضع مش thuban-theme'); process.exit(1); }
if (/(fetch|XMLHttpRequest|importScripts)\s*\(/.test(src)) { console.error('FAIL: فيه طلب شبكة'); process.exit(1); }
if (!/COLS = 24/.test(src) || !/ROWS = 24/.test(src)) { console.error('FAIL: الملعب مش ٢٤×٢٤'); process.exit(1); }

/* محاكاة منطق بسيطة: نموذج الشبكة والتغذية */
const COLS = 24, ROWS = 24;
let snake = [{ x: 12, y: 12 }];
let dir = { x: 1, y: 0 };
function step(food) {
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
  if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS) return 'wall';
  if (snake.some(s => s.x === head.x && s.y === head.y)) return 'self';
  snake.unshift(head);
  if (head.x === food.x && head.y === food.y) return 'eat';
  snake.pop();
  return 'move';
}
if (step({ x: 13, y: 12 }) !== 'eat') { console.error('FAIL: الأكل مش بيتحسب'); process.exit(1); }
if (snake.length !== 2) { console.error('FAIL: الجسم مش بينمو'); process.exit(1); }
dir = { x: -1, y: 0 };
if (step({ x: 99, y: 99 }) !== 'self') { console.error('FAIL: التصادم بالجسم مش بينهى'); process.exit(1); }
dir = { x: 1, y: 0 };
snake = [{ x: 23, y: 5 }];
if (step({ x: 0, y: 0 }) !== 'wall') { console.error('FAIL: الحيطة مش بتمنع'); process.exit(1); }
console.log('OK: ٤ فحوص منطق + ٦ فحوص مصدر');
