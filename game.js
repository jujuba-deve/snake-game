'use strict';

// ═══════════════════════════════════════════════════════════
//  CONSTANTS
// ═══════════════════════════════════════════════════════════
const CELL  = 20;
const COLS  = 30;
const ROWS  = 30;
const W     = CELL * COLS;
const H     = CELL * ROWS;
const TICK  = 130; // ms per snake step

const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');
canvas.width  = W;
canvas.height = H;

// ═══════════════════════════════════════════════════════════
//  SKINS
// ═══════════════════════════════════════════════════════════
const SKINS = [
    { id: 'green',  name: 'VERDE CLÁSSICO', body: '#00ff88', head: '#00cc66', price: 0   },
    { id: 'neon',   name: 'VERDE NEON',     body: '#39ff14', head: '#22cc00', price: 50  },
    { id: 'ice',    name: 'AZUL GELO',      body: '#00b4ff', head: '#0077bb', price: 80  },
    { id: 'purple', name: 'ROXO',           body: '#a855f7', head: '#7c22cc', price: 100 },
    { id: 'gold',   name: 'DOURADO',        body: '#ffd700', head: '#cc9900', price: 150 },
    { id: 'red',    name: 'VERMELHO',       body: '#ff4455', head: '#cc1122', price: 120 },
];

// ═══════════════════════════════════════════════════════════
//  UPGRADES
// ═══════════════════════════════════════════════════════════
const UPGRADE_POOL = [
    {
        id: 'shield', icon: '🛡️', name: 'ESCUDO',
        desc: 'Sobrevive a 1 colisão com parede, obstáculo ou inimigo.',
        apply: g => { g.shields++; },
    },
    {
        id: 'magnet', icon: '🧲', name: 'ÍMÃ DE MOEDAS',
        desc: 'Coleta automaticamente moedas a até 4 células de distância.',
        apply: g => { g.magnet = true; },
    },
    {
        id: 'double', icon: '✨', name: 'COMIDA DUPLA',
        desc: 'Próximas 5 comidas valem o dobro de pontos.',
        apply: g => { g.doubleFood += 5; },
    },
    {
        id: 'ghost', icon: '👻', name: 'MODO FANTASMA',
        desc: 'Atravessa paredes por 10 segundos.',
        apply: g => { g.ghostMs += 10000; },
    },
    {
        id: 'freeze', icon: '❄️', name: 'CONGELAR',
        desc: 'Paralisa todos os inimigos e o boss por 8 segundos.',
        apply: g => { g.freezeMs += 8000; },
    },
    {
        id: 'bonus', icon: '🪙', name: 'BÔNUS MOEDAS',
        desc: 'Recebe 20 moedas imediatamente.',
        apply: g => { g.coins += 20; refreshHUD(); },
    },
    {
        id: 'slow', icon: '🐢', name: 'LENTIDÃO',
        desc: 'Reduz a velocidade dos inimigos em 25%.',
        apply: g => { g.enemySlowMult = Math.max(0.25, g.enemySlowMult - 0.25); },
    },
];

// ═══════════════════════════════════════════════════════════
//  ACHIEVEMENTS
// ═══════════════════════════════════════════════════════════
const ACHIEVEMENTS = [
    {
        id: 'level5',   icon: '🌟', name: 'SOBREVIVENTE',
        desc: 'Sobreviveu ao level 5',
        check: () => parseInt(localStorage.getItem('snk_maxLevel') || '0') >= 5,
    },
    {
        id: 'boss1',    icon: '⚔️', name: 'CAÇADOR DE BOSS',
        desc: 'Derrotou seu primeiro boss',
        check: () => parseInt(localStorage.getItem('snk_bosses') || '0') >= 1,
    },
    {
        id: 'coins50',  icon: '💰', name: 'RICAÇO',
        desc: 'Coletou 50 moedas em uma sessão',
        check: () => (typeof G !== 'undefined' && G.coins >= 50),
    },
    {
        id: 'skin1',    icon: '🎨', name: 'FASHIONISTA',
        desc: 'Desbloqueou uma skin na loja',
        check: () => storageGet().skins.length >= 2,
    },
    {
        id: 'level20',  icon: '🏆', name: 'VETERANO',
        desc: 'Chegou ao level 20',
        check: () => parseInt(localStorage.getItem('snk_maxLevel') || '0') >= 20,
    },
    {
        id: 'golden10', icon: '✨', name: 'CAÇADOR DOURADO',
        desc: 'Comeu 10 comidas douradas',
        check: () => parseInt(localStorage.getItem('snk_golden') || '0') >= 10,
    },
];

