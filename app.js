// ─── STATE ───────────────────────────────────────────────
const DEFAULT_STATE = {
  name: '',
  weight: 0,
  goalWeight: 0,
  calorieLimit: 1800,
  freeLeft: 3,
  foodLog: [],       // [{name, kcal, protein, date}]
  weightLog: [],     // [{date, weight}]
  chatHistory: [],
  fridgeProducts: [],
  fridgeRecipes: [],
};

let S = loadState();

function loadState() {
  try {
    const saved = localStorage.getItem('slims_state');
    return saved ? { ...DEFAULT_STATE, ...JSON.parse(saved) } : { ...DEFAULT_STATE };
  } catch { return { ...DEFAULT_STATE }; }
}

function saveState() {
  localStorage.setItem('slims_state', JSON.stringify(S));
}

// ─── INIT ─────────────────────────────────────────────────
window.onload = function () {
  if (!S.name) {
    document.getElementById('onboarding').classList.remove('hidden');
  } else {
    document.getElementById('app').classList.remove('hidden');
    initApp();
  }
};

function startApp() {
  const name = document.getElementById('ob-name').value.trim();
  const weight = parseFloat(document.getElementById('ob-weight').value);
  const goal = parseFloat(document.getElementById('ob-goal').value);
  const calories = parseInt(document.getElementById('ob-calories').value) || 1800;

  if (!name || !weight || !goal) {
    alert('Заполни все поля');
    return;
  }

  S.name = name;
  S.weight = weight;
  S.goalWeight = goal;
  S.calorieLimit = calories;
  S.weightLog = [{ date: today(), weight }];
  saveState();

  document.getElementById('onboarding').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  initApp();
}

function initApp() {
  updateFreeBadge();
  updateGreeting();
  updateDashboard();
  calcCalories();
  renderChat();
  initWeightChart();
}

function today() {
  return new Date().toISOString().split('T')[0];
}

// ─── NAV ──────────────────────────────────────────────────
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('screen-' + id).classList.add('active');
  document.getElementById('tab-' + id).classList.add('active');
}

// ─── DASHBOARD ────────────────────────────────────────────
function updateGreeting() {
  const h = new Date().getHours();
  const g = h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
  document.getElementById('greeting').textContent = g + ', ' + S.name + ' 👋';
}

function updateDashboard() {
  const todayLog = S.foodLog.filter(f => f.date === today());
  const totalKcal = todayLog.reduce((s, f) => s + (f.kcal || 0), 0);
  const deficit = S.calorieLimit - totalKcal;
  const pct = Math.min(100, Math.round((totalKcal / S.calorieLimit) * 100));

  document.getElementById('cals-today').textContent = totalKcal.toLocaleString('ru');
  document.getElementById('cals-limit').textContent = '/ ' + S.calorieLimit.toLocaleString('ru');

  const bar = document.getElementById('cals-bar');
  bar.style.width = pct + '%';
  bar.className = 'progress-fill ' + (pct > 100 ? 'red' : pct > 85 ? 'amber' : 'green');

  document.getElementById('deficit-val').innerHTML =
    deficit >= 0
      ? deficit.toLocaleString('ru') + ' <small>ккал до нормы</small>'
      : Math.abs(deficit).toLocaleString('ru') + ' <small>ккал сверх нормы</small>';

  const lastWeight = S.weightLog.length ? S.weightLog[S.weightLog.length - 1].weight : null;
  document.getElementById('weight-today').textContent = lastWeight ? lastWeight : '—';

  const toGoal = lastWeight ? (lastWeight - S.goalWeight).toFixed(1) : '—';
  document.getElementById('to-goal').innerHTML = toGoal + ' <small>кг</small>';

  renderFoodList();
}

