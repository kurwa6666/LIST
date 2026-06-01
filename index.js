const express = require('express');
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'users.db');

app.use(express.urlencoded({ extended: false }));

// ── DATABASE ──────────────────────────────────────────────
let db;

async function initDb() {
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_FILE)) {
    db = new SQL.Database(fs.readFileSync(DB_FILE));
  } else {
    db = new SQL.Database();
  }
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL
    )
  `);
  saveDb();
}

function saveDb() {
  fs.writeFileSync(DB_FILE, Buffer.from(db.export()));
}

function getUsers() {
  const result = db.exec('SELECT id, name FROM users ORDER BY id DESC');
  if (!result.length) return [];
  const [{ columns, values }] = result;
  return values.map(row => {
    const obj = {};
    columns.forEach((col, i) => { obj[col] = row[i]; });
    return obj;
  });
}

function addUser(name) {
  db.run('INSERT INTO users (name) VALUES (?)', [name]);
  saveDb();
}

function deleteUser(id) {
  db.run('DELETE FROM users WHERE id = ?', [id]);
  saveDb();
}

// ── HELPERS ───────────────────────────────────────────────
function avatarGradient(name) {
  const gradients = [
    'linear-gradient(135deg,#7c3aed,#2563eb)',
    'linear-gradient(135deg,#db2777,#7c3aed)',
    'linear-gradient(135deg,#059669,#2563eb)',
    'linear-gradient(135deg,#d97706,#db2777)',
    'linear-gradient(135deg,#0891b2,#7c3aed)',
    'linear-gradient(135deg,#65a30d,#0891b2)',
  ];
  let code = 0;
  for (let i = 0; i < name.length; i++) code += name.charCodeAt(i);
  return gradients[code % gradients.length];
}

// ── ROUTES ────────────────────────────────────────────────
app.get('/', (req, res) => {
  const users = getUsers();
  const total = users.length;
  const latest = users[0]?.name ?? null;
  const today = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  const added = req.query.added ?? '';

  const listItems = users.map((u, i) => `
    <li class="user-item" style="animation-delay:${i * 0.06}s" id="item-${u.id}">
      <div class="user-avatar" style="background:${avatarGradient(u.name)}">${u.name.charAt(0).toUpperCase()}</div>
      <div class="user-info">
        <span class="user-name">${u.name}</span>
        <span class="user-meta">ID: ${u.id}</span>
      </div>
      <form method="POST" action="/delete/${u.id}" class="delete-form" onsubmit="return animateDelete(this,${u.id})">
        <button type="submit" class="delete-btn" title="Удалить">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
            <path d="M10 11v6M14 11v6M9 6V4h6v2"/>
          </svg>
        </button>
      </form>
    </li>`).join('');

  res.send(`<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>UserBase — Система учёта пользователей</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root { --purple: #7c3aed; --blue: #2563eb; --pink: #db2777; }

    body {
      font-family: 'Segoe UI', system-ui, sans-serif;
      min-height: 100vh;
      background: #050510;
      color: #fff;
      overflow-x: hidden;
      padding-bottom: 80px;
    }

    #bg { position: fixed; inset: 0; z-index: 0; pointer-events: none; }

    .orb {
      position: fixed; border-radius: 50%;
      filter: blur(80px); opacity: 0.35; pointer-events: none; z-index: 0;
      animation: orbFloat 8s ease-in-out infinite;
    }
    .orb1 { width:500px; height:500px; background:var(--purple); top:-120px; left:-120px; animation-delay:0s; }
    .orb2 { width:400px; height:400px; background:var(--blue);   bottom:-100px; right:-80px; animation-delay:-3s; }
    .orb3 { width:300px; height:300px; background:var(--pink);   top:40%; left:60%; animation-delay:-5s; }
    @keyframes orbFloat {
      0%,100% { transform: translate(0,0) scale(1); }
      33%      { transform: translate(30px,-30px) scale(1.05); }
      66%      { transform: translate(-20px,20px) scale(0.95); }
    }

    .container { position: relative; z-index: 1; max-width: 640px; margin: 0 auto; padding: 40px 16px; }

    header { text-align: center; margin-bottom: 40px; animation: fadeDown .7s ease both; }
    .brand {
      display: inline-flex; align-items: center; gap: 10px;
      background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1);
      border-radius: 50px; padding: 6px 18px; margin-bottom: 20px;
      font-size: 12px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase;
      color: rgba(255,255,255,0.5);
    }
    .brand-dot { width:7px; height:7px; border-radius:50%; background:#4ade80; animation: blink 1.5s infinite; display:inline-block; }
    @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.2} }

    h1 {
      font-size: clamp(26px,5vw,38px); font-weight: 800; line-height: 1.15;
      background: linear-gradient(135deg,#c4b5fd 0%,#60a5fa 50%,#f0abfc 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
      background-size: 200% auto; animation: shimmer 4s linear infinite;
    }
    @keyframes shimmer { 0%{background-position:0% center} 100%{background-position:200% center} }
    .tagline { color: rgba(255,255,255,0.4); font-size: 14px; margin-top: 8px; }
    .date-badge {
      display: inline-block; margin-top: 14px;
      background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
      border-radius: 8px; padding: 4px 14px; font-size: 12px; color: rgba(255,255,255,0.4);
    }

    .stats { display: grid; grid-template-columns: repeat(3,1fr); gap: 14px; margin-bottom: 28px; animation: fadeUp .7s .15s ease both; }
    .stat-card {
      background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.09);
      border-radius: 20px; padding: 20px 14px; text-align: center;
      backdrop-filter: blur(20px); position: relative; overflow: hidden;
      transition: transform .2s, box-shadow .2s; cursor: default;
    }
    .stat-card::before {
      content:''; position:absolute; inset:0;
      background: linear-gradient(135deg,rgba(124,58,237,.15),transparent);
      opacity:0; transition: opacity .3s;
    }
    .stat-card:hover { transform: translateY(-4px); box-shadow: 0 12px 40px rgba(0,0,0,.4); }
    .stat-card:hover::before { opacity:1; }
    .stat-icon { font-size:22px; margin-bottom:8px; display:block; }
    .stat-value {
      font-size:34px; font-weight:900; display:block; line-height:1;
      background: linear-gradient(135deg,#a78bfa,#60a5fa);
      -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text;
    }
    .stat-label { font-size:10px; color:rgba(255,255,255,.4); text-transform:uppercase; letter-spacing:.07em; margin-top:6px; display:block; }
    .stat-latest { font-size:13px; font-weight:700; color:#c4b5fd; display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }

    .form-card {
      background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
      border-radius: 24px; padding: 28px; margin-bottom: 24px;
      backdrop-filter: blur(20px); animation: fadeUp .7s .25s ease both;
      position: relative; overflow: hidden;
    }
    .form-card::after {
      content:''; position:absolute; top:0; left:0; right:0; height:1px;
      background: linear-gradient(90deg,transparent,rgba(167,139,250,.5),transparent);
    }
    .section-label { font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.1em; color:rgba(255,255,255,.35); margin-bottom:16px; }
    .form-row { display:flex; gap:10px; }
    input[type="text"] {
      flex:1; padding:13px 18px; font-size:15px;
      background: rgba(255,255,255,.07); border: 1.5px solid rgba(255,255,255,.1);
      border-radius:14px; color:#fff; outline:none;
      transition: border-color .2s, box-shadow .2s, background .2s;
    }
    input[type="text"]::placeholder { color:rgba(255,255,255,.25); }
    input[type="text"]:focus { border-color:#a78bfa; box-shadow:0 0 0 4px rgba(167,139,250,.18); background:rgba(255,255,255,.1); }
    .add-btn {
      padding:13px 26px; font-size:15px; font-weight:700;
      background: linear-gradient(135deg,#7c3aed,#2563eb);
      color:#fff; border:none; border-radius:14px; cursor:pointer;
      white-space:nowrap; position:relative; overflow:hidden;
      transition: transform .15s, box-shadow .2s;
    }
    .add-btn::before { content:''; position:absolute; inset:0; background:linear-gradient(135deg,rgba(255,255,255,.2),transparent); opacity:0; transition:opacity .2s; }
    .add-btn:hover { transform:translateY(-2px); box-shadow:0 8px 24px rgba(124,58,237,.5); }
    .add-btn:hover::before { opacity:1; }
    .add-btn:active { transform:scale(.96); }

    .toast {
      position:fixed; bottom:52px; left:50%; transform:translateX(-50%) translateY(20px);
      background:linear-gradient(135deg,#7c3aed,#2563eb);
      color:#fff; padding:10px 24px; border-radius:50px;
      font-size:14px; font-weight:600; box-shadow:0 8px 32px rgba(124,58,237,.5);
      animation:toastIn .4s ease forwards; z-index:100; white-space:nowrap;
    }
    @keyframes toastIn { from{opacity:0;transform:translateX(-50%) translateY(20px)} to{opacity:1;transform:translateX(-50%) translateY(0)} }

    .list-card {
      background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.09);
      border-radius: 24px; padding: 28px;
      backdrop-filter: blur(20px); animation: fadeUp .7s .35s ease both;
      position: relative; overflow: hidden;
    }
    .list-card::after {
      content:''; position:absolute; top:0; left:0; right:0; height:1px;
      background:linear-gradient(90deg,transparent,rgba(96,165,250,.5),transparent);
    }
    .list-header-row { display:flex; align-items:center; justify-content:space-between; margin-bottom:18px; }
    .list-count {
      display:inline-flex; align-items:center; gap:6px;
      background:rgba(124,58,237,.2); border:1px solid rgba(124,58,237,.4);
      border-radius:50px; padding:3px 12px; font-size:12px; color:#c4b5fd; font-weight:600;
    }
    ul { list-style:none; display:flex; flex-direction:column; gap:4px; }
    .user-item {
      display:flex; align-items:center; gap:14px; padding:12px 14px;
      border-radius:14px; transition:background .15s, transform .15s;
      animation:slideIn .4s ease both;
    }
    .user-item:hover { background:rgba(255,255,255,.06); transform:translateX(4px); }
    .user-item.removing { animation:removeOut .35s ease forwards; }
    .user-avatar {
      width:40px; height:40px; border-radius:12px;
      display:flex; align-items:center; justify-content:center;
      font-weight:800; font-size:17px; flex-shrink:0;
      box-shadow:0 4px 12px rgba(0,0,0,.3);
    }
    .user-info { flex:1; min-width:0; }
    .user-name { display:block; font-size:15px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .user-meta { display:block; font-size:11px; color:rgba(255,255,255,.3); margin-top:2px; }
    .delete-form { margin:0; }
    .delete-btn {
      width:34px; height:34px; border-radius:10px;
      background:rgba(239,68,68,0); border:1px solid rgba(239,68,68,0);
      color:rgba(255,255,255,.2); cursor:pointer;
      display:flex; align-items:center; justify-content:center;
      transition:all .2s; flex-shrink:0; padding:0;
    }
    .user-item:hover .delete-btn { background:rgba(239,68,68,.12); border-color:rgba(239,68,68,.3); color:#f87171; }
    .delete-btn:hover { background:rgba(239,68,68,.25)!important; border-color:rgba(239,68,68,.6)!important; color:#ef4444!important; transform:scale(1.1) rotate(5deg); }
    .delete-btn:active { transform:scale(.92); }

    .empty-state { text-align:center; padding:48px 0; }
    .empty-icon { font-size:52px; margin-bottom:12px; animation:float 3s ease-in-out infinite; }
    .empty-text { color:rgba(255,255,255,.3); font-size:15px; line-height:1.6; }
    @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }

    .footer-cover {
      position:fixed; bottom:0; right:0; width:170px; height:42px;
      background:linear-gradient(135deg,#050510,#100c30);
      border-top-left-radius:14px; z-index:9999;
      display:flex; align-items:center; justify-content:center;
      gap:6px; font-size:11px; color:rgba(255,255,255,.25);
      border-top:1px solid rgba(255,255,255,.06);
      border-left:1px solid rgba(255,255,255,.06);
    }
    .footer-dot { width:6px; height:6px; border-radius:50%; background:var(--purple); animation:blink 2s infinite; display:inline-block; }

    @keyframes fadeDown { from{opacity:0;transform:translateY(-24px)} to{opacity:1;transform:translateY(0)} }
    @keyframes fadeUp   { from{opacity:0;transform:translateY(24px)}  to{opacity:1;transform:translateY(0)} }
    @keyframes slideIn  { from{opacity:0;transform:translateX(-16px)} to{opacity:1;transform:translateX(0)} }
    @keyframes removeOut {
      0%   { opacity:1; transform:translateX(0) scale(1); max-height:70px; padding:12px 14px; }
      60%  { opacity:0; transform:translateX(60px) scale(.9); }
      100% { opacity:0; max-height:0; padding:0; margin:0; border:0; }
    }
  </style>
</head>
<body>

<canvas id="bg"></canvas>
<div class="orb orb1"></div>
<div class="orb orb2"></div>
<div class="orb orb3"></div>

<div class="container">
  <header>
    <div class="brand"><span class="brand-dot"></span> UserBase v1.0 — онлайн</div>
    <h1>Система учёта<br>пользователей</h1>
    <p class="tagline">Управление базой данных · SQLite · Node.js · Express</p>
    <span class="date-badge">📅 ${today}</span>
  </header>

  <div class="stats">
    <div class="stat-card">
      <span class="stat-icon">📊</span>
      <span class="stat-value" data-count="${total}">0</span>
      <span class="stat-label">Записей в БД</span>
    </div>
    <div class="stat-card">
      <span class="stat-icon">⚡</span>
      <span class="stat-value" data-count="${total > 0 ? Math.max(1, Math.ceil(total / 3)) : 0}">0</span>
      <span class="stat-label">Активных</span>
    </div>
    <div class="stat-card">
      <span class="stat-icon">🏆</span>
      <span class="stat-latest">${latest ?? '—'}</span>
      <span class="stat-label">Последний</span>
    </div>
  </div>

  <div class="form-card">
    <p class="section-label">✦ Добавить запись</p>
    <form method="POST" action="/add" class="form-row" onsubmit="onAdd()">
      <input type="text" name="name" placeholder="Введите имя пользователя…" required autocomplete="off">
      <button type="submit" class="add-btn">+ Добавить</button>
    </form>
  </div>

  <div class="list-card">
    <div class="list-header-row">
      <p class="section-label" style="margin:0">✦ База данных</p>
      <span class="list-count">🗃️ ${total} записей</span>
    </div>
    ${users.length > 0
      ? `<ul>${listItems}</ul>`
      : `<div class="empty-state">
           <div class="empty-icon">🌌</div>
           <p class="empty-text">База данных пуста.<br>Добавьте первого пользователя!</p>
         </div>`
    }
  </div>
</div>

${added ? `<div class="toast">✓ Пользователь «${added}» добавлен</div>` : ''}

<div class="footer-cover">
  <span class="footer-dot"></span> UserBase · 2026
</div>

<script>
// Частицы на фоне
(function(){
  const canvas = document.getElementById('bg');
  const ctx = canvas.getContext('2d');
  let W, H;
  const particles = [];

  function resize(){ W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
  resize();
  window.addEventListener('resize', resize);

  for(let i = 0; i < 90; i++){
    particles.push({ x:Math.random()*1920, y:Math.random()*1080, r:Math.random()*1.6+0.4, dx:(Math.random()-.5)*.3, dy:(Math.random()-.5)*.3, o:Math.random()*.6+.1 });
  }

  function draw(){
    ctx.clearRect(0,0,W,H);
    particles.forEach(p => {
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
      ctx.fillStyle = 'rgba(200,180,255,'+p.o+')'; ctx.fill();
      p.x += p.dx; p.y += p.dy;
      if(p.x<0||p.x>W) p.dx*=-1;
      if(p.y<0||p.y>H) p.dy*=-1;
    });
    requestAnimationFrame(draw);
  }
  draw();
})();

// Анимированные счётчики
document.querySelectorAll('.stat-value[data-count]').forEach(el => {
  const target = parseInt(el.dataset.count);
  if(!target){ el.textContent='0'; return; }
  let cur = 0;
  const step = Math.ceil(target/30);
  const id = setInterval(() => {
    cur = Math.min(cur+step, target);
    el.textContent = cur;
    if(cur>=target) clearInterval(id);
  }, 35);
});

// Удаление с анимацией
function animateDelete(form, id){
  const item = document.getElementById('item-'+id);
  if(item){ item.classList.add('removing'); setTimeout(()=>form.submit(), 330); return false; }
  return true;
}

// Кнопка добавить
function onAdd(){
  const btn = document.querySelector('.add-btn');
  btn.style.transform = 'scale(.95)';
  setTimeout(() => btn.style.transform='', 150);
}

// Авто-скрытие тоста
const toast = document.querySelector('.toast');
if(toast) setTimeout(() => { toast.style.transition='opacity .5s'; toast.style.opacity='0'; setTimeout(()=>toast.remove(),500); }, 3000);
</script>
</body>
</html>`);
});

app.post('/add', (req, res) => {
  const name = (req.body.name || '').trim();
  if (name) addUser(name);
  res.redirect('/?added=' + encodeURIComponent(name));
});

app.post('/delete/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!isNaN(id)) deleteUser(id);
  res.redirect('/');
});

// ── START ─────────────────────────────────────────────────
initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`Сервер запущен: http://localhost:${PORT}`);
  });
});