// ═══════════════════════════════════════════════════════════
//  VISUAL THEMES  (levels 1-9 / 10-19 / 20-29 / 30-39 / 40+)
// ═══════════════════════════════════════════════════════════
const THEMES = [
    {   // Forest
        bg: '#060e07', bodyBg: '#060e07',
        gridR: 0, gridG: 200, gridB: 60, gridA: 0.030,
        obstBg: '#1a3320', obstLine: '#2a5530',
    },
    {   // Ocean
        bg: '#04080f', bodyBg: '#04080f',
        gridR: 0, gridG: 120, gridB: 255, gridA: 0.030,
        obstBg: '#0a1e38', obstLine: '#163560',
    },
    {   // Desert
        bg: '#100b02', bodyBg: '#100b02',
        gridR: 255, gridG: 160, gridB: 0, gridA: 0.035,
        obstBg: '#3d2800', obstLine: '#6b4700',
    },
    {   // Volcano
        bg: '#120300', bodyBg: '#120300',
        gridR: 255, gridG: 60, gridB: 0, gridA: 0.040,
        obstBg: '#3d0f00', obstLine: '#7a2000',
    },
    {   // Space
        bg: '#04040a', bodyBg: '#04040a',
        gridR: 140, gridG: 60, gridB: 255, gridA: 0.030,
        obstBg: '#18083a', obstLine: '#320e75',
    },
];

function themeIndex(lvl) {
    if (lvl >= 40) return 4;
    if (lvl >= 30) return 3;
    if (lvl >= 20) return 2;
    if (lvl >= 10) return 1;
    return 0;
}

// Lerp a hex color string
function lerpHex(a, b, t) {
    const p = c => [parseInt(c.slice(1,3),16), parseInt(c.slice(3,5),16), parseInt(c.slice(5,7),16)];
    const [r1,g1,b1] = p(a);
    const [r2,g2,b2] = p(b);
    const r  = Math.round(r1 + (r2-r1)*t).toString(16).padStart(2,'0');
    const g  = Math.round(g1 + (g2-g1)*t).toString(16).padStart(2,'0');
    const bl = Math.round(b1 + (b2-b1)*t).toString(16).padStart(2,'0');
    return `#${r}${g}${bl}`;
}

function blendedTheme(t) {
    if (t >= 1) return THEMES[activeThemeIdx];
    const A = THEMES[prevThemeIdx];
    const B = THEMES[activeThemeIdx];
    return {
        bg:       lerpHex(A.bg,       B.bg,       t),
        gridR:    A.gridR    + (B.gridR    - A.gridR)    * t,
        gridG:    A.gridG    + (B.gridG    - A.gridG)    * t,
        gridB:    A.gridB    + (B.gridB    - A.gridB)    * t,
        gridA:    A.gridA    + (B.gridA    - A.gridA)    * t,
        obstBg:   lerpHex(A.obstBg,   B.obstBg,   t),
        obstLine: lerpHex(A.obstLine, B.obstLine, t),
    };
}

// Theme transition state (lives outside G so it persists across pause/resume)
let activeThemeIdx = 0;
let prevThemeIdx   = 0;
let themeT         = 1;

function checkThemeChange(level) {
    const newIdx = themeIndex(level);
    if (newIdx !== activeThemeIdx) {
        prevThemeIdx   = activeThemeIdx;
        activeThemeIdx = newIdx;
        themeT         = 0;
        // CSS body bg transition
        document.body.style.backgroundColor = THEMES[newIdx].bodyBg;
    }
}

// ═══════════════════════════════════════════════════════════
//  LOCAL STORAGE HELPERS
// ═══════════════════════════════════════════════════════════
function storageGet() {
    return {
        hi:    parseInt(localStorage.getItem('snk_hi')    || '0'),
        bank:  parseInt(localStorage.getItem('snk_bank')  || '0'),
        skins: JSON.parse(localStorage.getItem('snk_skins') || '["green"]'),
        skin:  localStorage.getItem('snk_skin') || 'green',
    };
}
function storageSave(patch) {
    if (patch.hi    !== undefined) localStorage.setItem('snk_hi',    patch.hi);
    if (patch.bank  !== undefined) localStorage.setItem('snk_bank',  patch.bank);
    if (patch.skins !== undefined) localStorage.setItem('snk_skins', JSON.stringify(patch.skins));
    if (patch.skin  !== undefined) localStorage.setItem('snk_skin',  patch.skin);
}

// ═══════════════════════════════════════════════════════════
//  SCREEN ROUTER
// ═══════════════════════════════════════════════════════════
function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
}

// ═══════════════════════════════════════════════════════════
//  GAME STATE
// ═══════════════════════════════════════════════════════════
let G = {};
let rafId = null;
let lastTs = 0;
let accMs  = 0;
let inputQ = [];

function initState() {
    return {
        running:       true,
        snake:         [{ x:15,y:15 }, { x:14,y:15 }, { x:13,y:15 }],
        dir:           { x:1, y:0 },
        food:          null,
        golden:        null,
        goldenMs:      0,
        coinList:      [],
        obstacles:     [],
        enemies:       [],
        boss:          null,   // boss object or null
        score:         0,
        level:         1,
        foodInLevel:   0,
        foodTotal:     0,
        coins:         0,
        shields:       0,
        magnet:        false,
        doubleFood:    0,
        ghostMs:       0,
        freezeMs:      0,
        enemySlowMult: 1,
    };
}

// ═══════════════════════════════════════════════════════════
//  GRID UTILITIES
// ═══════════════════════════════════════════════════════════
function occupied(exclude) {
    const set = new Set();
    G.snake.forEach(s => set.add(`${s.x},${s.y}`));
    if (G.food)   set.add(`${G.food.x},${G.food.y}`);
    if (G.golden) set.add(`${G.golden.x},${G.golden.y}`);
    G.coinList.forEach(c => set.add(`${c.x},${c.y}`));
    G.obstacles.forEach(o => set.add(`${o.x},${o.y}`));
    G.enemies.forEach(e => e.body.forEach(b => set.add(`${b.x},${b.y}`)));
    if (G.boss) G.boss.body.forEach(b => set.add(`${b.x},${b.y}`));
    if (exclude) exclude.forEach(p => set.add(`${p.x},${p.y}`));
    return set;
}