function renderFoodList() {
  const list = document.getElementById('food-list');
  const todayLog = S.foodLog.filter(f => f.date === today());
  if (!todayLog.length) {
    list.innerHTML = '<li class="food-empty">Пока ничего не добавлено</li>';
    return;
  }
  list.innerHTML = todayLog.map((f, i) => `
    <li class="food-item">
      <span>${f.name}</span>
      <span class="food-kcal">${f.kcal} ккал${f.protein ? ' · Б:' + f.protein + 'г' : ''}</span>
      <button class="food-delete" onclick="removeFood(${S.foodLog.indexOf(f)})"><i class="ti ti-x"></i></button>
    </li>
  `).join('');
}

function toggleAddFood() {
  document.getElementById('add-food-form').classList.toggle('hidden');
}

function addFood() {
  const name = document.getElementById('food-name').value.trim();
  const kcal = parseInt(document.getElementById('food-kcal').value);
  const protein = parseInt(document.getElementById('food-protein').value) || 0;
  if (!name || !kcal) return;
  S.foodLog.push({ name, kcal, protein, date: today() });
  saveState();
  document.getElementById('food-name').value = '';
  document.getElementById('food-kcal').value = '';
  document.getElementById('food-protein').value = '';
  document.getElementById('add-food-form').classList.add('hidden');
  updateDashboard();
}

function removeFood(idx) {
  S.foodLog.splice(idx, 1);
  saveState();
  updateDashboard();
}

function logWeight() {
  const val = parseFloat(document.getElementById('weight-input').value);
  if (!val) return;
  const existing = S.weightLog.findIndex(w => w.date === today());
  if (existing >= 0) S.weightLog[existing].weight = val;
  else S.weightLog.push({ date: today(), weight: val });
  saveState();
  updateDashboard();
  initWeightChart();
  document.getElementById('weight-input').value = '';
}

let weightChart = null;

function initWeightChart() {
  const ctx = document.getElementById('weightChart');
  if (!ctx) return;
  const logs = S.weightLog.slice(-14);
  const labels = logs.map(l => l.date.slice(5));
  const data = logs.map(l => l.weight);

  if (weightChart) weightChart.destroy();
  weightChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        data,
        borderColor: '#1D9E75',
        backgroundColor: 'rgba(29,158,117,0.08)',
        tension: 0.4,
        fill: true,
        pointRadius: 4,
        pointBackgroundColor: '#1D9E75',
      }]
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        y: { grid: { color: 'rgba(128,128,128,0.1)' }, ticks: { font: { size: 11 } } },
        x: { grid: { display: false }, ticks: { font: { size: 11 } } }
      }
    }
  });
}

// ─── CHAT ─────────────────────────────────────────────────
function renderChat() {
  const container = document.getElementById('chat-messages');
  container.innerHTML = '';
  const welcome = document.createElement('div');
  welcome.className = 'msg ai';
  welcome.textContent = 'Привет, ' + S.name + '! Я твой ИИ-диетолог. Спрашивай про питание, рецепты, дефицит — отвечу по делу.';
  container.appendChild(welcome);
  S.chatHistory.forEach(m => addMsgDOM(m.content, m.role));
}

function addMsgDOM(text, role) {
  const container = document.getElementById('chat-messages');
  const div = document.createElement('div');
  div.className = 'msg ' + (role === 'user' ? 'user' : 'ai');
  div.textContent = text;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  return div;
}

async function sendMsg() {
  const input = document.getElementById('chat-input');
  const q = input.value.trim();
  if (!q) return;

  if (S.freeLeft <= 0) { showPaywall(); return; }

  input.value = '';
  S.freeLeft--;
  updateFreeBadge();

  addMsgDOM(q, 'user');
  S.chatHistory.push({ role: 'user', content: q });

  const loading = addMsgDOM('Думаю...', 'ai');
  loading.classList.add('loading');

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1000,
        system: `Ты опытный диетолог и нутрициолог. Пользователь: ${S.name}, вес: ${S.weight} кг, цель: ${S.goalWeight} кг, норма калорий: ${S.calorieLimit} ккал/день. Отвечай коротко, по делу, дружелюбно. Сразу к сути без вступлений. Максимум 150 слов.`,
        messages: S.chatHistory
      })
    });
    const data = await res.json();
    const reply = data.content?.[0]?.text || 'Не удалось получить ответ.';
    loading.classList.remove('loading');
    loading.textContent = reply;
    S.chatHistory.push({ role: 'assistant', content: reply });
    saveState();
  } catch {
    loading.classList.remove('loading');
    loading.textContent = 'Ошибка соединения. Попробуй ещё раз.';
    S.freeLeft++;
    updateFreeBadge();
  }
}