function freeCell(extraExclude) {
    const occ = occupied(extraExclude);
    for (let t = 0; t < 800; t++) {
        const x = Math.floor(Math.random() * COLS);
        const y = Math.floor(Math.random() * ROWS);
        if (!occ.has(`${x},${y}`)) return { x, y };
    }
    return null;
}

// ═══════════════════════════════════════════════════════════
//  SPAWN HELPERS
// ═══════════════════════════════════════════════════════════
function spawnFood() { G.food = freeCell(); }

function maybeSpawnGolden() {
    if (!G.golden && Math.random() < 0.18 + G.level * 0.015) {
        G.golden   = freeCell();
        G.goldenMs = 7000 + Math.random() * 3000;
    }
}

function spawnCoinIfNeeded() {
    const max = 2 + Math.floor(G.level / 2);
    while (G.coinList.length < max) {
        const c = freeCell();
        if (c) G.coinList.push(c);
        else break;
    }
}

function buildObstacles() {
    G.obstacles = [];
    if (G.level < 3) return;
    const count = (G.level - 2) * 3;
    for (let i = 0; i < count; i++) {
        const c = freeCell();
        if (c) G.obstacles.push(c);
    }
}

function buildEnemies() {
    G.enemies = [];
    if (G.level < 2) return;
    const count = G.level - 1;
    for (let i = 0; i < count; i++) {
        const head = freeCell();
        if (!head) break;
        const dirs = [{ x:1,y:0 },{ x:-1,y:0 },{ x:0,y:1 },{ x:0,y:-1 }];
        const d    = dirs[Math.floor(Math.random() * 4)];
        G.enemies.push({
            body:  [head, { x:(head.x-d.x+COLS)%COLS, y:(head.y-d.y+ROWS)%ROWS }],
            dir:   d,
            timer: 0,
            speed: 220 + Math.random() * 80,
        });
    }
}

// ═══════════════════════════════════════════════════════════
//  BOSS SYSTEM
// ═══════════════════════════════════════════════════════════
function spawnBoss() {
    // Try to place far from the player
    const sHead = G.snake[0];
    let head = null;
    for (let t = 0; t < 300; t++) {
        const c = freeCell();
        if (!c) break;
        if (Math.abs(c.x - sHead.x) + Math.abs(c.y - sHead.y) > 10) { head = c; break; }
    }
    if (!head) head = freeCell();
    if (!head) return;

    const body = [head];
    for (let i = 1; i < 9; i++) {
        body.push({ x: (head.x - i + COLS) % COLS, y: head.y });
    }

    G.boss = {
        body,
        dir:   { x:1, y:0 },
        timer: 0,
        speed: 400,   // slow pursuit
        hp:    5,
        maxHp: 5,
    };

    showNotif('👾', 'BOSS CHEGOU!', 'Coma 5 comidas para derrotá-lo', 'notif-boss');
    flashEffect('rgba(255,0,34,0.15)');
}

function stepBoss(dt) {
    if (!G.boss) return;
    if (G.freezeMs > 0) return;

    G.boss.timer += dt;
    if (G.boss.timer < G.boss.speed) return;
    G.boss.timer = 0;

    const head  = G.boss.body[0];
    const sHead = G.snake[0];

    const noReverse = ALL_DIRS.filter(d => !(d.x === -G.boss.dir.x && d.y === -G.boss.dir.y));

    const tryDir = d => {
        const nx = (head.x + d.x + COLS) % COLS;
        const ny = (head.y + d.y + ROWS) % ROWS;
        if (G.obstacles.some(o => o.x === nx && o.y === ny)) return null;
        if (G.boss.body.slice(1).some(b => b.x === nx && b.y === ny)) return null;
        return { x: nx, y: ny };
    };

    // 70% chance to move toward player
    let chosen = G.boss.dir;
    if (Math.random() < 0.70) {
        const sorted = noReverse.slice().sort((a, b) => {
            const da = Math.abs((head.x+a.x) - sHead.x) + Math.abs((head.y+a.y) - sHead.y);
            const db = Math.abs((head.x+b.x) - sHead.x) + Math.abs((head.y+b.y) - sHead.y);
            return da - db;
        });
        chosen = sorted[0] || G.boss.dir;
    } else {
        chosen = noReverse[Math.floor(Math.random() * noReverse.length)];
    }

    let newHead = tryDir(chosen);
    if (!newHead) {
        for (const d of noReverse) {
            newHead = tryDir(d);
            if (newHead) { chosen = d; break; }
        }
    }
    if (!newHead) return;

    G.boss.dir = chosen;
    G.boss.body.unshift(newHead);
    G.boss.body.pop();
}