function askQuick(q) {
  document.getElementById('chat-input').value = q;
  sendMsg();
}

// ─── FRIDGE ───────────────────────────────────────────────
let currentFile = null;

function onFileChange(e) {
  const file = e.target.files[0];
  if (!file) return;
  currentFile = file;
  const img = document.getElementById('preview-img');
  img.src = URL.createObjectURL(file);
  img.classList.remove('hidden');
  document.getElementById('btn-analyze').classList.remove('hidden');
}

function setFridgeStep(n) {
  for (let i = 1; i <= 3; i++) {
    const el = document.getElementById('step' + i);
    if (i < n) { el.className = 'step-done'; el.querySelector('i').className = 'ti ti-check'; }
    else if (i === n) { el.className = 'step-active'; el.querySelector('i').className = 'ti ti-loader'; }
    else { el.className = ''; el.querySelector('i').className = 'ti ti-circle'; }
  }
}

async function analyzePhoto() {
  if (!currentFile) return;
  if (S.freeLeft <= 0) { showPaywall(); return; }

  document.getElementById('fridge-upload-card').classList.add('hidden');
  document.getElementById('fridge-loading').classList.remove('hidden');
  setFridgeStep(1);

  const base64 = await fileToBase64(currentFile);
  const mediaType = currentFile.type || 'image/jpeg';

  try {
    S.freeLeft--;
    updateFreeBadge();
    setFridgeStep(2);

    const r1 = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1000,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
            { type: 'text', text: 'Посмотри на фото холодильника. Определи все видимые продукты питания. Для каждого укажи КБЖУ на 100г. Отвечай ТОЛЬКО JSON массивом без пояснений: [{"name":"Куриная грудка","kcal":165,"protein":31,"fat":4,"carbs":0}]. Только JSON.' }
          ]
        }]
      })
    });
    const d1 = await r1.json();
    let t1 = (d1.content?.[0]?.text || '[]').replace(/```json|```/g, '').trim();
    S.fridgeProducts = JSON.parse(t1);

    setFridgeStep(3);
    const names = S.fridgeProducts.map(p => p.name).join(', ');

    const r2 = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1000,
        messages: [{
          role: 'user',
          content: `Из этих продуктов: ${names} — придумай 4 рецепта для похудения на дефиците калорий. ТОЛЬКО JSON: [{"name":"Название","kcal":320,"protein":35,"fat":8,"carbs":22,"time":"25 мин"}]. Только JSON.`
        }]
      })
    });
    const d2 = await r2.json();
    let t2 = (d2.content?.[0]?.text || '[]').replace(/```json|```/g, '').trim();
    S.fridgeRecipes = JSON.parse(t2);
    saveState();

    renderFridgeResult();
  } catch {
    document.getElementById('fridge-loading').classList.add('hidden');
    document.getElementById('fridge-upload-card').classList.remove('hidden');
    alert('Ошибка анализа. Попробуй ещё раз.');
    S.freeLeft++;
    updateFreeBadge();
  }
}