function defeatBoss() {
    const coinReward  = 20 + G.level * 2;
    const scoreReward = 200 * G.level;
    G.coins  += coinReward;
    G.score  += scoreReward;
    G.boss    = null;

    const prev = parseInt(localStorage.getItem('snk_bosses') || '0');
    localStorage.setItem('snk_bosses', prev + 1);

    showNotif('🎉', 'BOSS DERROTADO!', `+${scoreReward} pts  +${coinReward} moedas`);
    flashEffect('rgba(255,215,0,0.22)');
    checkAchievements();
    refreshHUD();
}

// ═══════════════════════════════════════════════════════════
//  ENEMY AI
// ═══════════════════════════════════════════════════════════
const ALL_DIRS = [{ x:1,y:0 },{ x:-1,y:0 },{ x:0,y:1 },{ x:0,y:-1 }];

function stepEnemies(dt) {
    if (G.freezeMs > 0) return;

    for (const e of G.enemies) {
        e.timer += dt;
        if (e.timer < e.speed * G.enemySlowMult) continue;
        e.timer = 0;

        const noReverse = ALL_DIRS.filter(d => !(d.x === -e.dir.x && d.y === -e.dir.y));

        const tryDir = d => {
            const nx = (e.body[0].x + d.x + COLS) % COLS;
            const ny = (e.body[0].y + d.y + ROWS) % ROWS;
            if (G.obstacles.some(o => o.x === nx && o.y === ny)) return null;
            if (e.body.slice(1).some(b => b.x === nx && b.y === ny)) return null;
            return { x: nx, y: ny };
        };

        let chosen  = e.dir;
        const head  = e.body[0];
        const sHead = G.snake[0];
        const dist  = Math.abs(head.x - sHead.x) + Math.abs(head.y - sHead.y);

        if (dist < 8 && Math.random() < 0.5) {
            const best = noReverse.slice().sort((a, b) => {
                const da = Math.abs((head.x+a.x)-sHead.x) + Math.abs((head.y+a.y)-sHead.y);
                const db = Math.abs((head.x+b.x)-sHead.x) + Math.abs((head.y+b.y)-sHead.y);
                return da - db;
            });
            chosen = best[0] || e.dir;
        } else if (Math.random() < 0.28) {
            chosen = noReverse[Math.floor(Math.random() * noReverse.length)];
        }

        let newHead = tryDir(chosen);
        if (!newHead) {
            for (const d of noReverse) {
                newHead = tryDir(d);
                if (newHead) { chosen = d; break; }
            }
        }
        if (!newHead) continue;

        e.dir = chosen;
        e.body.unshift(newHead);
        e.body.pop();
    }
}

// ═══════════════════════════════════════════════════════════
//  MAGNET
// ═══════════════════════════════════════════════════════════
function applyMagnet() {
    if (!G.magnet) return;
    const hx = G.snake[0].x, hy = G.snake[0].y;
    G.coinList = G.coinList.filter(c => {
        if (Math.abs(c.x - hx) + Math.abs(c.y - hy) <= 4) { G.coins++; return false; }
        return true;
    });
}

// ═══════════════════════════════════════════════════════════
//  ACHIEVEMENTS
// ═══════════════════════════════════════════════════════════
function checkAchievements() {
    const done = JSON.parse(localStorage.getItem('snk_achievements') || '[]');
    const newOnes = [];
    for (const ach of ACHIEVEMENTS) {
        if (!done.includes(ach.id)) {
            try { if (ach.check()) { done.push(ach.id); newOnes.push(ach); } } catch(e) {}
        }
    }
    if (newOnes.length) {
        localStorage.setItem('snk_achievements', JSON.stringify(done));
        newOnes.forEach(a => showNotif(a.icon, 'CONQUISTA!', a.name));
    }
}

function renderAchievements() {
    const done = JSON.parse(localStorage.getItem('snk_achievements') || '[]');
    const grid = document.getElementById('ach-grid');
    grid.innerHTML = '';
    ACHIEVEMENTS.forEach(ach => {
        const ok   = done.includes(ach.id);
        const card = document.createElement('div');
        card.className = `ach-card ${ok ? 'ach-unlocked' : 'ach-locked'}`;
        card.innerHTML = `
            <div class="ach-icon">${ach.icon}</div>
            <div>
                <div class="ach-name">${ach.name}</div>
                <div class="ach-desc">${ach.desc}</div>
                ${ok ? '<div class="ach-badge">✓ CONQUISTADO</div>' : ''}
            </div>`;
        grid.appendChild(card);
    });
}

// ═══════════════════════════════════════════════════════════
//  NOTIFICATIONS
// ═══════════════════════════════════════════════════════════
function showNotif(icon, title, sub, extraClass = '') {
    const el = document.createElement('div');
    el.className = `game-notif ${extraClass}`;
    el.innerHTML = `
        <span class="notif-icon">${icon}</span>
        <div><div class="notif-title">${title}</div><div class="notif-sub">${sub}</div></div>`;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('notif-hiding'), 3200);
    setTimeout(() => el.remove(), 3650);
}