function renderFridgeResult() {
  document.getElementById('fridge-loading').classList.add('hidden');
  document.getElementById('fridge-result').classList.remove('hidden');

  const list = document.getElementById('product-list');
  list.innerHTML = S.fridgeProducts.length
    ? S.fridgeProducts.map(p => `
        <li class="product-item">
          <span class="pname">${p.name}</span>
          <span class="pnum">${p.kcal}</span>
          <span class="pnum">${p.protein}</span>
          <span class="pnum">${p.fat}</span>
          <span class="pnum">${p.carbs}</span>
        </li>`).join('')
    : '<li style="padding:1rem;text-align:center;font-size:14px;color:#999">Продукты не распознаны — попробуй более чёткое фото</li>';

  const grid = document.getElementById('recipe-grid');
  grid.innerHTML = S.fridgeRecipes.map(r => `
    <div class="recipe-card" onclick="openRecipe('${r.name.replace(/'/g,"\\'")}')">
      <h4>${r.name}</h4>
      <p>${r.kcal} ккал · Б:${r.protein}г · Ж:${r.fat}г · У:${r.carbs}г</p>
      <p class="rtime"><i class="ti ti-clock"></i> ${r.time}</p>
    </div>`).join('');
}

function openRecipe(name) {
  document.getElementById('chat-input').value = `Дай подробный рецепт "${name}" для похудения: ингредиенты с граммовками и пошаговое приготовление`;
  show('ai');
  sendMsg();
}

function askFromFridge() {
  const names = S.fridgeProducts.map(p => p.name).join(', ');
  document.getElementById('chat-input').value = `У меня в холодильнике: ${names}. Что лучше приготовить на ужин в дефицит?`;
  show('ai');
  sendMsg();
}

function resetFridge() {
  currentFile = null;
  S.fridgeProducts = [];
  S.fridgeRecipes = [];
  saveState();
  document.getElementById('preview-img').classList.add('hidden');
  document.getElementById('preview-img').src = '';
  document.getElementById('file-input').value = '';
  document.getElementById('btn-analyze').classList.add('hidden');
  document.getElementById('fridge-result').classList.add('hidden');
  document.getElementById('fridge-loading').classList.add('hidden');
  document.getElementById('fridge-upload-card').classList.remove('hidden');
}

function fileToBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result.split(',')[1]);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

// ─── CALCULATOR ───────────────────────────────────────────
function calcCalories() {
  const w = parseFloat(document.getElementById('calc-weight')?.value) || S.weight || 80;
  const h = parseFloat(document.getElementById('calc-height')?.value) || 175;
  const a = parseInt(document.getElementById('calc-age')?.value) || 25;
  const sex = document.getElementById('calc-sex')?.value || 'm';
  const act = parseFloat(document.getElementById('calc-activity')?.value) || 1.55;

  const bmr = sex === 'm'
    ? 10 * w + 6.25 * h - 5 * a + 5
    : 10 * w + 6.25 * h - 5 * a - 161;

  const maintain = Math.round(bmr * act);
  if (document.getElementById('res-maintain')) {
    document.getElementById('res-maintain').textContent = maintain.toLocaleString('ru');
    document.getElementById('res-mild').textContent = (maintain - 300).toLocaleString('ru');
    document.getElementById('res-mod').textContent = (maintain - 500).toLocaleString('ru');
  }
}

function applyCalories() {
  const mod = parseInt(document.getElementById('res-mod').textContent.replace(/\s/g, ''));
  if (!mod) return;
  S.calorieLimit = mod;
  saveState();
  updateDashboard();
  show('dashboard');
  alert('Норма установлена: ' + mod.toLocaleString('ru') + ' ккал/день');
}

// ─── PAYWALL ──────────────────────────────────────────────
function updateFreeBadge() {
  const badge = document.getElementById('free-badge');
  if (!badge) return;
  if (S.freeLeft > 1) {
    badge.textContent = S.freeLeft + ' запроса бесплатно';
    badge.className = 'free-badge';
  } else if (S.freeLeft === 1) {
    badge.textContent = '1 запрос остался';
    badge.className = 'free-badge low';
  } else {
    badge.textContent = 'Подписка нужна';
    badge.className = 'free-badge out';
  }
}

function showPaywall() {
  document.getElementById('paywall-overlay').classList.remove('hidden');
}

function closePaywall() {
  document.getElementById('paywall-overlay').classList.add('hidden');
}

function resetApp() {
  if (confirm('Сбросить все данные?')) {
    localStorage.removeItem('slims_state');
    location.reload();
  }
}