// ═══════════════════════════════════════════════════════════
//  HUD / PROGRESS
// ═══════════════════════════════════════════════════════════
function refreshHUD() {
    const hi = Math.max(storageGet().hi, G.score);
    document.getElementById('score').textContent     = G.score;
    document.getElementById('level').textContent     = G.level;
    document.getElementById('highscore').textContent = hi;
    document.getElementById('coins').textContent     = G.coins;

    const bar      = document.getElementById('progress-bar');
    const label    = document.getElementById('progress-label');
    const fraction = document.getElementById('progress-text');

    if (G.boss) {
        const pct = (G.boss.hp / G.boss.maxHp) * 100;
        bar.style.width      = pct + '%';
        bar.style.background = 'linear-gradient(90deg, #cc0011, #ff4455)';
        bar.style.boxShadow  = '0 0 12px rgba(255,0,34,.6)';
        label.textContent    = '👾 BOSS HP';
        fraction.textContent = `${G.boss.hp} / ${G.boss.maxHp}`;
    } else {
        const pct = Math.min(100, (G.foodInLevel / 5) * 100);
        bar.style.width      = pct + '%';
        bar.style.background = '';
        bar.style.boxShadow  = '';
        label.textContent    = 'PRÓXIMO LEVEL';
        fraction.textContent = `${G.foodInLevel} / 5`;
    }
}

// ═══════════════════════════════════════════════════════════
//  RENDERING
// ═══════════════════════════════════════════════════════════
function activeSkin() {
    return SKINS.find(s => s.id === storageGet().skin) || SKINS[0];
}

function roundRect(x, y, w, h, r) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}

function drawCell(gx, gy, color, r = 3) {
    ctx.fillStyle = color;
    roundRect(gx * CELL + 1, gy * CELL + 1, CELL - 2, CELL - 2, r);
}

function drawGame() {
    // Advance theme transition every frame (~0.025 per frame ≈ 40 frames = 0.67s)
    if (themeT < 1) themeT = Math.min(1, themeT + 0.025);
    const th = blendedTheme(themeT);

    // Background
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, W, H);

    // Grid
    ctx.strokeStyle = `rgba(${Math.round(th.gridR)},${Math.round(th.gridG)},${Math.round(th.gridB)},${th.gridA.toFixed(3)})`;
    ctx.lineWidth   = 0.5;
    for (let x = 0; x <= COLS; x++) {
        ctx.beginPath(); ctx.moveTo(x*CELL, 0); ctx.lineTo(x*CELL, H); ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
        ctx.beginPath(); ctx.moveTo(0, y*CELL); ctx.lineTo(W, y*CELL); ctx.stroke();
    }

    // Obstacles
    G.obstacles.forEach(o => {
        drawCell(o.x, o.y, th.obstBg);
        ctx.fillStyle = th.obstLine;
        ctx.fillRect(o.x*CELL+7, o.y*CELL+2, 6, CELL-4);
        ctx.fillRect(o.x*CELL+2, o.y*CELL+7, CELL-4, 6);
    });

    // Coins
    const now = Date.now();
    G.coinList.forEach(c => {
        ctx.save();
        ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 8;
        ctx.fillStyle   = '#ffd700';
        ctx.beginPath();
        ctx.arc(c.x*CELL+CELL/2, c.y*CELL+CELL/2, CELL/2-3, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle = '#7a5500';
        ctx.font = `bold ${Math.round(CELL*.5)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('¢', c.x*CELL+CELL/2, c.y*CELL+CELL/2+1);
        ctx.restore();
    });

    // Regular food
    if (G.food) {
        const p = 0.75 + 0.25 * Math.sin(now / 220);
        ctx.save();
        ctx.shadowColor = '#ff4455'; ctx.shadowBlur = 16 * p;
        drawCell(G.food.x, G.food.y, `rgba(255,68,85,${p})`);
        ctx.restore();
    }

    // Golden food
    if (G.golden) {
        const p = 0.8 + 0.2 * Math.sin(now / 160);
        ctx.save();
        ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 22 * p;
        drawCell(G.golden.x, G.golden.y, `rgba(255,215,0,${p})`, 5);
        ctx.fillStyle   = 'rgba(255,255,255,.7)';
        ctx.font        = `${Math.round(CELL*.75)}px serif`;
        ctx.textAlign   = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★', G.golden.x*CELL+CELL/2, G.golden.y*CELL+CELL/2);
        ctx.restore();
    }

    // Boss
    if (G.boss) {
        const pulse = 0.8 + 0.2 * Math.sin(now / 140);
        G.boss.body.forEach((seg, i) => {
            const scale = 1.38;
            const off   = (CELL - CELL * scale) / 2;
            ctx.save();
            ctx.shadowColor = '#dd0022';
            ctx.shadowBlur  = i === 0 ? 28 * pulse : 12;
            ctx.fillStyle   = i === 0 ? `rgba(200,0,30,${pulse})` : '#8b0018';
            ctx.beginPath();
            ctx.roundRect(seg.x*CELL + off, seg.y*CELL + off, CELL*scale, CELL*scale, 6);
            ctx.fill();
            if (i === 0) {
                // glowing eyes
                ctx.shadowBlur  = 0;
                ctx.fillStyle   = '#ffdd00';
                ctx.fillRect(seg.x*CELL+3, seg.y*CELL+4, 6, 6);
                ctx.fillRect(seg.x*CELL+11, seg.y*CELL+4, 6, 6);
                ctx.fillStyle = '#ff6600';
                ctx.fillRect(seg.x*CELL+4, seg.y*CELL+5, 4, 4);
                ctx.fillRect(seg.x*CELL+12, seg.y*CELL+5, 4, 4);
            }
            ctx.restore();
        });
        // Boss HP mini-bar on canvas (above head)
        const bHead = G.boss.body[0];
        const bx    = bHead.x * CELL;
        const by    = bHead.y * CELL - 7;
        const bw    = CELL * 2.5;
        ctx.fillStyle = '#330000';
        ctx.fillRect(bx - CELL*0.75, by, bw, 5);
        ctx.fillStyle = `rgba(220,0,34,${0.8 + 0.2 * pulse})`;
        ctx.fillRect(bx - CELL*0.75, by, bw * (G.boss.hp / G.boss.maxHp), 5);
    }

    // Enemies
    const ENEMY_COLORS = ['#ff6688','#ff8844','#dd44ff'];
    G.enemies.forEach((e, ei) => {
        const col = ENEMY_COLORS[ei % ENEMY_COLORS.length];
        e.body.forEach((seg, i) => {
            const alpha = i === 0 ? 'ff' : Math.max(0, 180 - i*22).toString(16).padStart(2,'0');
            drawCell(seg.x, seg.y, i === 0 ? col : col + alpha, i === 0 ? 5 : 3);
            if (i === 0) {
                ctx.fillStyle = '#fff';
                ctx.fillRect(seg.x*CELL+4,  seg.y*CELL+4, 4, 4);
                ctx.fillRect(seg.x*CELL+12, seg.y*CELL+4, 4, 4);
                ctx.fillStyle = '#000';
                ctx.fillRect(seg.x*CELL+5,  seg.y*CELL+5, 2, 2);
                ctx.fillRect(seg.x*CELL+13, seg.y*CELL+5, 2, 2);
            }
        });
    });

    // Snake
    const skin       = activeSkin();
    const ghostAlpha = G.ghostMs > 0 ? 0.45 : 1;

    G.snake.forEach((seg, i) => {
        ctx.save();
        ctx.globalAlpha = ghostAlpha * Math.max(0.25, 1 - i * 0.012);
        if (i === 0) {
            ctx.shadowColor = skin.body; ctx.shadowBlur = 18;
            drawCell(seg.x, seg.y, skin.head, 5);
            ctx.globalAlpha = 1;
            ctx.fillStyle   = '#fff';
            ctx.fillRect(seg.x*CELL+4,  seg.y*CELL+5, 4, 4);
            ctx.fillRect(seg.x*CELL+12, seg.y*CELL+5, 4, 4);
            ctx.fillStyle = '#000';
            ctx.fillRect(seg.x*CELL+5,  seg.y*CELL+6, 2, 2);
            ctx.fillRect(seg.x*CELL+13, seg.y*CELL+6, 2, 2);
        } else {
            drawCell(seg.x, seg.y, skin.body, 3);
        }
        ctx.restore();
    });

    // Shield ring
    if (G.shields > 0) {
        ctx.save();
        ctx.strokeStyle = '#00b4ff'; ctx.lineWidth = 2;
        ctx.shadowColor = '#00b4ff'; ctx.shadowBlur = 10;
        const h = G.snake[0];
        ctx.beginPath();
        ctx.arc(h.x*CELL+CELL/2, h.y*CELL+CELL/2, CELL*.9, 0, Math.PI*2);
        ctx.stroke();
        ctx.restore();
    }

    // Status timers
    let sy = 10;
    const sf = 'bold 11px Orbitron, monospace';
    if (G.ghostMs  > 0) { ctx.fillStyle='rgba(255,255,255,.65)'; ctx.font=sf; ctx.fillText(`👻 ${(G.ghostMs/1000).toFixed(1)}s`,  6, sy); sy+=16; }
    if (G.freezeMs > 0) { ctx.fillStyle='rgba(0,180,255,.8)';    ctx.font=sf; ctx.fillText(`❄️ ${(G.freezeMs/1000).toFixed(1)}s`, 6, sy); sy+=16; }
    if (G.doubleFood>0) { ctx.fillStyle='rgba(255,215,0,.85)';   ctx.font=sf; ctx.fillText(`✨ x${G.doubleFood}`,                 6, sy); }
}

// ═══════════════════════════════════════════════════════════
//  GAME TICK
// ═══════════════════════════════════════════════════════════
function gameTick() {
    if (inputQ.length) {
        const nd = inputQ.shift();
        if (!(nd.x === -G.dir.x && nd.y === -G.dir.y)) G.dir = nd;
    }

    const head = G.snake[0];
    let nx = head.x + G.dir.x;
    let ny = head.y + G.dir.y;

    // Wall
    if (G.ghostMs > 0) {
        nx = (nx + COLS) % COLS;
        ny = (ny + ROWS) % ROWS;
    } else if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
        return die();
    }

    // Self
    if (G.snake.some(s => s.x === nx && s.y === ny)) return die();

    // Obstacle
    if (G.obstacles.some(o => o.x === nx && o.y === ny)) {
        if (!useShield()) return die();
    }

    // Enemies
    for (const e of G.enemies) {
        if (e.body.some(b => b.x === nx && b.y === ny)) {
            if (!useShield()) return die();
            break;
        }
    }

    // Boss collision
    if (G.boss && G.boss.body.some(b => b.x === nx && b.y === ny)) {
        if (!useShield()) return die();
    }

    const newHead = { x:nx, y:ny };
    G.snake.unshift(newHead);

    let ate = false;

    // Regular food
    if (G.food && nx === G.food.x && ny === G.food.y) {
        ate = true;
        const mult = G.doubleFood > 0 ? 2 : 1;
        if (G.doubleFood > 0) G.doubleFood--;
        G.score     += 10 * G.level * mult;
        G.foodTotal++;
        if (Math.random() < 0.3) G.coins++;
        spawnFood();
        if (G.foodTotal % 3 === 0) spawnCoinIfNeeded();
        if (G.foodTotal % 4 === 0) maybeSpawnGolden();

        if (G.boss) {
            // Food damages boss during boss fight
            G.boss.hp--;
            if (G.boss.hp <= 0) defeatBoss();
        } else {
            G.foodInLevel++;
            if (G.foodInLevel >= 5) {
                G.snake.pop(); // grow here before pausing
                G.foodInLevel = 0;
                G.level++;

                // Update max level & check theme
                const ml = parseInt(localStorage.getItem('snk_maxLevel') || '0');
                if (G.level > ml) localStorage.setItem('snk_maxLevel', G.level);
                checkThemeChange(G.level);

                buildObstacles();
                buildEnemies();
                checkAchievements();
                refreshHUD();
                G.running = false;
                doLevelUp();
                return;
            }
        }
    }

    // Golden food
    if (G.golden && nx === G.golden.x && ny === G.golden.y) {
        ate = true;
        G.score  += 50 * G.level;
        G.coins  += 5;
        G.golden  = null;
        const g = parseInt(localStorage.getItem('snk_golden') || '0') + 1;
        localStorage.setItem('snk_golden', g);
        checkAchievements();
    }

    // Coins
    G.coinList = G.coinList.filter(c => {
        if (c.x === nx && c.y === ny) { G.coins++; return false; }
        return true;
    });

    if (!ate) G.snake.pop();

    applyMagnet();
    checkAchievements();
    refreshHUD();
}

// ═══════════════════════════════════════════════════════════
//  SHIELD / DIE
// ═══════════════════════════════════════════════════════════
function useShield() {
    if (G.shields <= 0) return false;
    G.shields--;
    flashEffect('rgba(0,180,255,0.25)');
    return true;
}

function die() {
    G.running = false;
    cancelAnimationFrame(rafId);

    const stor = storageGet();
    const hi   = Math.max(stor.hi, G.score);
    storageSave({ hi, bank: stor.bank + G.coins });

    document.getElementById('final-score').textContent     = G.score;
    document.getElementById('final-level').textContent     = G.level;
    document.getElementById('final-coins').textContent     = G.coins;
    document.getElementById('final-highscore').textContent = hi;
    showScreen('gameover-screen');
}

// ═══════════════════════════════════════════════════════════
//  LEVEL UP / UPGRADES
// ═══════════════════════════════════════════════════════════
function doLevelUp() {
    cancelAnimationFrame(rafId);
    flashEffect('rgba(0,255,136,0.18)');

    const pool    = [...UPGRADE_POOL];
    const choices = [];
    while (choices.length < 3 && pool.length) {
        const i = Math.floor(Math.random() * pool.length);
        choices.push(pool.splice(i, 1)[0]);
    }

    const grid = document.getElementById('upgrade-options');
    grid.innerHTML = '';
    choices.forEach(u => {
        const card = document.createElement('div');
        card.className = 'upgrade-card';
        card.innerHTML = `
            <div class="upgrade-icon">${u.icon}</div>
            <div class="upgrade-name">${u.name}</div>
            <div class="upgrade-desc">${u.desc}</div>`;
        card.addEventListener('click', () => {
            u.apply(G);
            // Spawn boss on levels that are multiples of 10
            if (G.level % 10 === 0) spawnBoss();
            G.running = true;
            showScreen('game-screen');
            startLoop();
        });
        grid.appendChild(card);
    });

    showScreen('upgrade-screen');
}

function flashEffect(color) {
    const el = document.createElement('div');
    el.className = 'levelup-flash';
    el.style.background = color;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 600);
}

// ═══════════════════════════════════════════════════════════
//  GAME LOOP
// ═══════════════════════════════════════════════════════════
function startLoop() {
    lastTs = performance.now();
    accMs  = 0;

    function loop(ts) {
        if (!G.running) return;
        const dt = ts - lastTs;
        lastTs   = ts;
        accMs   += dt;

        while (accMs >= TICK) {
            accMs -= TICK;
            if (G.ghostMs  > 0) G.ghostMs  = Math.max(0, G.ghostMs  - TICK);
            if (G.freezeMs > 0) G.freezeMs = Math.max(0, G.freezeMs - TICK);
            if (G.golden && G.goldenMs > 0) {
                G.goldenMs -= TICK;
                if (G.goldenMs <= 0) G.golden = null;
            }
            stepEnemies(TICK);
            stepBoss(TICK);
            gameTick();
            if (!G.running) return;
        }
        drawGame();
        rafId = requestAnimationFrame(loop);
    }

    rafId = requestAnimationFrame(loop);
}

function startGame() {
    cancelAnimationFrame(rafId);
    inputQ = [];
    G      = initState();

    // Reset theme to forest for new game
    activeThemeIdx = 0;
    prevThemeIdx   = 0;
    themeT         = 1;
    document.body.style.backgroundColor = THEMES[0].bodyBg;

    spawnFood();
    spawnCoinIfNeeded();
    buildObstacles();
    buildEnemies();
    refreshHUD();
    showScreen('game-screen');
    startLoop();
}

// ═══════════════════════════════════════════════════════════
//  INPUT
// ═══════════════════════════════════════════════════════════
const KEY_MAP = {
    ArrowUp:    { x:0,y:-1 }, w: { x:0,y:-1 }, W: { x:0,y:-1 },
    ArrowDown:  { x:0,y:1  }, s: { x:0,y:1  }, S: { x:0,y:1  },
    ArrowLeft:  { x:-1,y:0 }, a: { x:-1,y:0 }, A: { x:-1,y:0 },
    ArrowRight: { x:1,y:0  }, d: { x:1,y:0  }, D: { x:1,y:0  },
};

document.addEventListener('keydown', e => {
    const d = KEY_MAP[e.key];
    if (!d) return;
    e.preventDefault();
    if (inputQ.length < 2) inputQ.push(d);
});

let touchX = 0, touchY = 0;
document.addEventListener('touchstart', e => {
    touchX = e.touches[0].clientX; touchY = e.touches[0].clientY;
}, { passive: true });
document.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
    if (Math.abs(dx) > Math.abs(dy)) inputQ.push(dx > 0 ? { x:1,y:0 } : { x:-1,y:0 });
    else                              inputQ.push(dy > 0 ? { x:0,y:1 } : { x:0,y:-1 });
}, { passive: true });

// ═══════════════════════════════════════════════════════════
//  SHOP
// ═══════════════════════════════════════════════════════════
function renderShop() {
    const stor = storageGet();
    document.getElementById('shop-coins').textContent = stor.bank;

    const grid = document.getElementById('skin-grid');
    grid.innerHTML = '';

    SKINS.forEach(skin => {
        const unlocked = stor.skins.includes(skin.id);
        const selected = stor.skin === skin.id;

        const card = document.createElement('div');
        card.className = `skin-card ${selected ? 'is-selected' : ''} ${!unlocked ? 'is-locked' : ''}`;

        const pc = document.createElement('canvas');
        pc.width = 42; pc.height = 42; pc.className = 'skin-preview';
        const pc2 = pc.getContext('2d');
        pc2.fillStyle = skin.body;
        pc2.beginPath(); pc2.roundRect(2, 2, 38, 38, 6); pc2.fill();
        pc2.fillStyle = skin.head;
        pc2.beginPath(); pc2.roundRect(10, 10, 22, 22, 4); pc2.fill();

        const nameEl   = document.createElement('div');
        nameEl.className = 'skin-name';
        nameEl.textContent = skin.name;

        const priceEl  = document.createElement('div');
        priceEl.className = 'skin-price';
        priceEl.textContent = unlocked
            ? (selected ? '✓ EQUIPADO' : 'DESBLOQUEADO')
            : `🪙 ${skin.price}`;
        if (unlocked) priceEl.style.color = selected ? 'var(--accent-green)' : 'var(--text-muted)';

        const actionEl = document.createElement('div');
        actionEl.className = 'skin-status';
        actionEl.textContent = unlocked ? (selected ? '' : 'EQUIPAR') : 'COMPRAR';

        card.append(pc, nameEl, priceEl, actionEl);

        card.addEventListener('click', () => {
            const s = storageGet();
            if (!s.skins.includes(skin.id)) {
                if (s.bank < skin.price) return;
                storageSave({ bank: s.bank - skin.price, skins: [...s.skins, skin.id], skin: skin.id });
            } else {
                storageSave({ skin: skin.id });
            }
            checkAchievements(); // check "skin1" achievement
            renderShop();
        });

        grid.appendChild(card);
    });
}

// ═══════════════════════════════════════════════════════════
//  BUTTON BINDINGS
// ═══════════════════════════════════════════════════════════
document.getElementById('start-btn').addEventListener('click', startGame);

document.getElementById('shop-btn').addEventListener('click', () => {
    renderShop();
    showScreen('shop-screen');
});
document.getElementById('shop-back-btn').addEventListener('click', () => {
    showScreen('start-screen');
    updateStartScreen();
});

document.getElementById('ach-btn').addEventListener('click', () => {
    renderAchievements();
    showScreen('achievements-screen');
});
document.getElementById('ach-back-btn').addEventListener('click', () => {
    showScreen('start-screen');
    updateStartScreen();
});

document.getElementById('restart-btn').addEventListener('click', startGame);
document.getElementById('menu-btn').addEventListener('click', () => {
    showScreen('start-screen');
    updateStartScreen();
});

// ═══════════════════════════════════════════════════════════
//  BOOT
// ═══════════════════════════════════════════════════════════
function updateStartScreen() {
    document.getElementById('total-coins').textContent = storageGet().bank;
}

document.body.style.backgroundColor = THEMES[0].bodyBg;
updateStartScreen();
showScreen('start-screen');
