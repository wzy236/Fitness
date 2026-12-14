// ── Exercise Library ──
const EXERCISES = {
  '胸部':    ['杠铃平板卧推','杠铃上斜卧推','哑铃平板卧推','哑铃上斜卧推','哑铃飞鸟','绳索夹胸','俯卧撑','窄距俯卧撑'],
  '背部':    ['引体向上','高位下拉','坐姿划船','单臂哑铃划船','T杆划船','杠铃硬拉','绳索直臂下压','绳索面拉'],
  '肩部':    ['杠铃推举','哑铃肩推','哑铃侧平举','哑铃前平举','反向飞鸟','绳索侧平举','阿诺德推举'],
  '三头肌':  ['绳索下压','仰卧臂屈伸','绳索过头臂屈伸','窄距卧推','双杠臂屈伸'],
  '二头肌':  ['杠铃弯举','哑铃弯举','锤式弯举','集中弯举','绳索弯举','反握弯举'],
  '腿部':    ['杠铃深蹲','腿举','哈克深蹲','保加利亚分腿蹲','前蹲','箱式深蹲','腿屈伸'],
  '腘绳/臀': ['罗马尼亚硬拉','腿弯举','直腿硬拉','臀桥','山羊挺身','跪姿后踢腿'],
  '小腿':    ['站姿提踵','坐姿提踵'],
  '核心':    ['平板支撑','卷腹','俄罗斯转体','悬挂举腿','死虫式','鸟狗式','腹轮'],
  '有氧':    ['跑步机','固定单车','椭圆机','划船机','跳绳']
};

// ── State ──
let selectedExercises   = [];
let currentPickerCat    = Object.keys(EXERCISES)[0];
let currentFilter       = 'all';
let pickerContext        = 'log'; // 'log' | 'edit' | 'plan'
let editingExercises    = [];
let editState           = null;   // { type, id }
let planEditorExercises = [];
let _dSrc = null; // drag source: {type:'ex'|'set', ei, si?}
let foodLibrary  = [];   // food items from DB/localStorage
let nutFoodItems = [];   // foods added to current nutrition log session
let _editingFoodId = null;
let _selectedFood  = null; // food selected from dropdown in nutrition picker
let todayNutrition   = [];
let editNutFoodItems = [];
let _editSelectedFood = null;
let mealPreps = [];
let _editingMealPrepId = null;
let containers = [];
let recipes = [];
let _editingCookId = null;

// ── Supabase API ──
function sbConfig() {
  const cfg = window.SITE_CONFIG || {};
  return {
    url: cfg.sbUrl || localStorage.getItem('sbUrl') || '',
    key: cfg.sbKey || localStorage.getItem('sbKey') || ''
  };
}
function sbHeaders(extra = {}) {
  const { key } = sbConfig();
  return { 'apikey': key, 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json', ...extra };
}
async function sbGet(table, params = '') {
  const { url } = sbConfig();
  const res = await fetch(`${url}/rest/v1/${table}?${params}`, { headers: sbHeaders() });
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.message || `${res.status}`); }
  return res.json();
}
async function sbPost(table, body) {
  const { url } = sbConfig();
  const res = await fetch(`${url}/rest/v1/${table}`, {
    method: 'POST',
    headers: sbHeaders({ 'Prefer': 'return=minimal' }),
    body: JSON.stringify(body)
  });
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.message || `${res.status}`); }
}
async function sbPatch(table, id, body) {
  const { url } = sbConfig();
  const res = await fetch(`${url}/rest/v1/${table}?id=eq.${id}`, {
    method: 'PATCH',
    headers: sbHeaders({ 'Prefer': 'return=minimal' }),
    body: JSON.stringify(body)
  });
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.message || `${res.status}`); }
}
async function sbDelete(table, id) {
  const { url } = sbConfig();
  const res = await fetch(`${url}/rest/v1/${table}?id=eq.${id}`, {
    method: 'DELETE', headers: sbHeaders()
  });
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.message || `${res.status}`); }
}
async function sbPostReturn(table, body) {
  const { url } = sbConfig();
  const res = await fetch(`${url}/rest/v1/${table}`, {
    method: 'POST',
    headers: sbHeaders({ 'Prefer': 'return=representation' }),
    body: JSON.stringify(body)
  });
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.message || `${res.status}`); }
  return res.json();
}
async function sbDeleteWhere(table, params) {
  const { url } = sbConfig();
  const res = await fetch(`${url}/rest/v1/${table}?${params}`, {
    method: 'DELETE', headers: sbHeaders()
  });
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.message || `${res.status}`); }
}

// ── Init ──
document.addEventListener('DOMContentLoaded', () => {
  setTodayDates();
  updateHeaderDate();
  checkConfig();
  _initTouchDrag();
  plansCache = getPlans();
  renderPickerCategories();
  loadFoodLibrary();
  loadMealPreps();
  document.getElementById('ci-start').value = localStorage.getItem('checkin_start') || '';
  const { url, key } = sbConfig();
  if (url) document.getElementById('sb-url').value = url;
  if (key) document.getElementById('sb-key').value = key;
  const ghToken = localStorage.getItem('ghToken');
  if (ghToken) document.getElementById('gh-token').value = ghToken;
  pvRender();
  document.addEventListener('click', e => {
    if (!e.target.closest('.food-search-wrap')) {
      const dd = document.getElementById('food-search-dropdown');
      if (dd) dd.style.display = 'none';
    }
  });
});

function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function setTodayDates() {
  const iso = localDate();
  document.getElementById('log-date').value = iso;
  document.getElementById('nut-date').value = iso;
  document.getElementById('body-date').value = iso;
  const now = new Date();
  const hhmm = now.toTimeString().slice(0, 5);
  document.getElementById('body-time').value = hhmm;
}
function updateHeaderDate() {
  document.getElementById('header-date').textContent =
    new Date().toLocaleDateString('zh-CN', { month:'long', day:'numeric', weekday:'short' });
}
function checkConfig() {
  const { url, key } = sbConfig();
  document.getElementById('no-config-banner').classList.toggle('show', !url || !key);
}

// ── Tab / Sub-tab Switching ──
function switchTab(name) {
  document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('tab-' + name).classList.add('active');
  document.querySelector(`[data-tab="${name}"]`).classList.add('active');
  if (name === 'nutrition') loadTodayNutrition();
  if (name === 'checkin')   openCheckin();
}
function switchSubTab(name) {
  const activeTab = document.querySelector('.tab-section.active');
  activeTab.querySelectorAll('.sub-tab').forEach(b => b.classList.remove('active'));
  activeTab.querySelectorAll('.sub-section').forEach(s => s.classList.remove('active'));
  activeTab.querySelector(`[data-sub="${name}"]`).classList.add('active');
  document.getElementById('sub-' + name).classList.add('active');
  if (name === 'n-foods')   loadFoodLibrary();
  if (name === 'n-record')  loadTodayNutrition();
  if (name === 'w-history') loadHistoryType('workout');
  if (name === 'n-history') loadHistoryType('nutrition');
  if (name === 'b-history') loadHistoryType('body');
  if (name === 'w-plans')   { showPlanList(); renderPlanList(); }
}

// ── Today Nutrition ──
async function loadTodayNutrition() {
  const { url, key } = sbConfig();
  if (!url || !key) return;
  const dateEl = document.getElementById('nut-date');
  const date = (dateEl && dateEl.value) || localDate();
  updateSkipBtnState();
  try {
    const data = await sbGet('nutrition_logs', `select=*&date=eq.${date}&order=created_at.asc`);
    todayNutrition = data;
    const ids = new Set(data.map(r => r.id));
    cachedHistory.nutrition = [
      ...data,
      ...(cachedHistory.nutrition || []).filter(r => !ids.has(r.id))
    ];
    renderTodayNutrition();
  } catch(e) { /* silent */ }
}

function renderTodayNutrition() {
  const container = document.getElementById('today-nutrition-summary');
  if (!container) return;
  const realRecords = todayNutrition.filter(r => !_isSkippedRecord(r));
  if (!realRecords.length) { container.style.display = 'none'; return; }
  container.style.display = '';
  let tp = 0, tc = 0, tf = 0, tk = 0;
  const entries = realRecords.map(r => {
    tp += +r.protein; tc += +r.carbs; tf += +r.fat; tk += +r.calories;
    const timeStr = new Date(r.created_at).toLocaleTimeString('zh-CN', {hour:'2-digit', minute:'2-digit'});
    const foods = Array.isArray(r.food_items) && r.food_items.length
      ? `<div class="today-food-tags">${r.food_items.map(fi => `<span class="today-food-tag">${fi.name} ${_foodAmount(fi)}</span>`).join('')}</div>`
      : '';
    return `<div class="today-nut-entry">
      <div class="today-nut-meta">
        <span class="today-nut-time">${timeStr}</span>
        <span class="today-nut-macros">🔥${r.calories}kcal &middot; 蛋${r.protein}g &middot; 碳${r.carbs}g &middot; 脂${r.fat}g</span>
        <span class="today-nut-actions">${actionBtns('nutrition', r.id)}</span>
      </div>
      ${foods}
      ${r.notes ? `<div class="today-nut-notes">${r.notes}</div>` : ''}
    </div>`;
  }).join('');
  tp = Math.round(tp*10)/10; tc = Math.round(tc*10)/10; tf = Math.round(tf*10)/10;
  container.innerHTML = `
    <div class="today-nut-header"><span class="field-label" style="font-size:.78rem;margin-bottom:0">今日营养记录</span></div>
    ${entries}
    <div class="today-nut-total">
      <span class="today-nut-total-label">今日合计</span>
      <span class="today-nut-pill k">🔥 ${tk} kcal</span>
      <span class="today-nut-pill p">蛋白 ${tp}g</span>
      <span class="today-nut-pill c">碳水 ${tc}g</span>
      <span class="today-nut-pill f">脂肪 ${tf}g</span>
    </div>`;
}

// ── Exercise Picker ──
function openExercisePicker(context = 'log') {
  pickerContext = context;
  document.getElementById('modal-overlay').classList.add('show');
  document.getElementById('exercise-modal').classList.add('show');
  renderPickerList();
}
function closeExercisePicker() {
  document.getElementById('modal-overlay').classList.remove('show');
  document.getElementById('exercise-modal').classList.remove('show');
}
function renderPickerCategories() {
  document.getElementById('modal-cat-tabs').innerHTML = Object.keys(EXERCISES).map(cat => `
    <button class="cat-tab ${cat === currentPickerCat ? 'active' : ''}" onclick="selectPickerCat('${cat}')">${cat}</button>
  `).join('');
}
function selectPickerCat(cat) {
  currentPickerCat = cat;
  renderPickerCategories();
  renderPickerList();
}
function renderPickerList() {
  const arr = pickerContext === 'edit' ? editingExercises
            : pickerContext === 'plan' ? planEditorExercises
            : selectedExercises;
  const selected = arr.map(e => e.name);
  document.getElementById('modal-exercise-list').innerHTML =
    (EXERCISES[currentPickerCat] || []).map(name => `
      <button class="modal-ex-btn ${selected.includes(name) ? 'selected' : ''}"
        onclick="toggleExercise('${name}', '${currentPickerCat}')">${name}</button>
    `).join('');
}
function _makeExEntry(name, category, isPlan) {
  if (isPlan) return { name, category, rest: '', target: '', notes: '', sets: [{ reps: '', weight: '' }] };
  if (category === '有氧') return { name, category, duration: '', calories: '' };
  return { name, category, sets: [{ reps: '', weight: '' }] };
}
function toggleExercise(name, category) {
  const isPlan = pickerContext === 'plan';
  const arr = pickerContext === 'edit' ? editingExercises
            : isPlan ? planEditorExercises
            : selectedExercises;
  const idx = arr.findIndex(e => e.name === name);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.push(_makeExEntry(name, category, isPlan));
  if (pickerContext === 'edit') renderEditExCards();
  else if (isPlan) renderPlanEditorExCards();
  else renderExerciseCards();
  renderPickerList();
}
function addCustomExercise() {
  const input = document.getElementById('custom-exercise-input');
  const name = input.value.trim();
  if (!name) return;
  const isPlan = pickerContext === 'plan';
  const arr = pickerContext === 'edit' ? editingExercises
            : isPlan ? planEditorExercises
            : selectedExercises;
  if (!arr.find(e => e.name === name)) {
    arr.push(_makeExEntry(name, '自定义', isPlan));
    if (pickerContext === 'edit') renderEditExCards();
    else if (isPlan) renderPlanEditorExCards();
    else renderExerciseCards();
  }
  input.value = '';
  showToast(`已添加「${name}」`, 'success');
}
function quickAddExercise() {
  const input = document.getElementById('quick-exercise-input');
  const catSel = document.getElementById('quick-exercise-cat');
  const name = input.value.trim();
  if (!name) { showToast('请输入动作名称', 'error'); return; }
  const category = catSel.value;
  if (!selectedExercises.find(e => e.name === name)) {
    selectedExercises.push(_makeExEntry(name, category, false));
    renderExerciseCards();
    showToast(`已添加「${name}」`, 'success');
  } else {
    showToast(`「${name}」已在列表中`, 'error');
  }
  input.value = '';
}
function planQuickAddExercise() {
  const input = document.getElementById('plan-quick-exercise-input');
  const catSel = document.getElementById('plan-quick-exercise-cat');
  const name = input.value.trim();
  if (!name) { showToast('请输入动作名称', 'error'); return; }
  const category = catSel.value;
  if (!planEditorExercises.find(e => e.name === name)) {
    planEditorExercises.push(_makeExEntry(name, category, true));
    renderPlanEditorExCards();
    showToast(`已添加「${name}」`, 'success');
  } else {
    showToast(`「${name}」已在计划中`, 'error');
  }
  input.value = '';
}

// ── Drag and Drop ──
function _exDragStart(e, ei) {
  if (['INPUT','BUTTON','TEXTAREA','SELECT'].includes(e.target.tagName)) { e.preventDefault(); return; }
  if (e.target.closest?.('tr[data-si]')) return; // set-row drag handles itself
  _dSrc = { type: 'ex', ei };
  e.dataTransfer.effectAllowed = 'move';
  setTimeout(() => e.currentTarget.classList.add('drag-dragging'), 0);
}
function _exDragOver(e, ei) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  document.querySelectorAll('.ex-card').forEach((c, i) => c.classList.toggle('drag-over', i === ei && _dSrc?.type === 'ex' && _dSrc.ei !== ei));
}
function _exDrop(e, ei) {
  e.preventDefault();
  document.querySelectorAll('.ex-card').forEach(c => c.classList.remove('drag-over', 'drag-dragging'));
  if (!_dSrc || _dSrc.type !== 'ex' || _dSrc.ei === ei) return;
  const [item] = selectedExercises.splice(_dSrc.ei, 1);
  selectedExercises.splice(ei, 0, item);
  renderExerciseCards();
}
function _setDragStart(e, ei, si) {
  if (['INPUT','BUTTON'].includes(e.target.tagName)) { e.preventDefault(); return; }
  e.stopPropagation(); // prevent ex-card's dragstart from overwriting _dSrc
  _dSrc = { type: 'set', ei, si };
  e.dataTransfer.effectAllowed = 'move';
}
function _setDragOver(e, ei, si) {
  e.preventDefault();
  if (_dSrc?.type !== 'set' || _dSrc.ei !== ei) return;
  e.dataTransfer.dropEffect = 'move';
  document.querySelectorAll(`tr[data-ei="${ei}"]`).forEach((r, i) => r.classList.toggle('drag-over-row', i === si && _dSrc.si !== si));
}
function _setDrop(e, ei, si) {
  e.preventDefault();
  document.querySelectorAll('tr[data-si]').forEach(r => r.classList.remove('drag-over-row'));
  if (!_dSrc || _dSrc.type !== 'set' || _dSrc.ei !== ei || _dSrc.si === si) return;
  const [item] = selectedExercises[ei].sets.splice(_dSrc.si, 1);
  selectedExercises[ei].sets.splice(si, 0, item);
  renderExerciseCards();
}
function _clearDrag() {
  _dSrc = null;
  document.querySelectorAll('.ex-card').forEach(c => c.classList.remove('drag-over', 'drag-dragging'));
  document.querySelectorAll('tr[data-si]').forEach(r => r.classList.remove('drag-over-row'));
}

function _initTouchDrag() {
  const container = document.getElementById('exercise-cards');
  let ghost = null, td = null;

  container.addEventListener('touchstart', e => {
    const h = e.target.closest('.drag-handle, .set-drag-h');
    if (!h) return;
    e.preventDefault();
    const row  = h.closest('tr[data-si]');
    const card = h.closest('.ex-card');
    const el   = row || card;
    if (!el) return;
    const t = e.touches[0];
    const r = el.getBoundingClientRect();
    if (row) {
      // <tr> can't render as fixed on its own — wrap in a table
      ghost = document.createElement('table');
      ghost.className = 'sets-table';
      const tb = document.createElement('tbody');
      tb.appendChild(el.cloneNode(true));
      ghost.appendChild(tb);
    } else {
      ghost = el.cloneNode(true);
    }
    Object.assign(ghost.style, {
      position: 'fixed', top: r.top + 'px', left: r.left + 'px', width: r.width + 'px',
      opacity: '.82', zIndex: '500', pointerEvents: 'none',
      boxShadow: '0 8px 32px rgba(0,0,0,.45)', borderRadius: '.7rem', transition: 'none',
      background: 'var(--card)',
    });
    document.body.appendChild(ghost);
    el.style.opacity = '.25';
    td = { el, startY: t.clientY, startTop: r.top, type: row ? 'set' : 'ex',
           ei: +(row || card).dataset.ei, si: row ? +row.dataset.si : -1 };
  }, { passive: false });

  container.addEventListener('touchmove', e => {
    if (!td) return;
    e.preventDefault();
    ghost.style.top = (td.startTop + e.touches[0].clientY - td.startY) + 'px';
  }, { passive: false });

  container.addEventListener('touchend', e => {
    if (!td) return;
    ghost.remove(); ghost = null;
    td.el.style.opacity = '';
    const t = e.changedTouches[0];
    if (td.type === 'ex') {
      const target = document.elementFromPoint(t.clientX, t.clientY)?.closest('.ex-card[data-ei]');
      if (target && +target.dataset.ei !== td.ei) {
        const [item] = selectedExercises.splice(td.ei, 1);
        selectedExercises.splice(+target.dataset.ei, 0, item);
        renderExerciseCards();
      }
    } else {
      const target = document.elementFromPoint(t.clientX, t.clientY)?.closest('tr[data-si]');
      if (target && +target.dataset.ei === td.ei && +target.dataset.si !== td.si) {
        const [item] = selectedExercises[td.ei].sets.splice(td.si, 1);
        selectedExercises[td.ei].sets.splice(+target.dataset.si, 0, item);
        renderExerciseCards();
      }
    }
    td = null;
  }, { passive: false });
}

// ── Exercise Cards ──
function renderExerciseCards() {
  document.getElementById('exercise-cards').innerHTML = selectedExercises.map((ex, ei) => {
    const isCardio = ex.category === '有氧';
    const planHint = (ex.plan_sets || ex.plan_rest || ex.plan_weights || ex.plan_target) ? `
      <div class="ex-plan-hint">
        ${ex.plan_sets    ? `<span class="ex-plan-chip">📋 ${ex.plan_sets}</span>` : ''}
        ${ex.plan_rest    ? `<span class="ex-plan-chip rest">⏱ ${ex.plan_rest}</span>` : ''}
        ${ex.plan_weights ? `<span class="ex-plan-chip weight">⚖ 目标 ${ex.plan_weights}</span>` : ''}
        ${ex.plan_target  ? `<span class="ex-plan-chip target">🎯 ${ex.plan_target}</span>` : ''}
      </div>` : '';
    const body = isCardio ? `
      <div class="cardio-inputs">
        <div class="cardio-field">
          <label class="field-label">时长（分钟）</label>
          <input class="field-input" type="number" min="1" value="${ex.duration || ''}" placeholder="—"
            onchange="updateCardio(${ei},'duration',this.value)" />
        </div>
        <div class="cardio-field">
          <label class="field-label">消耗卡路里</label>
          <input class="field-input" type="number" min="0" value="${ex.calories || ''}" placeholder="—"
            onchange="updateCardio(${ei},'calories',this.value)" />
        </div>
      </div>` : `
      <table class="sets-table">
        <thead><tr><th class="drag-th"></th><th>组</th><th>次数</th><th>重量(lb)</th><th></th></tr></thead>
        <tbody>${(ex.sets || []).map((s, si) => `
          <tr data-ei="${ei}" data-si="${si}" draggable="true"
              ondragstart="_setDragStart(event,${ei},${si})" ondragover="_setDragOver(event,${ei},${si})" ondrop="_setDrop(event,${ei},${si})" ondragend="_clearDrag()">
            <td class="set-drag-h">⠿</td>
            <td class="set-num">${si + 1}</td>
            <td><input class="set-input" type="number" min="1" max="100" value="${s.reps}" placeholder="${ex.plan_reps || '—'}"
              onchange="updateSet(${ei},${si},'reps',this.value)" /></td>
            <td>
              <input class="set-input" type="number" min="0" step="0.5" value="${s.weight}" placeholder="${s.plan_weight || '—'}"
                onchange="updateSet(${ei},${si},'weight',this.value)" />
              ${s.plan_weight ? `<span class="set-plan-w">${s.plan_weight}</span>` : ''}
            </td>
            <td>${ex.sets.length > 1
              ? `<button class="remove-set-btn" onclick="removeSet(${ei},${si})">−</button>`
              : '<span style="display:inline-block;width:22px"></span>'}</td>
          </tr>`).join('')}
        </tbody>
      </table>
      <div class="ex-card-footer">
        <button class="add-set-btn" onclick="addSet(${ei})">＋ 添加组</button>
      </div>`;
    return `
    <div class="ex-card" data-ei="${ei}" draggable="true"
         ondragstart="_exDragStart(event,${ei})" ondragover="_exDragOver(event,${ei})" ondrop="_exDrop(event,${ei})" ondragend="_clearDrag()">
      <div class="ex-card-header">
        <span class="drag-handle" title="拖拽排序">⠿</span>
        <span><span class="ex-card-name">${ex.name}</span><span class="ex-card-cat">${ex.category}</span></span>
        <button class="ex-card-remove" onclick="removeExercise(${ei})">✕</button>
      </div>
      ${planHint}
      ${body}
    </div>`;
  }).join('');
}
function removeExercise(i) { selectedExercises.splice(i, 1); renderExerciseCards(); }
function addSet(i) { selectedExercises[i].sets.push({ reps: '', weight: '' }); renderExerciseCards(); }
function removeSet(ei, si) { selectedExercises[ei].sets.splice(si, 1); renderExerciseCards(); }
function updateSet(ei, si, field, val) { selectedExercises[ei].sets[si][field] = val; }
function updateCardio(ei, field, val) { selectedExercises[ei][field] = val; }

// ── Workout Type ──
function selectWorkoutType(btn) {
  document.querySelectorAll('.workout-type-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}
function getWorkoutType() {
  const btn = document.querySelector('.workout-type-btn.active');
  return btn ? btn.dataset.type : '力量训练';
}

// ── Save Workout ──
function _buildWorkoutExercises() {
  return selectedExercises.map(ex => {
    const base = { name: ex.name, category: ex.category };
    if (ex.plan_target) base.notes = ex.plan_target;
    if (ex.plan_rest)   base.rest  = ex.plan_rest;
    if (ex.category === '有氧') {
      return { ...base, duration_min: parseFloat(ex.duration) || 0, calories: parseFloat(ex.calories) || 0 };
    }
    return { ...base, sets: (ex.sets || []).filter(s => s.reps || s.weight) };
  });
}
function _clearWorkoutForm() {
  selectedExercises = []; renderExerciseCards();
  document.getElementById('log-notes').value = '';
  document.getElementById('log-duration').value = '';
  setTodayDates();
}
async function saveWorkout() {
  if (!checkReady()) return;
  if (selectedExercises.length === 0) { showToast('请先添加动作', 'error'); return; }
  const btn = document.getElementById('workout-save-btn');
  setLoading(btn, true, '保存中…');
  const base = {
    date:      document.getElementById('log-date').value,
    duration:  parseInt(document.getElementById('log-duration').value) || 0,
    notes:     document.getElementById('log-notes').value.trim(),
    exercises: _buildWorkoutExercises()
  };
  try {
    await sbPost('workout_logs', { ...base, workout_type: getWorkoutType() });
  } catch(e) {
    // Fallback: column might not exist yet
    if (e.message && (e.message.includes('workout_type') || e.message.includes('column'))) {
      try {
        await sbPost('workout_logs', base);
        showToast('✓ 已保存（建议在 Supabase 执行：ALTER TABLE workout_logs ADD COLUMN workout_type TEXT DEFAULT \'力量训练\'）', 'success');
        _clearWorkoutForm();
      } catch(e2) { showToast('保存失败：' + e2.message, 'error'); }
    } else {
      showToast('保存失败：' + e.message, 'error');
    }
    setLoading(btn, false, '保存运动记录');
    return;
  }
  showToast('✓ 运动记录已保存', 'success');
  _clearWorkoutForm();
  setLoading(btn, false, '保存运动记录');
}

// ── Workout JSON Import ──
let _workoutImportMode = 'log'; // 'log' | 'plan'
function openWorkoutImportModal(mode = 'log') {
  _workoutImportMode = mode;
  const titleEl = document.querySelector('#workout-import-modal .modal-title');
  if (titleEl) titleEl.textContent = mode === 'plan' ? '从 JSON 导入动作到计划' : '从 JSON 导入训练记录';
  document.getElementById('workout-import-overlay').classList.add('show');
  document.getElementById('workout-import-modal').classList.add('show');
  document.getElementById('workout-import-input').value = '';
  document.getElementById('workout-import-error').style.display = 'none';
  setTimeout(() => document.getElementById('workout-import-input').focus(), 100);
}
function closeWorkoutImportModal() {
  document.getElementById('workout-import-overlay').classList.remove('show');
  document.getElementById('workout-import-modal').classList.remove('show');
}
function importWorkoutJSON() {
  const raw = document.getElementById('workout-import-input').value.trim();
  const errEl = document.getElementById('workout-import-error');
  errEl.style.display = 'none';

  let parsed;
  try { parsed = JSON.parse(raw); } catch(e) {
    errEl.textContent = 'JSON 格式错误：' + e.message;
    errEl.style.display = 'block'; return;
  }

  // Accept: single record, array (take first), or { workout:[...] } (take first)
  let record = parsed;
  if (Array.isArray(parsed)) record = parsed[0];
  else if (parsed.workout && Array.isArray(parsed.workout)) record = parsed.workout[0];

  if (!record || typeof record !== 'object') {
    errEl.textContent = '无法识别格式，请粘贴单条运动记录对象';
    errEl.style.display = 'block'; return;
  }

  // Fill date and duration (log mode only)
  if (_workoutImportMode !== 'plan') {
    if (record.date)     document.getElementById('log-date').value     = record.date;
    if (record.duration) document.getElementById('log-duration').value = record.duration;
    if (typeof record.notes === 'string') document.getElementById('log-notes').value = record.notes;
    if (record.name && !record.date) document.getElementById('log-notes').value = record.name;
  }

  const exs = Array.isArray(record.exercises) ? record.exercises : [];

  // Helper: parse "4组 × 10次" → {numSets:4, reps:"10"}
  function parseSetsStr(str) {
    const numSets = parseInt((str || '').match(/(\d+)\s*组/)?.[1]) || 1;
    const reps    = ((str || '').match(/×\s*([\d\-]+)/)?.[1]) || '';
    return { numSets, reps };
  }
  // Helper: strip weight unit "185lb" → "185"
  function parseWeight(w) {
    return String(w || '').replace(/\s*(lb|kg)$/i, '').trim();
  }
  // Helper: collect notes/target into one string
  function buildTarget(ex) {
    const notesArr = Array.isArray(ex.notes) ? ex.notes : (ex.notes ? [ex.notes] : []);
    const parts = [ex.target, ...notesArr].filter(Boolean);
    if (ex.tag) parts.unshift(`[${ex.tag}]`);
    return parts.join(' · ');
  }

  // Warmup helper (shared across formats)
  const warmupExs = (record.warmup || []).map(w => ({
    name: w.name || '热身', category: '有氧', duration: '', calories: '',
    plan_target: [w.duration, w.speed, w.note].filter(Boolean).join(' · ')
  }));

  // Format A: target_sets array  →  [{weight:"185lb", reps:"10"}, ...]
  const isFormatA = exs.length > 0 && Array.isArray(exs[0].target_sets);
  // Format B: sets string + top-level weight string  →  "4组 × 10次" + "185lb"
  const isFormatB = exs.length > 0 && typeof exs[0].sets === 'string' && exs[0].weight != null;

  let importedExs;
  if (isFormatA) {
    const mainExs = exs.map(ex => {
      const sets = (ex.target_sets || []).map(s => ({
        reps: String(s.reps || ''), weight: parseWeight(s.weight)
      }));
      return {
        name: ex.name || '未知动作', category: ex.category || '自定义',
        sets: sets.length ? sets : [{ reps: '', weight: '' }],
        plan_rest: ex.rest || '', plan_target: buildTarget(ex)
      };
    });
    importedExs = [...warmupExs, ...mainExs];

  } else if (isFormatB) {
    const mainExs = exs.map(ex => {
      const { numSets, reps } = parseSetsStr(ex.sets);
      const w = parseWeight(ex.weight);
      const sets = Array.from({ length: numSets }, () => ({ reps, weight: w }));
      return {
        name: ex.name || '未知动作', category: ex.category || '自定义',
        sets,
        plan_rest: ex.rest || '', plan_target: buildTarget(ex)
      };
    });
    importedExs = [...warmupExs, ...mainExs];

  } else {
    // Format C: saved workout_logs format
    importedExs = exs.map(ex => {
      const base = { name: ex.name || '未知动作', category: ex.category || '自定义' };
      const planTarget = buildTarget(ex);
      if (planTarget) base.plan_target = planTarget;
      if (ex.rest)  base.plan_rest   = ex.rest;
      if (ex.category === '有氧' || ex.duration_min != null) {
        return { ...base, category: ex.category || '有氧', duration: ex.duration_min || '', calories: ex.calories || '' };
      }
      const sets = Array.isArray(ex.sets) && ex.sets.length
        ? ex.sets.map(s => ({ reps: s.reps || '', weight: s.weight || '' }))
        : [{ reps: '', weight: '' }];
      return { ...base, sets };
    });
  }

  if (_workoutImportMode === 'plan') {
    planEditorExercises = importedExs.map(ex => {
      if (ex.duration != null) return { ...ex, notes: ex.plan_target || '' }; // cardio
      return {
        name: ex.name, category: ex.category,
        sets: (ex.sets || []).map(s => ({ reps: s.reps || '', weight: s.weight || '' })),
        rest: ex.plan_rest || '', target: ex.plan_target || '', notes: ''
      };
    });
    renderPlanEditorExCards();
    closeWorkoutImportModal();
    showToast(`✓ 已导入 ${planEditorExercises.length} 个动作到计划`, 'success');
  } else {
    selectedExercises = importedExs;
    // Fill date/duration/notes only in log mode
    renderExerciseCards();
    closeWorkoutImportModal();
    showToast(`✓ 已导入 ${selectedExercises.length} 个动作`, 'success');
    switchSubTab('w-record');
  }
}

// ── Food Library ──
async function loadFoodLibrary() {
  const { url, key } = sbConfig();
  if (url && key) {
    try {
      const rows = await sbGet('food_library', 'select=*&order=name.asc');
      foodLibrary = rows;
      localStorage.setItem('food_library', JSON.stringify(rows));
    } catch {
      foodLibrary = JSON.parse(localStorage.getItem('food_library') || '[]');
    }
  } else {
    foodLibrary = JSON.parse(localStorage.getItem('food_library') || '[]');
  }
  renderFoodLibrary();
}

function renderFoodLibrary() {
  const el = document.getElementById('food-lib-list');
  if (!el) return;
  const q = (document.getElementById('food-lib-search')?.value || '').toLowerCase().trim();
  const list = q ? foodLibrary.filter(f => f.name.toLowerCase().includes(q)) : foodLibrary;
  if (!list.length) {
    el.innerHTML = `<div class="plan-empty">${q ? '没有匹配的食物' : '还没有食物，点「＋ 新增」添加第一个'}</div>`;
    return;
  }
  el.innerHTML = list.map(f => {
    const cal = Math.round((+f.protein) * 4 + (+f.carbs) * 4 + (+f.fat) * 9);
    return `<div class="food-card">
      <div style="flex:1;min-width:0">
        <div class="food-card-name">${f.name}</div>
        <div class="food-card-macros">每${f.serving_size||100}g · 蛋白 ${f.protein}g · 碳水 ${f.carbs}g · 脂肪 ${f.fat}g · ${cal}kcal</div>
        ${f.unit_name ? `<div class="food-card-unit">1${f.unit_name} ≈ ${f.unit_grams}g</div>` : ''}
      </div>
      <div class="food-card-actions">
        <button class="food-edit-btn" onclick="openFoodEditor(${f.id})">编辑</button>
        <button class="food-del-btn"  onclick="deleteFoodItem(${f.id})">删除</button>
      </div>
    </div>`;
  }).join('');
}

function openFoodEditor(id = null) {
  _editingFoodId = id;
  const f = id ? foodLibrary.find(x => x.id === id) : null;
  document.getElementById('food-editor-title').textContent    = id ? '编辑食物' : '新增食物';
  document.getElementById('food-editor-name').value           = f?.name         || '';
  document.getElementById('food-editor-serving').value        = f?.serving_size != null ? f.serving_size : 100;
  document.getElementById('food-editor-protein').value        = f?.protein      != null ? f.protein : '';
  document.getElementById('food-editor-carbs').value          = f?.carbs        != null ? f.carbs   : '';
  document.getElementById('food-editor-fat').value            = f?.fat          != null ? f.fat     : '';
  document.getElementById('food-editor-unit-name').value      = f?.unit_name    || '';
  document.getElementById('food-editor-unit-grams').value     = f?.unit_grams   != null ? f.unit_grams : '';
  document.getElementById('food-editor-cal-hint').textContent = '';
  const btn = document.getElementById('food-editor-save-btn');
  btn.disabled = false; btn.textContent = '保存食物';
  document.getElementById('food-editor-overlay').classList.add('show');
  document.getElementById('food-editor-modal').classList.add('show');
}

function closeFoodEditor() {
  document.getElementById('food-editor-overlay').classList.remove('show');
  document.getElementById('food-editor-modal').classList.remove('show');
  _editingFoodId = null;
}

function updateFoodEditorCal() {
  const p  = parseFloat(document.getElementById('food-editor-protein').value) || 0;
  const c  = parseFloat(document.getElementById('food-editor-carbs').value)   || 0;
  const f  = parseFloat(document.getElementById('food-editor-fat').value)     || 0;
  const sv = parseFloat(document.getElementById('food-editor-serving').value) || 100;
  const hint = document.getElementById('food-editor-cal-hint');
  hint.textContent = (p || c || f) ? `预估热量：${Math.round(p*4 + c*4 + f*9)} kcal / ${sv}g` : '';
}

async function saveFoodFromEditor() {
  const name = document.getElementById('food-editor-name').value.trim();
  if (!name) { showToast('请输入食物名称', 'error'); return; }
  const serving_size = parseFloat(document.getElementById('food-editor-serving').value) || 100;
  const protein   = parseFloat(document.getElementById('food-editor-protein').value) || 0;
  const carbs     = parseFloat(document.getElementById('food-editor-carbs').value)   || 0;
  const fat       = parseFloat(document.getElementById('food-editor-fat').value)     || 0;
  const unitName  = document.getElementById('food-editor-unit-name').value.trim();
  const unitGrams = parseFloat(document.getElementById('food-editor-unit-grams').value) || null;
  const calories  = Math.round(protein * 4 + carbs * 4 + fat * 9);
  const body = { name, serving_size, protein, carbs, fat, calories, unit_name: unitName, unit_grams: unitGrams };

  const btn = document.getElementById('food-editor-save-btn');
  btn.disabled = true; btn.textContent = '保存中…';
  const { url, key } = sbConfig();
  try {
    if (_editingFoodId) {
      if (url && key) await sbPatch('food_library', _editingFoodId, body);
      const idx = foodLibrary.findIndex(x => x.id === _editingFoodId);
      if (idx >= 0) foodLibrary[idx] = { ...foodLibrary[idx], ...body };
    } else {
      if (url && key) {
        const rows = await sbPostReturn('food_library', body);
        if (rows?.[0]) foodLibrary.push(rows[0]);
      } else {
        foodLibrary.push({ ...body, id: Date.now() });
      }
    }
    localStorage.setItem('food_library', JSON.stringify(foodLibrary));
    showToast(`✓ 已保存「${name}」`, 'success');
    closeFoodEditor();
    renderFoodLibrary();
  } catch (e) {
    showToast('保存失败：' + e.message, 'error');
    btn.disabled = false; btn.textContent = '保存食物';
  }
}

async function deleteFoodItem(id) {
  const food = foodLibrary.find(x => x.id === id);
  if (!food || !confirm(`确定删除「${food.name}」吗？`)) return;
  const { url, key } = sbConfig();
  if (url && key) {
    try { await sbDelete('food_library', id); }
    catch (e) { showToast('删除失败：' + e.message, 'error'); return; }
  }
  foodLibrary = foodLibrary.filter(x => x.id !== id);
  localStorage.setItem('food_library', JSON.stringify(foodLibrary));
  renderFoodLibrary();
  showToast(`✓ 已删除「${food.name}」`, 'success');
}

// ── Meal Prep ──
function loadMealPreps() {
  mealPreps = JSON.parse(localStorage.getItem('meal_preps') || '[]');
  containers = JSON.parse(localStorage.getItem('containers') || '[]');
  recipes = JSON.parse(localStorage.getItem('recipes') || '[]');
  renderMealPrepList();
  renderMealPrepPicker();
  renderContainerList();
  renderCookList();
}

// ── Cooking (raw ingredients → cooked weight → per 100g) ──
function _cookNetWeight() {
  const gross = parseFloat(document.getElementById('cook-editor-cooked').value) || 0;
  const cid = document.getElementById('cook-editor-container').value;
  const c = cid ? containers.find(x => String(x.id) === cid) : null;
  return { gross, container: c, net: gross - (c ? c.weight : 0) };
}

function _per100(t, net) {
  const r1 = v => Math.round(v * 100 / net * 10) / 10;
  const p = r1(t.p), c = r1(t.c), f = r1(t.f);
  return { p, c, f, k: Math.round(p*4 + c*4 + f*9) };
}

function renderCookList() {
  const el = document.getElementById('cook-list');
  if (!el) return;
  if (!recipes.length) {
    el.innerHTML = `<div class="plan-empty" style="font-size:.82rem;padding:.5rem 0">还没有料理记录</div>`;
    return;
  }
  el.innerHTML = recipes.map(r => `<div class="food-card">
      <div style="flex:1;min-width:0">
        <div class="food-card-name">${r.name}</div>
        <div class="food-card-macros">生重 ${Math.round(r.raw_weight)}g → 熟重 ${Math.round(r.net_weight)}g</div>
        <div class="food-card-macros mealprep-per-line">每100g: 蛋白 ${r.per100.p}g 碳水 ${r.per100.c}g 脂 ${r.per100.f}g ${r.per100.k}kcal</div>
      </div>
      <div class="food-card-actions">
        <button class="food-edit-btn" onclick="openCookEditor(${r.id})">编辑</button>
        <button class="food-del-btn" onclick="deleteCook(${r.id})">删除</button>
      </div>
    </div>`).join('');
}

function openCookEditor(id = null) {
  _editingCookId = id;
  const r = id ? recipes.find(x => x.id === id) : null;
  document.getElementById('cook-editor-title').textContent = id ? '编辑料理' : '新建料理';
  document.getElementById('cook-editor-name').value   = r?.name || '';
  document.getElementById('cook-editor-cooked').value = r?.gross_weight ?? '';
  const sel = document.getElementById('cook-editor-container');
  sel.innerHTML = '<option value="">不含容器</option>' +
    containers.map(c => `<option value="${c.id}">减 ${c.name} (${c.weight}g)</option>`).join('');
  sel.value = r?.container_id && containers.some(c => c.id === r.container_id) ? String(r.container_id) : '';
  _ingResetInputs('ck');
  _ing.ck.items = r?.food_items ? JSON.parse(JSON.stringify(r.food_items)) : [];
  ingRender('ck');
  updateCookCalc();
  const btn = document.getElementById('cook-editor-save-btn');
  btn.disabled = false; btn.textContent = '保存并加入食物库';
  document.getElementById('cook-editor-overlay').classList.add('show');
  document.getElementById('cook-editor-modal').classList.add('show');
}

function closeCookEditor() {
  document.getElementById('cook-editor-overlay').classList.remove('show');
  document.getElementById('cook-editor-modal').classList.remove('show');
  _editingCookId = null;
}

function updateCookCalc() {
  const out = document.getElementById('cook-result');
  const hint = document.getElementById('cook-container-hint');
  const { gross, container, net } = _cookNetWeight();
  hint.textContent = container && gross ? `净重：${gross} − ${container.weight} = ${Math.round(net)} g` : '';
  const t = _ingTotals('ck');
  if (!_ing.ck.items.length) { out.innerHTML = ''; return; }
  const totalK = Math.round(t.p*4 + t.c*4 + t.f*9);
  let html = `<div>原材料总生重 <b>${Math.round(t.g)}g</b> · 总热量 <b>${totalK}kcal</b></div>`;
  if (net > 0) {
    const per = _per100(t, net);
    const ratio = Math.round(net / t.g * 100);
    html += `<div style="margin-top:.3rem">熟重 <b>${Math.round(net)}g</b>（生重的 ${ratio}%）</div>
      <div class="cook-per100">每100g熟重：蛋白 ${per.p}g · 碳水 ${per.c}g · 脂肪 ${per.f}g · ${per.k}kcal</div>`;
  } else if (gross) {
    html += `<div style="color:var(--red);margin-top:.3rem">净重必须大于 0</div>`;
  }
  out.innerHTML = html;
}

async function saveCook() {
  const name = document.getElementById('cook-editor-name').value.trim();
  if (!name) { showToast('请输入料理名称', 'error'); return; }
  if (!_ing.ck.items.length) { showToast('请至少添加一种原材料', 'error'); return; }
  const { gross, container, net } = _cookNetWeight();
  if (!(net > 0)) { showToast('请输入有效的料理后重量', 'error'); return; }
  const t = _ingTotals('ck');
  const per100 = _per100(t, net);
  const prev = _editingCookId ? recipes.find(x => x.id === _editingCookId) : null;
  const foodBody = { name, serving_size: 100, protein: per100.p, carbs: per100.c, fat: per100.f, calories: per100.k, unit_name: '', unit_grams: null };

  const btn = document.getElementById('cook-editor-save-btn');
  btn.disabled = true; btn.textContent = '保存中…';
  const { url, key } = sbConfig();
  try {
    let foodId = prev?.food_id;
    const existing = foodId != null ? foodLibrary.find(x => x.id === foodId) : null;
    if (existing) {
      if (url && key) await sbPatch('food_library', foodId, foodBody);
      Object.assign(existing, foodBody);
    } else if (url && key) {
      const rows = await sbPostReturn('food_library', foodBody);
      if (rows?.[0]) { foodLibrary.push(rows[0]); foodId = rows[0].id; }
    } else {
      foodId = Date.now();
      foodLibrary.push({ ...foodBody, id: foodId });
    }
    foodLibrary.sort((a, b) => a.name.localeCompare(b.name));
    localStorage.setItem('food_library', JSON.stringify(foodLibrary));
    renderFoodLibrary();

    const rec = {
      id: prev?.id ?? Date.now(), name, food_items: _ing.ck.items,
      raw_weight: t.g, gross_weight: gross, container_id: container?.id ?? null,
      net_weight: net, per100, food_id: foodId,
    };
    if (prev) recipes[recipes.indexOf(prev)] = rec; else recipes.push(rec);
    localStorage.setItem('recipes', JSON.stringify(recipes));
    renderCookList();
    closeCookEditor();
    showToast(`✓ 已保存「${name}」，记录饮食时在食物库搜索即可`, 'success');
  } catch (e) {
    showToast('保存失败：' + e.message, 'error');
    btn.disabled = false; btn.textContent = '保存并加入食物库';
  }
}

async function deleteCook(id) {
  const r = recipes.find(x => x.id === id);
  if (!r || !confirm(`确定删除料理「${r.name}」吗？\n食物库里对应的「${r.name}」也会一起删除。`)) return;
  const { url, key } = sbConfig();
  if (r.food_id != null && foodLibrary.some(x => x.id === r.food_id)) {
    if (url && key) {
      try { await sbDelete('food_library', r.food_id); }
      catch (e) { showToast('删除失败：' + e.message, 'error'); return; }
    }
    foodLibrary = foodLibrary.filter(x => x.id !== r.food_id);
    localStorage.setItem('food_library', JSON.stringify(foodLibrary));
    renderFoodLibrary();
  }
  recipes = recipes.filter(x => x.id !== id);
  localStorage.setItem('recipes', JSON.stringify(recipes));
  renderCookList();
  showToast(`✓ 已删除「${r.name}」`, 'success');
}

// ── Container Library ──
function toggleContainerForm() {
  const f = document.getElementById('container-add-form');
  const shown = f.style.display !== 'none';
  f.style.display = shown ? 'none' : 'flex';
  if (!shown) document.getElementById('container-name').focus();
}

function saveContainer() {
  const name   = document.getElementById('container-name').value.trim();
  const weight = parseFloat(document.getElementById('container-weight').value);
  if (!name)            { showToast('请输入容器名称', 'error'); return; }
  if (!weight || weight <= 0) { showToast('请输入有效重量', 'error'); return; }
  containers.push({ id: Date.now(), name, weight });
  localStorage.setItem('containers', JSON.stringify(containers));
  document.getElementById('container-name').value   = '';
  document.getElementById('container-weight').value = '';
  document.getElementById('container-add-form').style.display = 'none';
  renderContainerList();
  showToast(`✓ 已添加「${name}」`, 'success');
}

function deleteContainer(id) {
  const c = containers.find(x => x.id === id);
  if (!c) return;
  containers = containers.filter(x => x.id !== id);
  localStorage.setItem('containers', JSON.stringify(containers));
  renderContainerList();
  showToast(`✓ 已删除「${c.name}」`, 'success');
}

function renderContainerList() {
  const el = document.getElementById('container-list');
  if (!el) return;
  if (!containers.length) {
    el.innerHTML = `<div class="plan-empty" style="font-size:.82rem;padding:.5rem 0">还没有容器记录</div>`;
    return;
  }
  el.innerHTML = containers.map(c =>
    `<div class="container-item">
      <span class="container-item-name">${c.name}</span>
      <span class="container-item-weight">${c.weight} g</span>
      <button class="food-del-btn" onclick="deleteContainer(${c.id})">删除</button>
    </div>`
  ).join('');
}

function renderMealPrepList() {
  const el = document.getElementById('meal-prep-list');
  if (!el) return;
  if (!mealPreps.length) {
    el.innerHTML = `<div class="plan-empty">还没有备餐，点「＋ 新增备餐」添加</div>`;
    return;
  }
  el.innerHTML = mealPreps.map(mp => {
    const portions = mp.portions || 1;
    const pp = v => Math.round(v / portions * 10) / 10;
    const totalKcal = mp.total_calories || Math.round(mp.total_protein * 4 + mp.total_carbs * 4 + mp.total_fat * 9);
    const pKcal = Math.round(pp(mp.total_protein) * 4 + pp(mp.total_carbs) * 4 + pp(mp.total_fat) * 9);
    return `<div class="food-card">
      <div style="flex:1;min-width:0">
        <div class="food-card-name">${mp.name}</div>
        <div class="food-card-macros">共${portions}份${mp.container_weight ? ` · 容器${mp.container_weight}g` : ''} · 总: 蛋白 ${mp.total_protein}g 碳水 ${mp.total_carbs}g 脂 ${mp.total_fat}g ${totalKcal}kcal</div>
        <div class="food-card-macros mealprep-per-line">每份: 蛋白 ${pp(mp.total_protein)}g 碳水 ${pp(mp.total_carbs)}g 脂 ${pp(mp.total_fat)}g ${pKcal}kcal</div>
      </div>
      <div class="food-card-actions">
        <button class="food-edit-btn" onclick="openMealPrepEditor(${mp.id})">编辑</button>
        <button class="food-del-btn" onclick="deleteMealPrep(${mp.id})">删除</button>
      </div>
    </div>`;
  }).join('');
}

function renderMealPrepPicker() {
  const el = document.getElementById('meal-prep-picker-list');
  const sec = document.getElementById('meal-prep-picker-section');
  if (!el || !sec) return;
  if (!mealPreps.length) { sec.style.display = 'none'; return; }
  sec.style.display = '';
  el.innerHTML = mealPreps.map(mp => {
    const portions = mp.portions || 1;
    const pp = v => Math.round(v / portions * 10) / 10;
    const pKcal = Math.round(pp(mp.total_protein) * 4 + pp(mp.total_carbs) * 4 + pp(mp.total_fat) * 9);
    return `<button class="mealprep-picker-btn" onclick="addMealPrepPortion(${mp.id})">
      <span class="mealprep-btn-name">${mp.name}</span>
      <span class="mealprep-btn-macros">1份: 蛋白${pp(mp.total_protein)}g 碳水${pp(mp.total_carbs)}g 脂${pp(mp.total_fat)}g ${pKcal}kcal</span>
    </button>`;
  }).join('');
}

function addMealPrepPortion(id) {
  const mp = mealPreps.find(x => x.id === id);
  if (!mp) return;
  const portions = mp.portions || 1;
  const pp = v => Math.round(v / portions * 10) / 10;
  const fakeFood = {
    id: `mp_${mp.id}`,
    name: mp.name,
    serving_size: 1,
    protein: pp(mp.total_protein),
    carbs: pp(mp.total_carbs),
    fat: pp(mp.total_fat),
  };
  nutFoodItems.push({ food: fakeFood, grams: 1, displayAmt: 1, displayUnit: '份', isMealPrep: true });
  renderNutFoodList();
  recalcNutritionFromFoods();
  showToast(`✓ 已添加「${mp.name}」一份`, 'success');
}

function openMealPrepEditor(id = null) {
  _editingMealPrepId = id;
  const mp = id ? mealPreps.find(x => x.id === id) : null;
  document.getElementById('mealprep-editor-title').textContent = id ? '编辑备餐' : '新增备餐';
  document.getElementById('mealprep-editor-name').value        = mp?.name || '';
  document.getElementById('mealprep-editor-portions').value    = mp?.portions ?? 1;
  document.getElementById('mealprep-editor-protein').value     = mp?.total_protein  != null ? mp.total_protein  : '';
  document.getElementById('mealprep-editor-carbs').value       = mp?.total_carbs    != null ? mp.total_carbs    : '';
  document.getElementById('mealprep-editor-fat').value         = mp?.total_fat      != null ? mp.total_fat      : '';
  document.getElementById('mealprep-editor-container').value   = mp?.container_weight != null ? mp.container_weight : '';
  _ingResetInputs('mp');
  _ing.mp.items = mp?.food_items ? JSON.parse(JSON.stringify(mp.food_items)) : [];
  ingRender('mp');
  const btn = document.getElementById('mealprep-editor-save-btn');
  btn.disabled = false; btn.textContent = '保存备餐';
  updateMealPrepPerPortion();
  document.getElementById('mealprep-editor-overlay').classList.add('show');
  document.getElementById('mealprep-editor-modal').classList.add('show');
}

function closeMealPrepEditor() {
  document.getElementById('mealprep-editor-overlay').classList.remove('show');
  document.getElementById('mealprep-editor-modal').classList.remove('show');
  _editingMealPrepId = null;
}

function updateMealPrepPerPortion() {
  const portions = Math.max(1, parseInt(document.getElementById('mealprep-editor-portions').value) || 1);
  const p = parseFloat(document.getElementById('mealprep-editor-protein').value) || 0;
  const c = parseFloat(document.getElementById('mealprep-editor-carbs').value)   || 0;
  const f = parseFloat(document.getElementById('mealprep-editor-fat').value)     || 0;
  const hint = document.getElementById('mealprep-per-portion-hint');
  if (p || c || f) {
    const pp = v => Math.round(v / portions * 10) / 10;
    const pKcal = Math.round(pp(p) * 4 + pp(c) * 4 + pp(f) * 9);
    hint.textContent = `每份：蛋白 ${pp(p)}g · 碳水 ${pp(c)}g · 脂肪 ${pp(f)}g · ${pKcal}kcal`;
  } else {
    hint.textContent = '';
  }
}

function saveMealPrep() {
  const name = document.getElementById('mealprep-editor-name').value.trim();
  if (!name) { showToast('请输入备餐名称', 'error'); return; }
  const portions      = Math.max(1, parseInt(document.getElementById('mealprep-editor-portions').value) || 1);
  const total_protein = parseFloat(document.getElementById('mealprep-editor-protein').value) || 0;
  const total_carbs   = parseFloat(document.getElementById('mealprep-editor-carbs').value)   || 0;
  const total_fat     = parseFloat(document.getElementById('mealprep-editor-fat').value)     || 0;
  const total_calories = Math.round(total_protein * 4 + total_carbs * 4 + total_fat * 9);
  const container_weight = parseFloat(document.getElementById('mealprep-editor-container').value) || null;
  const food_items = _ing.mp.items;
  if (_editingMealPrepId) {
    const idx = mealPreps.findIndex(x => x.id === _editingMealPrepId);
    if (idx >= 0) mealPreps[idx] = { ...mealPreps[idx], name, portions, total_protein, total_carbs, total_fat, total_calories, container_weight, food_items };
  } else {
    mealPreps.push({ id: Date.now(), name, portions, total_protein, total_carbs, total_fat, total_calories, container_weight, food_items });
  }
  localStorage.setItem('meal_preps', JSON.stringify(mealPreps));
  showToast(`✓ 已保存「${name}」`, 'success');
  closeMealPrepEditor();
  renderMealPrepList();
  renderMealPrepPicker();
}

function deleteMealPrep(id) {
  const mp = mealPreps.find(x => x.id === id);
  if (!mp || !confirm(`确定删除「${mp.name}」吗？`)) return;
  mealPreps = mealPreps.filter(x => x.id !== id);
  localStorage.setItem('meal_preps', JSON.stringify(mealPreps));
  renderMealPrepList();
  renderMealPrepPicker();
  showToast(`✓ 已删除「${mp.name}」`, 'success');
}

// ── Ingredient Picker (shared by meal prep 'mp' and cooking 'ck') ──
const _ing = {
  mp: { items: [], sel: null, onChange: () => recalcMpTotals() },
  ck: { items: [], sel: null, onChange: () => updateCookCalc() },
};

function _ingMacros(item) {
  const r = item.grams / (item.food.serving_size || 100);
  return { p: item.food.protein * r, c: item.food.carbs * r, f: item.food.fat * r };
}

function _ingTotals(ctx) {
  let p = 0, c = 0, f = 0, g = 0;
  _ing[ctx].items.forEach(item => {
    const m = _ingMacros(item);
    p += m.p; c += m.c; f += m.f; g += item.grams;
  });
  return { p, c, f, g };
}

function _ingResetInputs(ctx) {
  _ing[ctx].sel = null;
  document.getElementById(`${ctx}-food-search`).value = '';
  document.getElementById(`${ctx}-food-amount`).value = '';
  document.getElementById(`${ctx}-food-unit`).innerHTML = '<option value="g">克</option>';
  document.getElementById(`${ctx}-food-dropdown`).style.display = 'none';
}

function ingSearch(ctx, q) {
  const dd = document.getElementById(`${ctx}-food-dropdown`);
  if (!q.trim()) { dd.style.display = 'none'; _ing[ctx].sel = null; return; }
  const matches = foodLibrary.filter(f => f.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  if (!matches.length) { dd.style.display = 'none'; return; }
  dd.style.display = 'block';
  dd.innerHTML = matches.map(f => {
    const cal = Math.round((+f.protein)*4 + (+f.carbs)*4 + (+f.fat)*9);
    return `<div class="food-dropdown-item" onclick="ingSelect('${ctx}', ${f.id})">
      <div class="food-dropdown-name">${f.name}</div>
      <div class="food-dropdown-macros">每${f.serving_size||100}g · 蛋白 ${f.protein}g · 碳水 ${f.carbs}g · 脂 ${f.fat}g · ${cal}kcal${f.unit_name ? ` · 1${f.unit_name}=${f.unit_grams}g` : ''}</div>
    </div>`;
  }).join('');
}

function ingSelect(ctx, id) {
  const food = foodLibrary.find(x => x.id === id);
  if (!food) return;
  _ing[ctx].sel = food;
  document.getElementById(`${ctx}-food-search`).value = food.name;
  document.getElementById(`${ctx}-food-dropdown`).style.display = 'none';
  const unitSel = document.getElementById(`${ctx}-food-unit`);
  unitSel.innerHTML = '<option value="g">克</option>';
  if (food.unit_name && food.unit_grams) unitSel.innerHTML += `<option value="u">${food.unit_name}</option>`;
  document.getElementById(`${ctx}-food-amount`).focus();
}

function ingAdd(ctx) {
  const food = _ing[ctx].sel;
  if (!food) { showToast('请先搜索并选择食材', 'error'); return; }
  const amtVal = parseFloat(document.getElementById(`${ctx}-food-amount`).value);
  if (!amtVal || amtVal <= 0) { showToast('请输入有效的数量', 'error'); return; }
  const unit = document.getElementById(`${ctx}-food-unit`).value;
  const grams = unit === 'u' ? amtVal * food.unit_grams : amtVal;
  _ing[ctx].items.push({ food: { ...food }, grams, displayAmt: amtVal, displayUnit: unit === 'u' ? food.unit_name : 'g' });
  _ingResetInputs(ctx);
  ingRender(ctx);
  _ing[ctx].onChange();
}

function ingRemove(ctx, i) {
  _ing[ctx].items.splice(i, 1);
  ingRender(ctx);
  _ing[ctx].onChange();
}

function ingRender(ctx) {
  const el = document.getElementById(`${ctx}-food-list`);
  if (!el) return;
  const items = _ing[ctx].items;
  if (!items.length) { el.innerHTML = ''; return; }
  const r1 = v => Math.round(v * 10) / 10;
  const rows = items.map((item, i) => {
    const m = _ingMacros(item);
    const k = Math.round(m.p*4 + m.c*4 + m.f*9);
    const amtStr = item.displayUnit === 'g' ? `${item.grams}g` : `${item.displayAmt}${item.displayUnit}(${Math.round(item.grams)}g)`;
    return `<tr>
      <td class="nut-food-name-td"><span style="font-weight:600">${item.food.name}</span><br><span style="font-size:.7rem;color:var(--muted)">${amtStr}</span></td>
      <td>${r1(m.p)}</td><td>${r1(m.c)}</td><td>${r1(m.f)}</td><td>${k}</td>
      <td><button class="nut-food-remove" onclick="ingRemove('${ctx}', ${i})">✕</button></td>
    </tr>`;
  });
  const t = _ingTotals(ctx);
  el.innerHTML = `<table class="nut-food-table">
    <thead><tr><th style="text-align:left">食材</th><th>蛋白(g)</th><th>碳水(g)</th><th>脂肪(g)</th><th>热量</th><th></th></tr></thead>
    <tbody>${rows.join('')}
    <tr class="nut-food-total-row">
      <td style="text-align:left">合计 ${Math.round(t.g)}g</td>
      <td>${r1(t.p)}</td><td>${r1(t.c)}</td><td>${r1(t.f)}</td><td>${Math.round(t.p*4 + t.c*4 + t.f*9)}</td><td></td>
    </tr></tbody>
  </table>`;
}

function recalcMpTotals() {
  if (!_ing.mp.items.length) return;
  const t = _ingTotals('mp');
  document.getElementById('mealprep-editor-protein').value = Math.round(t.p * 10) / 10 || '';
  document.getElementById('mealprep-editor-carbs').value   = Math.round(t.c * 10) / 10 || '';
  document.getElementById('mealprep-editor-fat').value     = Math.round(t.f * 10) / 10 || '';
  updateMealPrepPerPortion();
}

// ── Food Picker (Nutrition Log) ──
function onFoodSearchInput(q) {
  const dd = document.getElementById('food-search-dropdown');
  if (!q.trim()) { dd.style.display = 'none'; _selectedFood = null; return; }
  const matches = foodLibrary.filter(f => f.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  if (!matches.length) { dd.style.display = 'none'; return; }
  dd.style.display = 'block';
  dd.innerHTML = matches.map(f => {
    const cal = Math.round((+f.protein)*4 + (+f.carbs)*4 + (+f.fat)*9);
    return `<div class="food-dropdown-item" onclick="selectFoodFromDropdown(${f.id})">
      <div class="food-dropdown-name">${f.name}</div>
      <div class="food-dropdown-macros">每${f.serving_size||100}g · 蛋白 ${f.protein}g · 碳水 ${f.carbs}g · 脂 ${f.fat}g · ${cal}kcal${f.unit_name ? ` · 1${f.unit_name}=${f.unit_grams}g` : ''}</div>
    </div>`;
  }).join('');
}

function selectFoodFromDropdown(id) {
  _selectedFood = foodLibrary.find(x => x.id === id);
  if (!_selectedFood) return;
  document.getElementById('food-search-input').value = _selectedFood.name;
  document.getElementById('food-search-dropdown').style.display = 'none';
  const unitSel = document.getElementById('food-amount-unit');
  unitSel.innerHTML = '<option value="g">克</option>';
  if (_selectedFood.unit_name && _selectedFood.unit_grams) {
    unitSel.innerHTML += `<option value="u">${_selectedFood.unit_name}</option>`;
  }
  document.getElementById('food-amount-input').focus();
}

function addFoodToLog() {
  if (!_selectedFood) { showToast('请先搜索并选择食物', 'error'); return; }
  const amtVal = parseFloat(document.getElementById('food-amount-input').value);
  if (!amtVal || amtVal <= 0) { showToast('请输入有效的数量', 'error'); return; }
  const unit = document.getElementById('food-amount-unit').value;
  const grams = unit === 'u' ? amtVal * _selectedFood.unit_grams : amtVal;
  nutFoodItems.push({ food: { ..._selectedFood }, grams, displayAmt: amtVal, displayUnit: unit === 'u' ? _selectedFood.unit_name : 'g' });
  _selectedFood = null;
  document.getElementById('food-search-input').value = '';
  document.getElementById('food-amount-input').value = '';
  document.getElementById('food-amount-unit').innerHTML = '<option value="g">克</option>';
  document.getElementById('food-search-dropdown').style.display = 'none';
  renderNutFoodList();
  recalcNutritionFromFoods();
}

function removeNutFood(i) {
  nutFoodItems.splice(i, 1);
  renderNutFoodList();
  recalcNutritionFromFoods();
}

function renderNutFoodList() {
  const el = document.getElementById('nut-food-list');
  if (!el) return;
  if (!nutFoodItems.length) { el.innerHTML = ''; return; }
  let tp = 0, tc = 0, tf = 0;
  const rows = nutFoodItems.map((item, i) => {
    const r = item.grams / (item.food.serving_size || 100);
    const p = Math.round(item.food.protein * r * 10) / 10;
    const c = Math.round(item.food.carbs   * r * 10) / 10;
    const f = Math.round(item.food.fat     * r * 10) / 10;
    const k = Math.round(p*4 + c*4 + f*9);
    tp += p; tc += c; tf += f;
    const amtStr = item.isMealPrep ? `${item.displayAmt}${item.displayUnit}` :
                   item.displayUnit === 'g' ? `${item.grams}g` : `${item.displayAmt}${item.displayUnit}(${Math.round(item.grams)}g)`;
    return `<tr>
      <td class="nut-food-name-td"><span style="font-weight:600">${item.food.name}</span><br><span style="font-size:.7rem;color:var(--muted)">${amtStr}</span></td>
      <td>${p}</td><td>${c}</td><td>${f}</td><td>${k}</td>
      <td><button class="nut-food-remove" onclick="removeNutFood(${i})">✕</button></td>
    </tr>`;
  });
  tp = Math.round(tp*10)/10; tc = Math.round(tc*10)/10; tf = Math.round(tf*10)/10;
  const tk = Math.round(tp*4 + tc*4 + tf*9);
  el.innerHTML = `<table class="nut-food-table">
    <thead><tr><th style="text-align:left">食物</th><th>蛋白(g)</th><th>碳水(g)</th><th>脂肪(g)</th><th>热量</th><th></th></tr></thead>
    <tbody>${rows.join('')}
    <tr class="nut-food-total-row">
      <td style="text-align:left">合计</td>
      <td>${tp}</td><td>${tc}</td><td>${tf}</td><td>${tk}kcal</td><td></td>
    </tr></tbody>
  </table>`;
}

function recalcNutritionFromFoods() {
  if (!nutFoodItems.length) return;
  let tp = 0, tc = 0, tf = 0;
  nutFoodItems.forEach(item => {
    const r = item.grams / (item.food.serving_size || 100);
    tp += item.food.protein * r;
    tc += item.food.carbs   * r;
    tf += item.food.fat     * r;
  });
  document.getElementById('nut-protein').value = Math.round(tp * 10) / 10 || '';
  document.getElementById('nut-carbs').value   = Math.round(tc * 10) / 10 || '';
  document.getElementById('nut-fat').value     = Math.round(tf * 10) / 10 || '';
  calcCalories();
}

// ── Nutrition Calc ──
function calcCalories() {
  const p = parseFloat(document.getElementById('nut-protein').value) || 0;
  const c = parseFloat(document.getElementById('nut-carbs').value) || 0;
  const f = parseFloat(document.getElementById('nut-fat').value) || 0;
  const kcal = Math.round(p * 4 + c * 4 + f * 9);
  const hint = document.getElementById('calc-hint');
  if (p || c || f) {
    hint.textContent = `预估热量：${kcal} kcal（蛋白质 ${p*4} + 碳水 ${c*4} + 脂肪 ${f*9}）`;
    if (!document.getElementById('nut-calories').value) {
      document.getElementById('nut-calories').placeholder = kcal;
    }
  } else {
    hint.textContent = '';
  }
}

// ── Save Nutrition ──
async function saveNutrition() {
  if (!checkReady()) return;
  const p = parseFloat(document.getElementById('nut-protein').value) || 0;
  const c = parseFloat(document.getElementById('nut-carbs').value) || 0;
  const f = parseFloat(document.getElementById('nut-fat').value) || 0;
  if (!p && !c && !f) { showToast('请填写至少一项营养数据', 'error'); return; }
  const kcalField = parseInt(document.getElementById('nut-calories').value);
  const kcalCalc  = Math.round(p * 4 + c * 4 + f * 9);
  const btn = document.getElementById('nutrition-save-btn');
  setLoading(btn, true, '保存中…');
  try {
    await sbPost('nutrition_logs', {
      date:       document.getElementById('nut-date').value,
      protein:    p, carbs: c, fat: f,
      calories:   kcalField || kcalCalc,
      notes:      document.getElementById('nut-notes').value.trim(),
      food_items: nutFoodItems.map(item => {
        const r = item.grams / (item.food.serving_size || 100);
        const amount = item.isMealPrep ? `${item.displayAmt}份`
          : item.displayUnit === 'g' ? null : `${item.displayAmt}${item.displayUnit}`;
        return { name: item.food.name, grams: item.grams, ...(amount && { amount }),
          protein: Math.round(item.food.protein * r * 10)/10,
          carbs:   Math.round(item.food.carbs   * r * 10)/10,
          fat:     Math.round(item.food.fat     * r * 10)/10 };
      })
    });
    showToast('✓ 营养记录已保存', 'success');
    nutFoodItems = [];
    renderNutFoodList();
    ['nut-protein','nut-carbs','nut-fat','nut-calories','nut-notes'].forEach(id => {
      const el = document.getElementById(id);
      el.value = ''; if (el.placeholder && id !== 'nut-calories') el.placeholder = '0';
    });
    document.getElementById('calc-hint').textContent = '';
    setTodayDates();
    loadTodayNutrition();
  } catch (e) { showToast('保存失败：' + e.message, 'error'); }
  finally { setLoading(btn, false, '保存营养记录'); }
}

// ── Save Body Metrics ──
async function saveBodyMetrics() {
  if (!checkReady()) return;
  const w     = parseFloat(document.getElementById('body-weight').value);
  const bf    = parseFloat(document.getElementById('body-fat').value);
  const waist = parseFloat(document.getElementById('body-waist').value);
  const hip   = parseFloat(document.getElementById('body-hip').value);
  const girth = _girthPayload('body');
  if (!w && !bf && !waist && !hip && !Object.keys(girth).length) { showToast('请至少填写一项体测数据', 'error'); return; }
  const date = document.getElementById('body-date').value;
  const time = document.getElementById('body-time').value || '00:00';
  const btn = document.getElementById('body-save-btn');
  setLoading(btn, true, '保存中…');
  try {
    await sbPost('body_metrics', {
      measured_at: `${date}T${time}:00`,
      weight:   w     || null,
      body_fat: bf    || null,
      waist:    waist || null,
      hip:      hip   || null,
      ...girth,
      notes:    document.getElementById('body-notes').value.trim()
    });
    showToast('✓ 体测数据已保存', 'success');
    ['body-weight','body-fat','body-waist','body-hip','body-chest','body-thigh','body-arm','body-notes'].forEach(id => document.getElementById(id).value = '');
    setTodayDates();
  } catch (e) { showToast(_girthError(e), 'error'); }
  finally { setLoading(btn, false, '保存体测数据'); }
}

const GIRTH_FIELDS = [['chest', '胸围'], ['thigh', '大腿围'], ['arm', '手臂围']];
const GIRTH_SQL = 'ALTER TABLE body_metrics ADD COLUMN IF NOT EXISTS chest DECIMAL(5,1), ADD COLUMN IF NOT EXISTS thigh DECIMAL(5,1), ADD COLUMN IF NOT EXISTS arm DECIMAL(5,1);';

// Only sends filled fields (plus clears on columns the record already has), so databases without the new columns keep working.
function _girthPayload(prefix, record = null) {
  const out = {};
  GIRTH_FIELDS.forEach(([k]) => {
    const v = parseFloat(document.getElementById(`${prefix}-${k}`).value);
    if (v) out[k] = v;
    else if (record && k in record) out[k] = null;
  });
  return out;
}

function _girthError(e) {
  const m = e.message || '';
  return GIRTH_FIELDS.some(([k]) => m.includes(k))
    ? `保存失败：数据库还没有胸围/大腿围/手臂围这几列，请先在 Supabase SQL Editor 执行：${GIRTH_SQL}`
    : '保存失败：' + m;
}

// ── Body Tag Buttons ──
function toggleBodyTag(tag) {
  const el = document.getElementById('body-notes');
  const btn = [...document.querySelectorAll('.body-tag')].find(b => b.textContent === tag);
  const current = el.value;
  const hasTag = current.includes(tag);
  if (hasTag) {
    el.value = current.replace(new RegExp(`\\s*${tag}\\s*`, 'g'), ' ').trim();
    if (btn) btn.classList.remove('active');
  } else {
    el.value = current ? `${current.trim()} ${tag}` : tag;
    if (btn) btn.classList.add('active');
  }
}

// ── Body Chart ──
function setBodyChartRange(days) {
  const to   = localDate();
  const from = localDate(new Date(Date.now() - (days - 1) * 86400000));
  document.getElementById('b-chart-from').value = from;
  document.getElementById('b-chart-to').value   = to;
  renderBodyChart();
}

function selectBodyMetric(btn) {
  document.querySelectorAll('#body-chart-metric-row .chart-metric-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderBodyChart();
}

function selectChartPeriod(btn) {
  document.querySelectorAll('#body-chart-period-row .chart-period-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderBodyChart();
}

function _weekMonday(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  const day = d.getDay();
  d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  return d.toISOString().slice(0, 10);
}

function _groupByPeriod(points, period) {
  if (period === 'daily') return points;
  const groups = {};
  points.forEach(p => {
    const key = period === 'weekly' ? _weekMonday(p.x) : p.x.slice(0, 7);
    if (!groups[key]) groups[key] = [];
    groups[key].push(p.y);
  });
  return Object.entries(groups).sort().map(([key, vals]) => ({
    x: key,
    y: Math.round(vals.reduce((s, v) => s + v, 0) / vals.length * 10) / 10
  }));
}

async function loadBodyChart() {
  if (!cachedHistory.body.length) {
    try { await loadHistoryType('body'); } catch {}
  }
  if (!document.getElementById('b-chart-from').value) setBodyChartRange(30);
  else renderBodyChart();
}

function renderBodyChart() {
  const canvas = document.getElementById('body-chart-canvas');
  if (!canvas) return;
  const metric = document.querySelector('#body-chart-metric-row .chart-metric-btn.active')?.dataset.metric || 'weight';
  const period = document.querySelector('#body-chart-period-row .chart-period-btn.active')?.dataset.period || 'daily';
  const from = document.getElementById('b-chart-from')?.value || '';
  const to   = document.getElementById('b-chart-to')?.value   || '';

  let data = (cachedHistory.body || []).filter(r => {
    const d = (r.measured_at || '').slice(0, 10);
    return r[metric] != null && (!from || d >= from) && (!to || d <= to);
  }).slice().sort((a, b) => a.measured_at < b.measured_at ? -1 : 1);

  const COLORS = { weight_am: '#f97316', weight_pm: '#a78bfa', body_fat: '#22c55e', waist: '#3b82f6', hip: '#ec4899', chest: '#eab308', thigh: '#14b8a6', arm: '#f43f5e' };
  const LABELS = { weight: '体重 (kg)', body_fat: '体脂率 (%)', waist: '腰围 (cm)', hip: '臀围 (cm)', chest: '胸围 (cm)', thigh: '大腿围 (cm)', arm: '手臂围 (cm)' };

  let series = [];
  if (metric === 'weight' && period === 'daily') {
    const am = [], pm = [];
    data.forEach(r => {
      const time = (r.measured_at || '').slice(11, 16) || '00:00';
      const pt = { x: r.measured_at.slice(0, 10), y: parseFloat(r.weight) };
      (time < '12:00' ? am : pm).push(pt);
    });
    if (am.length) series.push({ label: '早上', color: COLORS.weight_am, points: am });
    if (pm.length) series.push({ label: '晚上', color: COLORS.weight_pm, points: pm });
    if (!series.length) series = [{ label: '体重', color: COLORS.weight_am, points: [] }];
  } else {
    const byDay = {};
    data.forEach(r => {
      const d = r.measured_at.slice(0, 10);
      if (!byDay[d]) byDay[d] = [];
      byDay[d].push(parseFloat(r[metric]));
    });
    const daily = Object.entries(byDay).sort().map(([x, vals]) => ({
      x, y: Math.round(vals.reduce((s, v) => s + v, 0) / vals.length * 10) / 10
    }));
    const points = _groupByPeriod(daily, period);
    const label = period === 'weekly' ? `${LABELS[metric]}（周均）` : period === 'monthly' ? `${LABELS[metric]}（月均）` : LABELS[metric];
    series = [{ label, color: COLORS[metric] || '#f97316', points }];
  }

  _drawLineChart(canvas, series, { title: LABELS[metric] });

  const legendEl = document.getElementById('body-chart-legend');
  if (legendEl) {
    legendEl.innerHTML = series.map(s =>
      `<span class="chart-legend-item"><span class="chart-legend-dot" style="background:${s.color}"></span>${s.label}</span>`
    ).join('');
  }
}

// ── Body Chart (zoomable, interactive) ──
const _bc = {
  canvas: null, series: [], title: '',
  allDates: [], vis: [0, 0],
  tip: null,          // { xi, date, entries }
  _pinch: null,       // { dist, midFrac, visStart, visEnd }
  _drag: null,        // { startX, visStart, visEnd }
  _bound: false,
};

function _drawLineChart(canvas, series, { title = '' } = {}) {
  const allDates = [...new Set(series.flatMap(s => s.points.map(p => p.x)))].sort();
  // Only reset vis when data changes
  if (_bc.canvas !== canvas || JSON.stringify(allDates) !== JSON.stringify(_bc.allDates)) {
    _bc.vis = [0, Math.max(0, allDates.length - 1)];
    _bc.tip = null;
  }
  _bc.canvas = canvas;
  _bc.series = series;
  _bc.title  = title;
  _bc.allDates = allDates;
  _bcDraw();
  if (!_bc._bound) { _bcBind(); _bc._bound = true; }
}

function _bcDraw() {
  const { canvas, series, title, allDates, vis, tip } = _bc;
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = canvas.offsetWidth || 320;
  const H = canvas.offsetHeight || 260;
  canvas.width  = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const PAD = { top: 28, right: 18, bottom: 44, left: 46 };
  const cW = W - PAD.left - PAD.right;
  const cH = H - PAD.top  - PAD.bottom;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, W, H);

  const allPts = series.flatMap(s => s.points).filter(p => p.y != null);
  if (!allPts.length) {
    ctx.fillStyle = '#94a3b8'; ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('暂无数据，请刷新历史后切换到此标签', W / 2, H / 2);
    return;
  }

  // Visible slice
  const visDates = allDates.slice(vis[0], vis[1] + 1);
  const visSet   = new Set(visDates);
  const visPts   = series.flatMap(s => s.points).filter(p => visSet.has(p.x) && p.y != null);
  if (!visPts.length) return;

  const yVals = visPts.map(p => p.y);
  const yMin = Math.min(...yVals), yMax = Math.max(...yVals);
  const yPad = (yMax - yMin) * 0.15 || 1;
  const yLo = yMin - yPad, yHi = yMax + yPad;

  const xOf = i => PAD.left + (visDates.length > 1 ? (i / (visDates.length - 1)) * cW : cW / 2);
  const yOf = v => PAD.top  + cH - ((v - yLo) / (yHi - yLo)) * cH;

  // Y grid
  ctx.font = '10px sans-serif';
  for (let i = 0; i <= 5; i++) {
    const v = yLo + (i / 5) * (yHi - yLo);
    const y = yOf(v);
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(PAD.left, y); ctx.lineTo(PAD.left + cW, y); ctx.stroke();
    ctx.fillStyle = '#94a3b8'; ctx.textAlign = 'right';
    ctx.fillText(v.toFixed(1), PAD.left - 4, y + 3.5);
  }

  // X labels
  const maxLabels = Math.max(2, Math.floor(cW / 52));
  const step = Math.ceil(visDates.length / maxLabels);
  ctx.fillStyle = '#94a3b8'; ctx.textAlign = 'center'; ctx.font = '10px sans-serif';
  visDates.forEach((d, i) => {
    if (i % step !== 0 && i !== visDates.length - 1) return;
    ctx.fillText(d.slice(5), xOf(i), H - PAD.bottom + 16);
  });

  // Axes
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD.left, PAD.top); ctx.lineTo(PAD.left, PAD.top + cH);
  ctx.lineTo(PAD.left + cW, PAD.top + cH);
  ctx.stroke();

  // Zoom hint when zoomed in
  if (vis[0] > 0 || vis[1] < allDates.length - 1) {
    ctx.fillStyle = 'rgba(249,115,22,.5)'; ctx.font = '9px sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(`${visDates[0].slice(5)} – ${visDates[visDates.length-1].slice(5)}  双指缩放`, W - PAD.right, PAD.top - 6);
  }

  // Series
  const dotMap = []; // {x, y, date, s} for hit testing
  series.forEach(s => {
    const pts = s.points.filter(p => visSet.has(p.x) && p.y != null)
      .map(p => ({ xi: visDates.indexOf(p.x), y: p.y, date: p.x }))
      .filter(p => p.xi >= 0);
    if (!pts.length) return;
    ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => {
      const x = xOf(p.xi), y = yOf(p.y);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
    pts.forEach(p => {
      const x = xOf(p.xi), y = yOf(p.y);
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = s.color; ctx.fill();
      dotMap.push({ x, y, date: p.date, y_val: p.y, color: s.color, label: s.label });
    });
  });
  _bc._dotMap = dotMap; _bc._PAD = PAD; _bc._W = W; _bc._H = H;

  // Tooltip
  if (tip) {
    const tx = tip.cx, ty_base = tip.cy;
    const TW = 120, TH = 16 + tip.entries.length * 18;
    let bx = Math.min(tx + 10, W - TW - 6);
    let by = Math.max(PAD.top, ty_base - TH / 2);
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(bx, by, TW, TH, 6) : ctx.rect(bx, by, TW, TH);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(tip.date, bx + 8, by + 13);
    tip.entries.forEach((e, i) => {
      ctx.fillStyle = e.color; ctx.font = '10px sans-serif';
      ctx.fillText(`${e.label}: ${e.y}`, bx + 8, by + 13 + (i + 1) * 18);
    });
    // Crosshair
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1; ctx.setLineDash([3,3]);
    ctx.beginPath(); ctx.moveTo(tip.cx, PAD.top); ctx.lineTo(tip.cx, PAD.top + cH); ctx.stroke();
    ctx.setLineDash([]);
  }

  // Title
  if (title) {
    ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left'; ctx.fillText(title, PAD.left, 18);
  }
}

function _bcBind() {
  const c = _bc.canvas;

  // Click / tap → tooltip
  function _bcHit(ex, ey) {
    const rect = c.getBoundingClientRect();
    const cx = ex - rect.left, cy = ey - rect.top;
    const dots = _bc._dotMap || [];
    let best = null, bestD = 24;
    dots.forEach(d => {
      const dx = d.x - cx, dy = d.y - cy;
      const dist = Math.sqrt(dx*dx + dy*dy);
      if (dist < bestD) { bestD = dist; best = d; }
    });
    if (best) {
      // Collect all series values for same date
      const entries = dots.filter(d => d.date === best.date)
        .map(d => ({ label: d.label, color: d.color, y: d.y_val }));
      _bc.tip = { cx: best.x, cy: best.y, date: best.date, entries };
    } else {
      _bc.tip = null;
    }
    _bcDraw();
  }

  c.addEventListener('click', e => _bcHit(e.clientX, e.clientY));

  // Touch tap
  let _tapTimer = null;
  c.addEventListener('touchend', e => {
    if (e.changedTouches.length === 1 && !_bc._drag && !_bc._pinch) {
      const t = e.changedTouches[0];
      _bcHit(t.clientX, t.clientY);
    }
    _bc._drag = null; _bc._pinch = null;
  });

  // Touch start
  c.addEventListener('touchstart', e => {
    e.preventDefault();
    _bc.tip = null;
    if (e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      const dist = Math.sqrt(dx*dx + dy*dy);
      const rect = c.getBoundingClientRect();
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
      const midFrac = (midX - (_bc._PAD||{left:46}).left) / ((_bc._W||320) - (_bc._PAD||{left:46}).left - 18);
      _bc._pinch = { dist, midFrac: Math.max(0, Math.min(1, midFrac)), visStart: _bc.vis[0], visEnd: _bc.vis[1] };
      _bc._drag = null;
    } else if (e.touches.length === 1) {
      const rect = c.getBoundingClientRect();
      const x = e.touches[0].clientX - rect.left;
      _bc._drag = { startX: x, visStart: _bc.vis[0], visEnd: _bc.vis[1] };
      _bc._pinch = null;
    }
  }, { passive: false });

  // Touch move
  c.addEventListener('touchmove', e => {
    e.preventDefault();
    const n = _bc.allDates.length;
    if (!n) return;
    if (e.touches.length === 2 && _bc._pinch) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      const newDist = Math.sqrt(dx*dx + dy*dy);
      const scale = _bc._pinch.dist / Math.max(1, newDist); // > 1 = pinch in = zoom in
      const span0 = _bc._pinch.visEnd - _bc._pinch.visStart;
      const newSpan = Math.max(1, Math.min(n - 1, Math.round(span0 * scale)));
      const mid = _bc._pinch.visStart + _bc._pinch.midFrac * span0;
      let s = Math.round(mid - _bc._pinch.midFrac * newSpan);
      let e2 = s + newSpan;
      if (s < 0) { s = 0; e2 = newSpan; }
      if (e2 >= n) { e2 = n - 1; s = Math.max(0, e2 - newSpan); }
      _bc.vis = [s, e2];
      _bcDraw();
    } else if (e.touches.length === 1 && _bc._drag) {
      const rect = c.getBoundingClientRect();
      const x = e.touches[0].clientX - rect.left;
      const cW = (_bc._W || 320) - (_bc._PAD||{left:46}).left - 18;
      const span = _bc._drag.visEnd - _bc._drag.visStart;
      const dx = x - _bc._drag.startX;
      const shift = -Math.round((dx / cW) * span);
      let s = _bc._drag.visStart + shift;
      let e2 = _bc._drag.visEnd + shift;
      if (s < 0) { s = 0; e2 = span; }
      if (e2 >= n) { e2 = n - 1; s = Math.max(0, e2 - span); }
      _bc.vis = [s, e2];
      _bcDraw();
    }
  }, { passive: false });
}

// ── History ──
let cachedHistory = { workout: [], nutrition: [], body: [] };

function setFilter(f) {
  currentFilter = f;
  // filter buttons removed in new layout; kept as no-op to avoid errors from any lingering calls
}

async function loadHistoryType(type) {
  const listIds = { workout: 'w-history-list', nutrition: 'n-history-list', body: 'b-history-list' };
  const el = document.getElementById(listIds[type]);
  if (!el) return;
  el.innerHTML = '<div class="empty-state">加载中…</div>';
  try {
    if (type === 'workout') {
      cachedHistory.workout = await sbGet('workout_logs', 'select=*&order=date.desc,created_at.desc&limit=100');
    } else if (type === 'nutrition') {
      cachedHistory.nutrition = await sbGet('nutrition_logs', 'select=*&order=date.desc,created_at.desc&limit=100');
    } else if (type === 'body') {
      cachedHistory.body = await sbGet('body_metrics', 'select=*&order=measured_at.desc&limit=100');
      renderBodyChart();
    }
    renderTypeHistory(type);
  } catch(e) {
    el.innerHTML = `<div class="empty-state" style="color:#f87171">加载失败：${e.message}</div>`;
  }
}

async function loadHistory() {
  try {
    const [workouts, nutrition, body] = await Promise.all([
      sbGet('workout_logs',  'select=*&order=date.desc,created_at.desc&limit=100'),
      sbGet('nutrition_logs','select=*&order=date.desc,created_at.desc&limit=100'),
      sbGet('body_metrics',  'select=*&order=measured_at.desc&limit=100')
    ]);
    cachedHistory = { workout: workouts, nutrition, body };
    renderTypeHistory('workout');
    renderTypeHistory('nutrition');
    renderTypeHistory('body');
  } catch(e) { /* silent */ }
}

function renderTypeHistory(type) {
  const listIds = { workout: 'w-history-list', nutrition: 'n-history-list', body: 'b-history-list' };
  const el = document.getElementById(listIds[type]);
  if (!el) return;
  const allData = (cachedHistory[type] || []).filter(r => type !== 'nutrition' || !_isSkippedRecord(r));
  if (!allData.length) { el.innerHTML = '<div class="empty-state">暂无记录，点刷新加载</div>'; return; }
  const data = _filterByRange(allData, type);
  if (!data.length) { el.innerHTML = '<div class="empty-state">该日期范围内暂无记录</div>'; return; }
  el.innerHTML = data.map(r => renderCard({ ...r, _type: type })).join('');
  if (type === 'nutrition') renderDailySummary(data);
  if (type === 'workout')   renderWorkoutCalendar();
}

// ── Workout Calendar ──
let _calYear = null, _calMonth = null;
function renderWorkoutCalendar() {
  const el = document.getElementById('workout-calendar');
  if (!el) return;
  const now = new Date();
  if (_calYear === null) _calYear = now.getFullYear();
  if (_calMonth === null) _calMonth = now.getMonth();

  // date → workout_type map (if multiple on same day, prefer 力量+有氧)
  const typeMap = {};
  (cachedHistory.workout || []).forEach(r => {
    if (!r.date) return;
    const prev = typeMap[r.date];
    const cur  = r.workout_type || '力量训练';
    if (!prev) { typeMap[r.date] = cur; return; }
    if (prev !== cur) typeMap[r.date] = '力量+有氧';
  });

  const year = _calYear, month = _calMonth;
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = localDate();
  const monthNames = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];

  let cells = Array(firstDow).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    cells.push({ d, ds, type: typeMap[ds] });
  }

  el.innerHTML = `<div class="cal-wrap">
    <div class="cal-header">
      <button class="cal-nav" onclick="shiftCalMonth(-1)">‹</button>
      <span class="cal-title">${year}年${monthNames[month]}</span>
      <button class="cal-nav" onclick="shiftCalMonth(1)">›</button>
    </div>
    <div class="cal-grid">
      ${['日','一','二','三','四','五','六'].map(d => `<div class="cal-dow">${d}</div>`).join('')}
      ${cells.map(c => {
        if (!c) return '<div class="cal-cell empty"></div>';
        const isToday = c.ds === todayStr;
        const typeCls = c.type === '有氧训练' ? 'has-cardio' : c.type === '力量+有氧' ? 'has-both' : c.type ? 'has-strength' : '';
        const dotType = c.type === '有氧训练' ? 'cardio' : c.type === '力量+有氧' ? 'both' : c.type ? 'strength' : '';
        return `<div class="cal-cell ${typeCls}${isToday ? ' today' : ''}">
          <span class="cal-day-num">${c.d}</span>
          ${dotType ? `<div class="cal-dot ${dotType}"></div>` : ''}
        </div>`;
      }).join('')}
    </div>
    <div class="cal-legend">
      <span class="cal-legend-item"><span class="cal-dot strength"></span>力量训练</span>
      <span class="cal-legend-item"><span class="cal-dot cardio"></span>有氧训练</span>
      <span class="cal-legend-item"><span class="cal-dot both"></span>力量+有氧</span>
    </div>
  </div>`;
}
function shiftCalMonth(delta) {
  _calMonth += delta;
  if (_calMonth > 11) { _calMonth = 0; _calYear++; }
  if (_calMonth < 0)  { _calMonth = 11; _calYear--; }
  renderWorkoutCalendar();
}

function renderDailySummary(records) {
  const el = document.getElementById('n-daily-summary');
  if (!el) return;
  // group by date, sum macros
  const byDate = {};
  records.forEach(r => {
    const d = r.date;
    if (!byDate[d]) byDate[d] = { calories: 0, protein: 0, carbs: 0, fat: 0, count: 0 };
    byDate[d].calories += +r.calories || 0;
    byDate[d].protein  += +r.protein  || 0;
    byDate[d].carbs    += +r.carbs    || 0;
    byDate[d].fat      += +r.fat      || 0;
    byDate[d].count++;
  });
  const dates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));
  if (!dates.length) { el.innerHTML = ''; return; }
  el.innerHTML = `
    <div class="daily-summary-card">
      <div class="daily-summary-title">每日摄入汇总</div>
      ${dates.map(d => {
        const s = byDate[d];
        return `<div class="daily-summary-row">
          <span class="daily-summary-date">${d}</span>
          <span class="daily-summary-kcal">🔥 ${Math.round(s.calories)}</span>
          <span class="daily-summary-macro">蛋白 ${Math.round(s.protein)}g</span>
          <span class="daily-summary-macro">碳水 ${Math.round(s.carbs)}g</span>
          <span class="daily-summary-macro">脂肪 ${Math.round(s.fat)}g</span>
          ${s.count > 1 ? `<span class="daily-summary-count">${s.count}条</span>` : ''}
        </div>`;
      }).join('')}
    </div>`;
}

function renderHistoryView() {
  renderTypeHistory('workout');
  renderTypeHistory('nutrition');
  renderTypeHistory('body');
}

function actionBtns(type, id) {
  return `<span class="card-actions">
    <button class="card-action-btn" title="编辑" onclick="openEditModal('${type}',${id})">✏️</button>
    <button class="card-action-btn del" title="删除" onclick="deleteRecord('${type}',${id})">🗑️</button>
  </span>`;
}

function renderCard(r) {
  if (r._type === 'workout') {
    const exLines = (r.exercises || []).map(ex => {
      let detail = '';
      if (ex.duration_min || ex.calories) {
        detail = [ex.duration_min && `${ex.duration_min}分钟`, ex.calories && `${ex.calories}kcal`].filter(Boolean).join(' · ');
      } else {
        detail = (ex.sets || []).map(s =>
          `${s.reps || '?'}次${s.weight ? '×' + s.weight + 'lb' : ''}`).join(' / ');
      }
      const noteStr = ex.notes ? ` <span class="history-ex-note">${ex.notes}</span>` : '';
      const restStr = ex.rest  ? ` <span class="history-ex-note">⏱${ex.rest}</span>` : '';
      return `<div class="history-ex"><strong>${ex.name}</strong>${detail ? '：' + detail : ''}${noteStr}${restStr}</div>`;
    }).join('');
    const wtBadge = r.workout_type === '有氧训练'  ? `<span class="badge-cardio">🏃 有氧</span>`
                  : r.workout_type === '力量+有氧' ? `<span class="badge-both">⚡ 力量+有氧</span>`
                  : `<span class="badge-strength">🏋️ 力量</span>`;
    return `<div class="history-card">
      <div class="history-card-header">
        <span class="history-date">${r.date}</span>
        <span style="display:flex;gap:.3rem;align-items:center">
          ${wtBadge}
          <span class="history-meta">${r.duration ? r.duration + ' min' : ''}</span>
          ${actionBtns('workout', r.id)}
        </span>
      </div>
      <div class="history-body">
        ${exLines || '<span style="color:var(--muted);font-size:.83rem">无动作记录</span>'}
        ${r.notes ? `<div class="history-notes">${r.notes}</div>` : ''}
      </div>
    </div>`;
  }
  if (r._type === 'nutrition') {
    return `<div class="history-card type-nutrition">
      <div class="history-card-header">
        <span class="history-date">${r.date}</span>
        <span style="display:flex;gap:.3rem;align-items:center">
          <span class="history-type-badge">营养</span>
          ${actionBtns('nutrition', r.id)}
        </span>
      </div>
      <div class="history-body">
        <div class="macro-summary">
          <span class="macro-pill k">🔥 ${r.calories} kcal</span>
          <span class="macro-pill p">蛋白质 ${r.protein}g</span>
          <span class="macro-pill c">碳水 ${r.carbs}g</span>
          <span class="macro-pill f">脂肪 ${r.fat}g</span>
        </div>
        ${Array.isArray(r.food_items) && r.food_items.length ? `<div class="history-food-items">${r.food_items.map(fi => `<span class="history-food-tag">${fi.name} ${_foodAmount(fi)}</span>`).join('')}</div>` : ''}
        ${r.notes ? `<div class="history-notes">${r.notes}</div>` : ''}
      </div>
    </div>`;
  }
  if (r._type === 'body') {
    const dt = new Date(r.measured_at);
    const dateStr = dt.toLocaleDateString('zh-CN', { month:'2-digit', day:'2-digit' });
    const timeStr = dt.toLocaleTimeString('zh-CN', { hour:'2-digit', minute:'2-digit' });
    return `<div class="history-card type-body">
      <div class="history-card-header">
        <span class="history-date">${dateStr} ${timeStr}</span>
        <span style="display:flex;gap:.3rem;align-items:center">
          <span class="history-type-badge">体测</span>
          ${actionBtns('body', r.id)}
        </span>
      </div>
      <div class="history-body">
        <div class="metric-row">
          ${r.weight   ? `<span class="metric-val w">${r.weight}</span><span class="metric-label">kg</span>` : ''}
          ${r.body_fat ? `<span class="metric-val bf" style="margin-left:.5rem">${r.body_fat}</span><span class="metric-label">% 体脂</span>` : ''}
          ${r.waist    ? `<span class="metric-val" style="margin-left:.5rem;color:var(--purple)">${r.waist}</span><span class="metric-label">cm 腰</span>` : ''}
          ${r.hip      ? `<span class="metric-val" style="margin-left:.5rem;color:var(--blue)">${r.hip}</span><span class="metric-label">cm 臀</span>` : ''}
          ${r.chest    ? `<span class="metric-val" style="margin-left:.5rem;color:var(--blue)">${r.chest}</span><span class="metric-label">cm 胸</span>` : ''}
          ${r.thigh    ? `<span class="metric-val" style="margin-left:.5rem;color:var(--blue)">${r.thigh}</span><span class="metric-label">cm 腿</span>` : ''}
          ${r.arm      ? `<span class="metric-val" style="margin-left:.5rem;color:var(--blue)">${r.arm}</span><span class="metric-label">cm 臂</span>` : ''}
        </div>
        ${r.notes ? `<div class="history-notes">${r.notes}</div>` : ''}
      </div>
    </div>`;
  }
  return '';
}

// ── Export CSV ──
function _filterByRange(data, type) {
  const pfx = { workout: 'w', nutrition: 'n', body: 'b' }[type] || 'w';
  const from = document.getElementById(`${pfx}-export-from`)?.value;
  const to   = document.getElementById(`${pfx}-export-to`)?.value;
  if (!from && !to) return data;
  return data.filter(r => {
    const d = type === 'body' ? (r.measured_at || '').slice(0, 10) : r.date;
    return (!from || d >= from) && (!to || d <= to);
  });
}
function setExportRange7(type) {
  const pfx = { workout: 'w', nutrition: 'n', body: 'b' }[type] || 'w';
  const to   = localDate();
  const from = localDate(new Date(Date.now() - 6 * 86400000));
  const fromEl = document.getElementById(`${pfx}-export-from`);
  const toEl   = document.getElementById(`${pfx}-export-to`);
  if (fromEl) fromEl.value = from;
  if (toEl)   toEl.value   = to;
}
async function copyHistoryJSON() {
  if (!cachedHistory.workout.length && !cachedHistory.nutrition.length && !cachedHistory.body.length) {
    try { await loadHistory(); } catch {}
  }
  const result = {};
  ['workout', 'nutrition', 'body'].forEach(t => { result[t] = _filterByRange(cachedHistory[t] || [], t); });
  try {
    await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
    showToast('✓ JSON 已复制到剪贴板', 'success');
  } catch { showToast('复制失败，请检查浏览器权限', 'error'); }
}
function exportCSV(type) {
  const all = cachedHistory[type];
  if (!all || all.length === 0) { showToast('没有可导出的数据，请先刷新历史', 'error'); return; }
  const data = _filterByRange(all, type);
  if (data.length === 0) { showToast('该日期范围内没有数据', 'error'); return; }

  let csv = '';
  if (type === 'workout') {
    csv = 'date,duration_min,exercises,notes\n' +
      data.map(r => [
        r.date, r.duration,
        `"${JSON.stringify(r.exercises || []).replace(/"/g, '""')}"`,
        `"${(r.notes || '').replace(/"/g, '""')}"`
      ].join(',')).join('\n');
  }
  if (type === 'nutrition') {
    csv = 'date,calories,protein_g,carbs_g,fat_g,notes\n' +
      data.map(r => [r.date, r.calories, r.protein, r.carbs, r.fat,
        `"${(r.notes || '').replace(/"/g, '""')}"`].join(',')).join('\n');
  }
  if (type === 'body') {
    csv = 'measured_at,weight_kg,body_fat_pct,waist_cm,hip_cm,chest_cm,thigh_cm,arm_cm,notes\n' +
      data.map(r => [r.measured_at, r.weight ?? '', r.body_fat ?? '', r.waist ?? '', r.hip ?? '', r.chest ?? '', r.thigh ?? '', r.arm ?? '',
        `"${(r.notes || '').replace(/"/g, '""')}"`].join(',')).join('\n');
  }

  const labels = { workout:'运动记录', nutrition:'营养记录', body:'体测数据' };
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${labels[type]}_${localDate()}.csv`;
  a.click();
  showToast(`✓ ${labels[type]} CSV 已下载`, 'success');
}

function setExportAllRange7() {
  const to   = localDate();
  const from = localDate(new Date(Date.now() - 6 * 86400000));
  document.getElementById('all-export-from').value = from;
  document.getElementById('all-export-to').value   = to;
}
function setExportAllRange30() {
  const to   = localDate();
  const from = localDate(new Date(Date.now() - 29 * 86400000));
  document.getElementById('all-export-from').value = from;
  document.getElementById('all-export-to').value   = to;
}

async function _fetchAllFromDB(statusEl) {
  if (statusEl) statusEl.textContent = '正在从数据库获取全部数据…';
  const [workout, nutrition, body] = await Promise.all([
    sbGet('workout_logs',  'select=*&order=date.desc,created_at.desc'),
    sbGet('nutrition_logs','select=*&order=date.desc,created_at.desc'),
    sbGet('body_metrics',  'select=*&order=measured_at.desc')
  ]);
  return { workout, nutrition, body };
}

async function exportAllData() {
  const statusEl = document.getElementById('export-all-status');
  let allData;
  try {
    allData = await _fetchAllFromDB(statusEl);
  } catch(e) {
    if (statusEl) statusEl.textContent = `获取失败：${e.message}`;
    showToast('获取数据失败，请检查网络', 'error'); return;
  }

  const from = document.getElementById('all-export-from')?.value || '';
  const to   = document.getElementById('all-export-to')?.value   || '';
  const filterDate = (records, dateKey) => records.filter(r => {
    const d = (r[dateKey] || '').slice(0, 10);
    return (!from || d >= from) && (!to || d <= to);
  });
  const rangeLabel = from || to ? `_${from||''}~${to||''}` : '';
  const today = localDate();

  const files = [
    {
      type: 'workout',
      dateKey: 'date',
      name: `运动记录${rangeLabel || '_' + today}.csv`,
      build: data => 'date,duration_min,exercises,notes\n' +
        data.map(r => [
          r.date, r.duration,
          `"${JSON.stringify(r.exercises || []).replace(/"/g, '""')}"`,
          `"${(r.notes || '').replace(/"/g, '""')}"`
        ].join(',')).join('\n')
    },
    {
      type: 'nutrition',
      dateKey: 'date',
      name: `营养记录${rangeLabel || '_' + today}.csv`,
      build: data => {
        const byDay = {};
        data.forEach(r => {
          if (!byDay[r.date]) byDay[r.date] = { calories: 0, protein: 0, carbs: 0, fat: 0 };
          byDay[r.date].calories += +(r.calories || 0);
          byDay[r.date].protein  += +(r.protein  || 0);
          byDay[r.date].carbs    += +(r.carbs    || 0);
          byDay[r.date].fat      += +(r.fat      || 0);
        });
        return 'date,calories,protein_g,carbs_g,fat_g\n' +
          Object.entries(byDay).sort().map(([date, m]) =>
            [date, Math.round(m.calories), +m.protein.toFixed(1), +m.carbs.toFixed(1), +m.fat.toFixed(1)].join(',')
          ).join('\n');
      }
    },
    {
      type: 'body',
      dateKey: 'measured_at',
      name: `体测数据${rangeLabel || '_' + today}.csv`,
      build: data => 'measured_at,weight_kg,body_fat_pct,waist_cm,hip_cm,chest_cm,thigh_cm,arm_cm,notes\n' +
        data.map(r => [r.measured_at, r.weight ?? '', r.body_fat ?? '', r.waist ?? '', r.hip ?? '', r.chest ?? '', r.thigh ?? '', r.arm ?? '',
          `"${(r.notes || '').replace(/"/g, '""')}"`].join(',')).join('\n')
    }
  ];

  let downloaded = 0;
  for (const f of files) {
    const data = filterDate(allData[f.type] || [], f.dateKey);
    if (!data.length) continue;
    const blob = new Blob(['﻿' + f.build(data)], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = f.name;
    a.click();
    downloaded++;
    await new Promise(r => setTimeout(r, 300));
  }

  if (statusEl) statusEl.textContent = downloaded ? `✓ 已下载 ${downloaded} 个文件` : '该日期范围内暂无数据';
  if (downloaded) showToast(`✓ 已导出 ${downloaded} 个 CSV 文件`, 'success');
  else showToast('该日期范围内暂无数据', 'error');
}

async function copyAllForAI() {
  const statusEl = document.getElementById('export-all-status');
  let allData;
  try {
    allData = await _fetchAllFromDB(statusEl);
  } catch(e) {
    if (statusEl) statusEl.textContent = `获取失败：${e.message}`;
    showToast('获取数据失败，请检查网络', 'error'); return;
  }

  const from = document.getElementById('all-export-from')?.value || '';
  const to   = document.getElementById('all-export-to')?.value   || '';
  const filterDate = (records, dateKey) => records.filter(r => {
    const d = (r[dateKey] || '').slice(0, 10);
    return (!from || d >= from) && (!to || d <= to);
  });

  // Aggregate nutrition by day (strip food_items detail)
  const nutFiltered = filterDate(allData.nutrition || [], 'date');
  const nutByDay = {};
  nutFiltered.forEach(r => {
    if (!nutByDay[r.date]) nutByDay[r.date] = { date: r.date, calories: 0, protein: 0, carbs: 0, fat: 0 };
    nutByDay[r.date].calories += +(r.calories || 0);
    nutByDay[r.date].protein  += +(r.protein  || 0);
    nutByDay[r.date].carbs    += +(r.carbs    || 0);
    nutByDay[r.date].fat      += +(r.fat      || 0);
  });
  Object.values(nutByDay).forEach(d => {
    d.calories = Math.round(d.calories);
    d.protein  = +d.protein.toFixed(1);
    d.carbs    = +d.carbs.toFixed(1);
    d.fat      = +d.fat.toFixed(1);
  });

  const result = {
    workout:   filterDate(allData.workout || [], 'date'),
    nutrition: Object.values(nutByDay).sort((a, b) => a.date < b.date ? -1 : 1),
    body:      filterDate(allData.body    || [], 'measured_at')
  };
  const total = result.workout.length + result.nutrition.length + result.body.length;
  if (!total) {
    if (statusEl) statusEl.textContent = '该日期范围内暂无数据';
    showToast('该日期范围内暂无数据', 'error'); return;
  }
  try {
    await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
    if (statusEl) statusEl.textContent = `✓ JSON 已复制（运动${result.workout.length}条、营养${result.nutrition.length}条、体测${result.body.length}条）`;
    showToast('✓ JSON 已复制到剪贴板', 'success');
  } catch {
    if (statusEl) statusEl.textContent = '复制失败，请检查浏览器权限';
    showToast('复制失败，请检查浏览器权限', 'error');
  }
}

// ── Copy for AI ──
async function copyForAI() {
  if (cachedHistory.workout.length + cachedHistory.nutrition.length + cachedHistory.body.length === 0) {
    try { await loadHistory(); } catch {}
  }

  const today = new Date().toLocaleDateString('zh-CN', { year:'numeric', month:'2-digit', day:'2-digit' });
  let text = `我的近期健身数据：\n\n`;

  const workouts = [...cachedHistory.workout].slice(0, 14);
  if (workouts.length) {
    text += `【运动记录（最近 ${workouts.length} 条）】\n`;
    workouts.forEach(r => {
      text += `${r.date}${r.duration ? '，' + r.duration + ' 分钟' : ''}：\n`;
      (r.exercises || []).forEach(ex => {
        const sets = (ex.sets || []).map(s =>
          `${s.reps||'?'}次${s.weight ? '×' + s.weight + 'lb' : ''}`).join(' / ');
        text += `  - ${ex.name}（${ex.category}）：${sets || '已记录'}\n`;
      });
    });
    text += '\n';
  }

  const nutrition = [...cachedHistory.nutrition].slice(0, 7);
  if (nutrition.length) {
    text += `【营养摄入（最近 ${nutrition.length} 天）】\n`;
    nutrition.forEach(r => {
      text += `${r.date}：热量 ${r.calories}kcal，蛋白质 ${r.protein}g，碳水 ${r.carbs}g，脂肪 ${r.fat}g\n`;
    });
    text += '\n';
  }

  const body = [...cachedHistory.body].slice(0, 10);
  if (body.length) {
    text += `【体测数据（最近 ${body.length} 条）】\n`;
    body.forEach(r => {
      const t = new Date(r.measured_at).toLocaleString('zh-CN', { month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' });
      text += `${t}：${r.weight ? '体重 ' + r.weight + 'kg' : ''}${r.body_fat ? '，体脂 ' + r.body_fat + '%' : ''}${r.waist ? '，腰围 ' + r.waist + 'cm' : ''}${r.hip ? '，臀围 ' + r.hip + 'cm' : ''}${r.chest ? '，胸围 ' + r.chest + 'cm' : ''}${r.thigh ? '，大腿围 ' + r.thigh + 'cm' : ''}${r.arm ? '，手臂围 ' + r.arm + 'cm' : ''}\n`;
    });
    text += '\n';
  }

  text += `今天是 ${today}。\n请根据以上数据，分析我的训练和营养状况，建议我今天的训练内容和饮食注意事项。`;

  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  showToast('✓ 已复制，去 Claude.ai 粘贴', 'success');
}

function _foodAmount(fi) { return fi.amount || `${Math.round(fi.grams)}g`; }

// ── Daily Check-in ──
// scope 'g' = remembered across days (initial values, circumferences with no DB column); 'd' = per date
const CI_SECTIONS = [
  { title: '一、体重记录', fields: [
    { key: 'init_weight',  label: '初始空腹体重', unit: 'kg', scope: 'g' },
    { key: 'today_weight', label: '今日空腹体重', unit: 'kg', scope: 'd' },
  ]},
  { title: '二、围度记录 · 初始 (cm)', grid: 5, fields: [
    { key: 'init_waist', label: '腰围', scope: 'g' }, { key: 'init_thigh', label: '大腿', scope: 'g' },
    { key: 'init_chest', label: '胸围', scope: 'g' }, { key: 'init_hip',   label: '臀围', scope: 'g' },
    { key: 'init_arm',   label: '手臂', scope: 'g' },
  ]},
  { title: '二、围度记录 · 最新 (cm)', grid: 5, fields: [
    { key: 'cur_waist', label: '腰围', scope: 'd' }, { key: 'cur_thigh', label: '大腿', scope: 'd' },
    { key: 'cur_chest', label: '胸围', scope: 'd' }, { key: 'cur_hip',   label: '臀围', scope: 'd' },
    { key: 'cur_arm',   label: '手臂', scope: 'd' },
  ]},
  { title: '三、运动详情', fields: [
    { key: 'strength',    label: '力量训练明细（动作｜组数｜重量｜次数｜休息）', type: 'textarea', scope: 'd', wide: true },
    { key: 'duration',    label: '总训练时长', scope: 'd' },
    { key: 'cardio_item', label: '有氧项目', scope: 'd' },
    { key: 'cardio_min',  label: '有氧时长', unit: '分钟', scope: 'd' },
    { key: 'feeling',     label: '训练体感状态', scope: 'd', wide: true, chips: ['状态很好', '正常', '有点累', '很疲惫'] },
  ]},
  { title: '四、饮食与饮水', fields: [
    { key: 'diet',      label: '饮食执行', type: 'choice', scope: 'd', wide: true, chips: ['严格达标', '少量破例', '偏差较大'] },
    { key: 'foods',     label: '饮食明细（吃了什么）', type: 'textarea', scope: 'd', wide: true },
    { key: 'nutrition', label: '营养合计', scope: 'd', wide: true },
    { key: 'water',     label: '全天饮水量', unit: 'L', scope: 'd' },
  ]},
  { title: '五、作息与身体状态', fields: [
    { key: 'sleep_hours',   label: '夜间睡眠时长', unit: '小时', scope: 'd' },
    { key: 'sleep_quality', label: '睡眠质量', scope: 'd', chips: ['很好', '一般', '较差'] },
    { key: 'hunger',        label: '今日饥饿程度', scope: 'd', wide: true, chips: ['不饿', '轻微饥饿', '比较饿', '非常饿'] },
    { key: 'mood',          label: '整体精神状态', scope: 'd', wide: true, chips: ['精力充沛', '一般', '疲惫'] },
  ]},
  { title: '六、疑问与备注', fields: [
    { key: 'notes', label: '身体不适、训练困惑、饮食问题等', type: 'textarea', scope: 'd', wide: true },
  ]},
];
const CI_FIELDS = CI_SECTIONS.flatMap(s => s.fields);
const _ci = { date: '', auto: {}, g: {}, d: {} };

function setCheckinStart(v) {
  localStorage.setItem('checkin_start', v || '');
  showToast(v ? `✓ 打卡开始日期：${v}` : '已清除打卡开始日期', 'success');
  if (_ci.date) loadCheckin();
}

function _ciStore(scope) { return scope === 'g' ? 'checkin_profile' : `checkin_${_ci.date}`; }
function _ciSave(scope) { localStorage.setItem(_ciStore(scope), JSON.stringify(_ci[scope])); }
function _ciValue(f) {
  const saved = _ci[f.scope];
  return f.key in saved ? saved[f.key] : (_ci.auto[f.key] ?? '');
}

function _ciDayNumber(date) {
  const start = localStorage.getItem('checkin_start');
  if (!start || !date || date < start) return '';
  return Math.round((new Date(date + 'T00:00:00') - new Date(start + 'T00:00:00')) / 86400000) + 1;
}

function _ciCompact(list, unit) {
  const vals = list.filter(v => v !== '' && v != null).map(String);
  if (!vals.length) return '—';
  return (vals.every(v => v === vals[0]) ? vals[0] : vals.join('/')) + unit;
}

async function _ciFetch(date) {
  const { url, key } = sbConfig();
  if (url && key) {
    try {
      const [body, workout, nutrition] = await Promise.all([
        sbGet('body_metrics', 'select=*&order=measured_at.asc'),
        sbGet('workout_logs', `select=*&date=eq.${date}&order=created_at.asc`),
        sbGet('nutrition_logs', `select=*&date=eq.${date}&order=created_at.asc`),
      ]);
      return { body, workout, nutrition, offline: false };
    } catch { /* fall through to cache */ }
  }
  return {
    body: [...cachedHistory.body].sort((a, b) => a.measured_at < b.measured_at ? -1 : 1),
    workout: cachedHistory.workout.filter(r => r.date === date),
    nutrition: cachedHistory.nutrition.filter(r => r.date === date),
    offline: true,
  };
}

function _ciAutoValues(date, { body, workout, nutrition }) {
  const start = localStorage.getItem('checkin_start') || '';
  const auto = {};
  const day = r => (r.measured_at || '').slice(0, 10);
  const has = (r, k) => r[k] != null && r[k] !== '';
  const first = k => body.find(r => has(r, k) && day(r) >= start);
  const last  = k => [...body].reverse().find(r => has(r, k) && day(r) <= date);
  const num = r => r ? String(+r) : '';

  auto.init_weight  = num(first('weight')?.weight);
  auto.today_weight = num(body.find(r => has(r, 'weight') && day(r) === date)?.weight);
  ['waist', 'hip', 'chest', 'thigh', 'arm'].forEach(k => {
    auto[`init_${k}`] = num(first(k)?.[k]);
    auto[`cur_${k}`]  = num(last(k)?.[k]);
  });

  const exercises = workout.flatMap(w => w.exercises || []);
  const cardio = exercises.filter(e => e.category === '有氧');
  auto.strength = exercises.filter(e => e.category !== '有氧').map(e => {
    const sets = e.sets || [];
    return `${e.name}｜${sets.length}组｜${_ciCompact(sets.map(s => s.weight), 'lb')}｜${_ciCompact(sets.map(s => s.reps), '次')}｜${e.rest || '—'}`;
  }).join('\n');
  const mins = workout.reduce((s, w) => s + (+w.duration || 0), 0);
  auto.duration = mins ? `${mins}分钟` : '';
  auto.feeling = workout.map(w => w.notes).filter(Boolean).join('；');
  auto.cardio_item = cardio.map(e => e.name).join('、');
  const cmin = cardio.reduce((s, e) => s + (+e.duration_min || 0), 0);
  auto.cardio_min = cmin ? String(cmin) : '';

  const real = nutrition.filter(r => !_isSkippedRecord(r));
  if (real.length) {
    const sum = k => Math.round(real.reduce((s, r) => s + (+r[k] || 0), 0) * 10) / 10;
    auto.foods = real.map((r, i) => {
      const items = Array.isArray(r.food_items) ? r.food_items.map(fi => `${fi.name} ${_foodAmount(fi)}`) : [];
      const note = (r.notes || '').trim();
      const what = [items.join('、'), note].filter(Boolean).join('；') || `蛋白${+r.protein || 0}g 碳水${+r.carbs || 0}g 脂肪${+r.fat || 0}g`;
      return `第${i + 1}餐：${what}（${Math.round(+r.calories || 0)}kcal）`;
    }).join('\n');
    auto.nutrition = `蛋白 ${sum('protein')}g · 碳水 ${sum('carbs')}g · 脂肪 ${sum('fat')}g · ${Math.round(sum('calories'))}kcal`;
  } else if (nutrition.length) {
    auto.nutrition = '当天未记录饮食';
  }
  return auto;
}

function _ciRenderForm() {
  const html = CI_SECTIONS.map((s, si) => `<div class="ci-section">
    <div class="ci-section-title">${s.title}</div>
    <div class="ci-grid${s.grid ? ' ci-grid-5' : ''}">
      ${s.fields.map(f => {
        const chips = f.chips ? `<div class="ci-chips">${f.chips.map(c =>
          `<button type="button" class="ci-chip" data-key="${f.key}" data-val="${c}" onclick="ciChip(this)">${c}</button>`).join('')}</div>` : '';
        const input = f.type === 'choice' ? '' : f.type === 'textarea'
          ? `<textarea class="field-textarea ci-input" data-key="${f.key}" oninput="ciInput(this)"></textarea>`
          : `<div class="ci-input-wrap"><input class="field-input ci-input" data-key="${f.key}" oninput="ciInput(this)" />${f.unit ? `<span class="ci-unit">${f.unit}</span>` : ''}</div>`;
        return `<div class="ci-field${f.wide ? ' ci-wide' : ''}">
          <label class="field-label">${f.label} <span class="ci-tag" data-tag="${f.key}"></span></label>${input}${chips}</div>`;
      }).join('')}
    </div></div>`).join('');
  document.getElementById('ci-form').innerHTML = html;
}

function _ciFill() {
  CI_FIELDS.forEach(f => {
    const v = _ciValue(f);
    const el = document.querySelector(`.ci-input[data-key="${f.key}"]`);
    if (el) {
      el.value = v;
      el.placeholder = f.key in _ci.auto && _ci.auto[f.key] === '' ? '无记录，自己填' : '';
    }
    document.querySelectorAll(`.ci-chip[data-key="${f.key}"]`).forEach(b => b.classList.toggle('active', b.dataset.val === v));
    _ciTag(f);
  });
  _ciRenderPreview();
}

function _ciTag(f) {
  const tag = document.querySelector(`.ci-tag[data-tag="${f.key}"]`);
  if (!tag) return;
  const fromRecord = !(f.key in _ci[f.scope]) && _ci.auto[f.key];
  tag.textContent = fromRecord ? '来自记录' : '';
  document.querySelector(`.ci-input[data-key="${f.key}"]`)?.classList.toggle('ci-from-record', !!fromRecord);
}

function ciInput(el) {
  const f = CI_FIELDS.find(x => x.key === el.dataset.key);
  _ci[f.scope][f.key] = el.value;
  _ciSave(f.scope);
  document.querySelectorAll(`.ci-chip[data-key="${f.key}"]`).forEach(b => b.classList.toggle('active', b.dataset.val === el.value));
  _ciTag(f);
  _ciRenderPreview();
}

function ciChip(btn) {
  const f = CI_FIELDS.find(x => x.key === btn.dataset.key);
  const v = _ciValue(f) === btn.dataset.val ? '' : btn.dataset.val;
  _ci[f.scope][f.key] = v;
  _ciSave(f.scope);
  _ciFill();
}

function _ciRenderPreview() {
  const v = k => {
    const s = String(_ciValue(CI_FIELDS.find(f => f.key === k)) ?? '').trim();
    return s || '____';
  };
  const day = _ciDayNumber(_ci.date);
  const diet = _ciValue(CI_FIELDS.find(f => f.key === 'diet'));
  const dietLine = ['严格达标', '少量破例', '偏差较大'].map(o => `${o === diet ? '☑' : '□'}${o}`).join(' ');
  const girth = p => `腰围${v(p + 'waist')}cm、大腿围${v(p + 'thigh')}cm、胸围${v(p + 'chest')}cm、臀围${v(p + 'hip')}cm、手臂围${v(p + 'arm')}cm`;
  const nutrition = String(_ciValue(CI_FIELDS.find(f => f.key === 'nutrition')) || '').trim();
  document.getElementById('ci-preview').value =
`打卡第${day || '____'}天

一、体重记录

初始空腹体重：${v('init_weight')}kg
今日空腹体重：${v('today_weight')}kg

二、围度记录（每周测量一次更新）

初始围度：${girth('init_')}
最新围度：${girth('cur_')}

三、运动详情

力量训练明细：动作名称｜组数｜单组重量｜力竭次数｜组间休息时长
${v('strength')}
总训练时长：${v('duration')}
训练体感状态：${v('feeling')}
有氧安排：项目${v('cardio_item')} 时长${v('cardio_min')}分钟

四、饮食与饮水

饮食执行：${dietLine}
饮食明细：
${v('foods')}
${nutrition ? `营养合计：${nutrition}\n` : ''}全天饮水量：${v('water')}L

五、作息与身体状态

夜间睡眠时长：${v('sleep_hours')}小时
睡眠质量：${v('sleep_quality')}
今日饥饿程度：${v('hunger')}
整体精神状态：${v('mood')}

六、疑问与备注

身体不适、训练困惑、饮食问题等：${v('notes')}`;
}

function openCheckin() {
  if (!document.getElementById('ci-form').innerHTML) _ciRenderForm();
  const dateEl = document.getElementById('ci-date');
  if (!dateEl.value) dateEl.value = localDate();
  loadCheckin();
}

async function loadCheckin() {
  const date = document.getElementById('ci-date').value || localDate();
  _ci.date = date;
  _ci.g = JSON.parse(localStorage.getItem('checkin_profile') || '{}');
  _ci.d = JSON.parse(localStorage.getItem(`checkin_${date}`) || '{}');
  _ci.auto = {};
  const day = _ciDayNumber(date);
  document.getElementById('ci-day').textContent = day ? `第 ${day} 天` : '';
  const status = document.getElementById('ci-status');
  status.textContent = '读取记录中…';
  _ciFill();
  const data = await _ciFetch(date);
  if (_ci.date !== date) return;
  _ci.auto = _ciAutoValues(date, data);
  const hints = [];
  if (!localStorage.getItem('checkin_start')) hints.push('先在上面设置打卡开始日期，天数才会显示');
  if (data.offline) hints.push('没连上数据库，只用了本地缓存的记录');
  status.textContent = hints.join('；');
  _ciFill();
}

function resetCheckinAuto() {
  CI_FIELDS.forEach(f => { if (_ci.auto[f.key]) delete _ci[f.scope][f.key]; });
  _ciSave('g'); _ciSave('d');
  _ciFill();
  showToast('✓ 已重新使用记录里的数据', 'success');
}

async function copyCheckin() {
  const text = document.getElementById('ci-preview').value;
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  showToast('✓ 打卡文字已复制', 'success');
}

// ── Delete Record ──
async function deleteRecord(type, id) {
  if (!confirm('确定要删除这条记录吗？')) return;
  const tableMap = { workout: 'workout_logs', nutrition: 'nutrition_logs', body: 'body_metrics' };
  try {
    await sbDelete(tableMap[type], id);
    cachedHistory[type] = cachedHistory[type].filter(r => r.id !== id);
    renderTypeHistory(type);
    if (type === 'nutrition') { todayNutrition = todayNutrition.filter(r => r.id !== id); renderTodayNutrition(); }
    showToast('✓ 已删除', 'success');
  } catch (e) { showToast('删除失败：' + e.message, 'error'); }
}

// ── Edit Modal ──
function openEditModal(type, id) {
  const tableMap = { workout: 'workout_logs', nutrition: 'nutrition_logs', body: 'body_metrics' };
  const record = cachedHistory[type].find(r => r.id === id);
  if (!record) { showToast('记录未找到，请先刷新历史', 'error'); return; }

  editState = { type, id, table: tableMap[type] };

  const titles = { workout: '✏️ 编辑运动记录', nutrition: '✏️ 编辑营养记录', body: '✏️ 编辑体测数据' };
  document.getElementById('edit-modal-title').textContent = titles[type];
  document.getElementById('edit-modal-body').innerHTML = buildEditForm(type, record);

  if (type === 'workout') {
    editingExercises = JSON.parse(JSON.stringify(record.exercises || []));
    renderEditExCards();
  }
  if (type === 'nutrition') {
    editNutFoodItems = (record.food_items || []).map(fi => ({...fi}));
    renderEditFoodList();
  }

  document.getElementById('edit-overlay').classList.add('show');
  document.getElementById('edit-modal').classList.add('show');
}

function buildEditForm(type, r) {
  if (type === 'workout') {
    const curType = r.workout_type || '力量训练';
    return `
      <div class="row-2">
        <div><label class="field-label">日期</label>
          <input type="date" id="edit-date" class="field-input" value="${r.date}" /></div>
        <div><label class="field-label">时长（分钟）</label>
          <input type="number" id="edit-duration" class="field-input" value="${r.duration || ''}" placeholder="60" /></div>
      </div>
      <div class="workout-type-row" id="edit-workout-type-row">
        <button class="workout-type-btn${curType==='力量训练'?' active':''}" data-type="力量训练" onclick="selectWorkoutType(this)">🏋️ 力量训练</button>
        <button class="workout-type-btn${curType==='有氧训练'?' active':''}" data-type="有氧训练" onclick="selectWorkoutType(this)">🏃 有氧训练</button>
        <button class="workout-type-btn${curType==='力量+有氧'?' active':''}" data-type="力量+有氧" onclick="selectWorkoutType(this)">⚡ 力量+有氧</button>
      </div>
      <div id="edit-ex-cards"></div>
      <button class="add-exercise-btn" style="margin-top:.25rem" onclick="openExercisePicker('edit')">＋ 添加动作</button>
      <div><label class="field-label">备注</label>
        <textarea id="edit-notes" class="field-textarea">${r.notes || ''}</textarea></div>`;
  }
  if (type === 'nutrition') {
    return `
      <div><label class="field-label">日期</label>
        <input type="date" id="edit-nut-date" class="field-input" value="${r.date}" /></div>
      <div class="macro-grid">
        <div class="macro-card protein">
          <label class="field-label">蛋白质</label>
          <div class="macro-input-wrap"><input type="number" id="edit-protein" class="macro-input" value="${r.protein}" step="0.1" /><span class="macro-unit">g</span></div>
        </div>
        <div class="macro-card carbs">
          <label class="field-label">碳水</label>
          <div class="macro-input-wrap"><input type="number" id="edit-carbs" class="macro-input" value="${r.carbs}" step="0.1" /><span class="macro-unit">g</span></div>
        </div>
        <div class="macro-card fat">
          <label class="field-label">脂肪</label>
          <div class="macro-input-wrap"><input type="number" id="edit-fat" class="macro-input" value="${r.fat}" step="0.1" /><span class="macro-unit">g</span></div>
        </div>
        <div class="macro-card calories">
          <label class="field-label">热量</label>
          <div class="macro-input-wrap"><input type="number" id="edit-calories" class="macro-input" value="${r.calories}" /><span class="macro-unit">kcal</span></div>
        </div>
      </div>
      <div>
        <label class="field-label">食物明细</label>
        <div id="edit-food-list" class="edit-food-list"></div>
        <div class="food-picker-row" style="margin-top:.5rem">
          <div class="food-search-wrap" style="flex:0 0 100%">
            <input type="text" id="edit-food-search" class="field-input" placeholder="从食物库搜索添加…"
                   oninput="onEditFoodSearch(this.value)" autocomplete="off" />
            <div id="edit-food-dropdown" class="food-search-dropdown" style="display:none"></div>
          </div>
          <input type="number" id="edit-food-amount" class="field-input food-amount-input" placeholder="克数" min="0.1" step="0.1" />
          <select id="edit-food-unit" class="field-input food-unit-select"><option value="g">克</option></select>
          <button class="import-plan-btn food-add-btn" onclick="addFoodToEdit()">添加</button>
        </div>
      </div>
      <div><label class="field-label">备注</label>
        <textarea id="edit-nut-notes" class="field-textarea">${r.notes || ''}</textarea></div>`;
  }
  if (type === 'body') {
    const dt = new Date(r.measured_at);
    const dateVal = localDate(dt);
    const timeVal = dt.toTimeString().slice(0, 5);
    return `
      <div class="row-2">
        <div><label class="field-label">日期</label>
          <input type="date" id="edit-body-date" class="field-input" value="${dateVal}" /></div>
        <div><label class="field-label">时间</label>
          <input type="time" id="edit-body-time" class="field-input" value="${timeVal}" /></div>
      </div>
      <div class="metric-grid">
        <div class="metric-card">
          <label class="field-label">体重</label>
          <div class="macro-input-wrap"><input type="number" id="edit-weight" class="macro-input" value="${r.weight ?? ''}" step="0.1" /><span class="macro-unit">kg</span></div>
        </div>
        <div class="metric-card">
          <label class="field-label">体脂率</label>
          <div class="macro-input-wrap"><input type="number" id="edit-bf" class="macro-input" value="${r.body_fat ?? ''}" step="0.1" /><span class="macro-unit">%</span></div>
        </div>
        <div class="metric-card">
          <label class="field-label">腰围</label>
          <div class="macro-input-wrap"><input type="number" id="edit-waist" class="macro-input" value="${r.waist ?? ''}" step="0.1" /><span class="macro-unit">cm</span></div>
        </div>
        <div class="metric-card">
          <label class="field-label">臀围</label>
          <div class="macro-input-wrap"><input type="number" id="edit-hip" class="macro-input" value="${r.hip ?? ''}" step="0.1" /><span class="macro-unit">cm</span></div>
        </div>
        ${GIRTH_FIELDS.map(([k, label]) => `<div class="metric-card">
          <label class="field-label">${label}</label>
          <div class="macro-input-wrap"><input type="number" id="edit-${k}" class="macro-input" value="${r[k] ?? ''}" step="0.1" /><span class="macro-unit">cm</span></div>
        </div>`).join('')}
      </div>
      <div><label class="field-label">备注</label>
        <textarea id="edit-body-notes" class="field-textarea">${r.notes || ''}</textarea></div>`;
  }
}

function closeEditModal() {
  document.getElementById('edit-overlay').classList.remove('show');
  document.getElementById('edit-modal').classList.remove('show');
  editState = null; editingExercises = [];
}

// ── Edit Exercise Cards ──
function renderEditExCards() {
  const container = document.getElementById('edit-ex-cards');
  if (!container) return;
  container.innerHTML = editingExercises.map((ex, ei) => {
    const isCardio = ex.category === '有氧';
    const body = isCardio ? `
      <div class="cardio-inputs">
        <div class="cardio-field">
          <label class="field-label">时长（分钟）</label>
          <input class="field-input" type="number" min="1" value="${ex.duration_min || ex.duration || ''}" placeholder="—"
            onchange="updateEditEx(${ei},'duration',this.value)" />
        </div>
        <div class="cardio-field">
          <label class="field-label">消耗卡路里</label>
          <input class="field-input" type="number" min="0" value="${ex.calories || ''}" placeholder="—"
            onchange="updateEditEx(${ei},'calories',this.value)" />
        </div>
      </div>` : `
      <table class="sets-table">
        <thead><tr><th>组</th><th>次数</th><th>重量(lb)</th><th></th></tr></thead>
        <tbody>${(ex.sets || []).map((s, si) => `
          <tr>
            <td class="set-num">${si + 1}</td>
            <td><input class="set-input" type="number" value="${s.reps}" placeholder="—"
              onchange="updateEditSet(${ei},${si},'reps',this.value)" /></td>
            <td><input class="set-input" type="number" step="0.5" value="${s.weight}" placeholder="—"
              onchange="updateEditSet(${ei},${si},'weight',this.value)" /></td>
            <td>${(ex.sets || []).length > 1
              ? `<button class="remove-set-btn" onclick="removeEditSet(${ei},${si})">−</button>`
              : '<span style="display:inline-block;width:22px"></span>'}</td>
          </tr>`).join('')}
        </tbody>
      </table>
      <div class="ex-card-footer">
        <button class="add-set-btn" onclick="addEditSet(${ei})">＋ 添加组</button>
      </div>`;
    return `
    <div class="ex-card">
      <div class="ex-card-header">
        <span><span class="ex-card-name">${ex.name}</span><span class="ex-card-cat">${ex.category}</span></span>
        <button class="ex-card-remove" onclick="removeEditEx(${ei})">✕</button>
      </div>
      ${body}
    </div>`;
  }).join('');
}
function removeEditEx(i) { editingExercises.splice(i, 1); renderEditExCards(); }
function addEditSet(i) {
  if (!editingExercises[i].sets) editingExercises[i].sets = [];
  editingExercises[i].sets.push({ reps: '', weight: '' });
  renderEditExCards();
}
function removeEditSet(ei, si) { editingExercises[ei].sets.splice(si, 1); renderEditExCards(); }
function updateEditSet(ei, si, field, val) { editingExercises[ei].sets[si][field] = val; }
function updateEditEx(ei, field, val) { editingExercises[ei][field] = val; }

// ── Edit Nutrition Food Items ──
function renderEditFoodList() {
  const el = document.getElementById('edit-food-list');
  if (!el) return;
  if (!editNutFoodItems.length) { el.innerHTML = ''; return; }
  el.innerHTML = editNutFoodItems.map((fi, i) => {
    const macroStr = `蛋${fi.protein}g 碳${fi.carbs}g 脂${fi.fat}g`;
    return `<div class="edit-food-item">
      <span class="edit-food-name">${fi.name}</span>
      <input type="number" class="edit-food-grams-input" value="${Math.round(fi.grams)}" min="0.1" step="1"
        oninput="updateEditFoodGrams(${i}, this.value)" />
      <span class="edit-food-grams-unit">g</span>
      <span class="edit-food-macros">${macroStr}</span>
      <button class="edit-food-remove" onclick="removeEditNutFood(${i})">✕</button>
    </div>`;
  }).join('');
}

function updateEditFoodGrams(i, val) {
  const newGrams = parseFloat(val);
  if (!newGrams || newGrams <= 0) return;
  const fi = editNutFoodItems[i];
  const ratio = newGrams / fi.grams;
  fi.protein = Math.round(fi.protein * ratio * 10) / 10;
  fi.carbs   = Math.round(fi.carbs   * ratio * 10) / 10;
  fi.fat     = Math.round(fi.fat     * ratio * 10) / 10;
  fi.grams   = newGrams;
  // update macros text without re-rendering (avoids focus loss)
  const items = document.querySelectorAll('#edit-food-list .edit-food-macros');
  if (items[i]) items[i].textContent = `蛋${fi.protein}g 碳${fi.carbs}g 脂${fi.fat}g`;
  recalcEditNutMacros();
}

function removeEditNutFood(i) {
  editNutFoodItems.splice(i, 1);
  renderEditFoodList();
  recalcEditNutMacros();
}

function recalcEditNutMacros() {
  if (!editNutFoodItems.length) return;
  let tp = 0, tc = 0, tf = 0;
  editNutFoodItems.forEach(fi => { tp += +fi.protein; tc += +fi.carbs; tf += +fi.fat; });
  const pEl = document.getElementById('edit-protein');
  const cEl = document.getElementById('edit-carbs');
  const fEl = document.getElementById('edit-fat');
  const kEl = document.getElementById('edit-calories');
  if (pEl) pEl.value = Math.round(tp * 10) / 10 || '';
  if (cEl) cEl.value = Math.round(tc * 10) / 10 || '';
  if (fEl) fEl.value = Math.round(tf * 10) / 10 || '';
  if (kEl) kEl.value = Math.round(tp * 4 + tc * 4 + tf * 9) || '';
}

function onEditFoodSearch(q) {
  const dd = document.getElementById('edit-food-dropdown');
  if (!q.trim()) { dd.style.display = 'none'; _editSelectedFood = null; return; }
  const matches = foodLibrary.filter(f => f.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  if (!matches.length) { dd.style.display = 'none'; return; }
  dd.style.display = 'block';
  dd.innerHTML = matches.map(f => {
    const cal = Math.round((+f.protein)*4 + (+f.carbs)*4 + (+f.fat)*9);
    return `<div class="food-dropdown-item" onclick="selectFoodForEdit(${f.id})">
      <div class="food-dropdown-name">${f.name}</div>
      <div class="food-dropdown-macros">每${f.serving_size||100}g · 蛋白 ${f.protein}g · 碳水 ${f.carbs}g · 脂 ${f.fat}g · ${cal}kcal${f.unit_name ? ` · 1${f.unit_name}=${f.unit_grams}g` : ''}</div>
    </div>`;
  }).join('');
}

function selectFoodForEdit(id) {
  _editSelectedFood = foodLibrary.find(x => x.id === id);
  if (!_editSelectedFood) return;
  document.getElementById('edit-food-search').value = _editSelectedFood.name;
  document.getElementById('edit-food-dropdown').style.display = 'none';
  const unitSel = document.getElementById('edit-food-unit');
  if (unitSel) {
    unitSel.innerHTML = '<option value="g">克</option>';
    if (_editSelectedFood.unit_name && _editSelectedFood.unit_grams) {
      unitSel.innerHTML += `<option value="u">${_editSelectedFood.unit_name}</option>`;
    }
  }
  document.getElementById('edit-food-amount').focus();
}

function addFoodToEdit() {
  if (!_editSelectedFood) { showToast('请先搜索并选择食物', 'error'); return; }
  const amtVal = parseFloat(document.getElementById('edit-food-amount').value);
  if (!amtVal || amtVal <= 0) { showToast('请输入有效的数量', 'error'); return; }
  const unit = document.getElementById('edit-food-unit').value;
  const grams = unit === 'u' ? amtVal * _editSelectedFood.unit_grams : amtVal;
  const r = grams / (_editSelectedFood.serving_size || 100);
  editNutFoodItems.push({
    name:    _editSelectedFood.name,
    grams:   grams,
    protein: Math.round(_editSelectedFood.protein * r * 10) / 10,
    carbs:   Math.round(_editSelectedFood.carbs   * r * 10) / 10,
    fat:     Math.round(_editSelectedFood.fat     * r * 10) / 10
  });
  _editSelectedFood = null;
  document.getElementById('edit-food-search').value = '';
  document.getElementById('edit-food-amount').value = '';
  document.getElementById('edit-food-unit').innerHTML = '<option value="g">克</option>';
  document.getElementById('edit-food-dropdown').style.display = 'none';
  renderEditFoodList();
  recalcEditNutMacros();
}

// ── Submit Edit ──
async function submitEdit() {
  if (!editState) return;
  const { type, id, table } = editState;
  const btn = document.getElementById('edit-save-btn');
  btn.disabled = true; btn.textContent = '保存中…';

  try {
    let payload = {};
    if (type === 'workout') {
      const editTypeBtn = document.querySelector('#edit-workout-type-row .workout-type-btn.active');
      payload = {
        date:         document.getElementById('edit-date').value,
        duration:     parseInt(document.getElementById('edit-duration').value) || 0,
        notes:        document.getElementById('edit-notes').value.trim(),
        workout_type: editTypeBtn ? editTypeBtn.dataset.type : '力量训练',
        exercises: editingExercises.map(ex => {
          if (ex.category === '有氧') {
            return { name: ex.name, category: ex.category,
                     duration_min: parseFloat(ex.duration) || 0,
                     calories: parseFloat(ex.calories) || 0 };
          }
          return { name: ex.name, category: ex.category,
                   sets: (ex.sets || []).filter(s => s.reps || s.weight) };
        })
      };
    } else if (type === 'nutrition') {
      payload = {
        date:       document.getElementById('edit-nut-date').value,
        protein:    parseFloat(document.getElementById('edit-protein').value) || 0,
        carbs:      parseFloat(document.getElementById('edit-carbs').value) || 0,
        fat:        parseFloat(document.getElementById('edit-fat').value) || 0,
        calories:   parseInt(document.getElementById('edit-calories').value) || 0,
        notes:      document.getElementById('edit-nut-notes').value.trim(),
        food_items: editNutFoodItems
      };
    } else if (type === 'body') {
      const date = document.getElementById('edit-body-date').value;
      const time = document.getElementById('edit-body-time').value || '00:00';
      payload = {
        measured_at: `${date}T${time}:00`,
        weight:   parseFloat(document.getElementById('edit-weight').value) || null,
        body_fat: parseFloat(document.getElementById('edit-bf').value) || null,
        waist:    parseFloat(document.getElementById('edit-waist').value) || null,
        hip:      parseFloat(document.getElementById('edit-hip').value) || null,
        ..._girthPayload('edit', (cachedHistory.body || []).find(x => x.id === id)),
        notes:    document.getElementById('edit-body-notes').value.trim()
      };
    }

    try {
      await sbPatch(table, id, payload);
    } catch(e) {
      if (type === 'workout' && e.message && (e.message.includes('workout_type') || e.message.includes('column'))) {
        const { workout_type, ...payloadWithout } = payload;
        await sbPatch(table, id, payloadWithout);
        payload = payloadWithout;
      } else { throw e; }
    }

    // Update cache
    const idx = cachedHistory[type].findIndex(r => r.id === id);
    if (idx >= 0) cachedHistory[type][idx] = { ...cachedHistory[type][idx], ...payload };
    renderTypeHistory(type);
    if (type === 'nutrition') {
      const tidx = todayNutrition.findIndex(r => r.id === id);
      if (tidx >= 0) todayNutrition[tidx] = { ...todayNutrition[tidx], ...payload };
      renderTodayNutrition();
    }
    closeEditModal();
    showToast('✓ 修改已保存', 'success');
  } catch (e) {
    showToast(type === 'body' ? _girthError(e) : '保存失败：' + e.message, 'error');
  } finally {
    btn.disabled = false; btn.textContent = '保存修改';
  }
}

// ── Protein Value Calculator ──
let pvProducts = JSON.parse(localStorage.getItem('pv_products') || '[]');

function pvAddProduct() {
  const name    = document.getElementById('pv-name').value.trim() || '未命名产品';
  const weight  = parseFloat(document.getElementById('pv-weight').value);
  const price   = parseFloat(document.getElementById('pv-price').value);
  const srvSize = parseFloat(document.getElementById('pv-serving-size').value);
  const srvProt = parseFloat(document.getElementById('pv-serving-protein').value);
  if (!weight || !price || !srvSize || srvProt == null || isNaN(srvProt)) {
    showToast('请填写所有字段', 'error'); return;
  }
  const protPer100 = srvProt / srvSize * 100;
  pvProducts.push({ name, weight, price, srvSize, srvProt, protPer100 });
  localStorage.setItem('pv_products', JSON.stringify(pvProducts));
  ['pv-name','pv-weight','pv-price','pv-serving-size','pv-serving-protein']
    .forEach(id => { document.getElementById(id).value = ''; });
  pvRender();
}

function pvRemove(i) {
  pvProducts.splice(i, 1);
  localStorage.setItem('pv_products', JSON.stringify(pvProducts));
  pvRender();
}

function pvRender() {
  const el = document.getElementById('pv-results');
  if (!el) return;
  if (!pvProducts.length) { el.innerHTML = ''; return; }

  // Sort by protein per dollar descending
  const ranked = pvProducts
    .map((p, i) => ({ ...p, i, totalProt: p.weight * p.protPer100 / 100,
                              protPerDollar: p.weight * p.protPer100 / 100 / p.price }))
    .sort((a, b) => b.protPerDollar - a.protPerDollar);

  const best = ranked[0].protPerDollar;

  el.innerHTML = `
    <div class="pv-results-wrap">
      <div class="pv-results-header">
        <span>产品</span><span>总蛋白</span><span>蛋白/g</span><span>蛋白/$</span><span></span>
      </div>
      ${ranked.map((p, rank) => {
        const pct = (p.protPerDollar / best * 100).toFixed(0);
        const badge = rank === 0 ? '<span class="pv-best">最佳</span>' : `<span class="pv-pct">${pct}%</span>`;
        return `<div class="pv-row ${rank === 0 ? 'pv-row-best' : ''}">
          <div class="pv-row-name">${p.name}<span class="pv-row-meta">${p.weight}g · $${p.price.toFixed(2)}</span></div>
          <span class="pv-stat">${Math.round(p.totalProt)}g</span>
          <span class="pv-stat">$${(p.price / p.totalProt).toFixed(3)}</span>
          <span class="pv-stat pv-ppd">${p.protPerDollar.toFixed(1)}g</span>
          <span class="pv-actions">${badge}<button class="pv-del" onclick="pvRemove(${p.i})">✕</button></span>
        </div>`;
      }).join('')}
    </div>`;
}

// ── Nutrition Calendar & Skip ──
let _nutCalYear = null, _nutCalMonth = null;

function _isSkippedRecord(r) {
  return r.skipped === true || r.notes === '__skipped__';
}

async function toggleNutritionSkip() {
  if (!checkReady()) return;
  const dateEl = document.getElementById('nut-date');
  const date = dateEl ? dateEl.value : localDate();
  if (!date) return;

  const btn = document.getElementById('skip-nut-btn');
  if (btn) { btn.disabled = true; btn.textContent = '处理中…'; }

  try {
    const existing = (cachedHistory.nutrition || []).find(r => r.date === date && _isSkippedRecord(r));
    if (existing) {
      await sbDelete('nutrition_logs', existing.id);
      cachedHistory.nutrition = cachedHistory.nutrition.filter(r => r.id !== existing.id);
      showToast('已取消标记', 'success');
    } else {
      const body = { date, calories: 0, protein: 0, carbs: 0, fat: 0, notes: '__skipped__' };
      let saved;
      try {
        saved = await sbPostReturn('nutrition_logs', { ...body, skipped: true });
      } catch(e) {
        if (e.message && (e.message.includes('skipped') || e.message.includes('column'))) {
          saved = await sbPostReturn('nutrition_logs', body);
        } else { throw e; }
      }
      if (saved && saved[0]) {
        cachedHistory.nutrition = [saved[0], ...(cachedHistory.nutrition || [])];
      }
      showToast(`✓ 已标记 ${date} 未记录饮食`, 'success');
    }
  } catch(e) {
    showToast('操作失败：' + e.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
    updateSkipBtnState();
    renderNutritionCalendar();
  }
}

function updateSkipBtnState() {
  const btn = document.getElementById('skip-nut-btn');
  if (!btn) return;
  const dateEl = document.getElementById('nut-date');
  const date = dateEl ? dateEl.value : localDate();
  const hasSkipped = (cachedHistory.nutrition || []).some(r => r.date === date && _isSkippedRecord(r));

  if (hasSkipped) {
    btn.textContent = '✅ 取消未记录标记';
    btn.classList.add('skip-nut-btn--active');
  } else {
    btn.textContent = '📵 标记今天未记录饮食';
    btn.classList.remove('skip-nut-btn--active');
  }
  btn.disabled = false;
}

async function renderNutritionCalendar() {
  const el = document.getElementById('nutrition-calendar');
  if (!el) return;
  const now = new Date();
  if (_nutCalYear === null) _nutCalYear = now.getFullYear();
  if (_nutCalMonth === null) _nutCalMonth = now.getMonth();

  const year = _nutCalYear, month = _nutCalMonth;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const from = `${year}-${String(month+1).padStart(2,'0')}-01`;
  const to   = `${year}-${String(month+1).padStart(2,'0')}-${String(daysInMonth).padStart(2,'0')}`;

  // Show loading state while fetching
  el.innerHTML = '<div class="empty-state">加载中…</div>';

  // Fetch this month's data fresh from DB
  try {
    const monthData = await sbGet('nutrition_logs', `select=*&date=gte.${from}&date=lte.${to}&order=date.asc`);
    // Merge into cachedHistory (replace records for this month)
    const otherMonths = (cachedHistory.nutrition || []).filter(r => r.date < from || r.date > to);
    cachedHistory.nutrition = [...monthData, ...otherMonths];
  } catch(e) { /* use cached data if fetch fails */ }

  const skippedDates = new Set();
  (cachedHistory.nutrition || []).forEach(r => {
    if (r.date && _isSkippedRecord(r)) skippedDates.add(r.date);
  });

  const firstDow = new Date(year, month, 1).getDay();
  const todayStr = localDate();
  const monthNames = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];

  let cells = Array(firstDow).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    cells.push({ d, ds });
  }

  el.innerHTML = `<div class="cal-wrap">
    <div class="cal-header">
      <button class="cal-nav" onclick="shiftNutCalMonth(-1)">‹</button>
      <span class="cal-title">${year}年${monthNames[month]}</span>
      <button class="cal-nav" onclick="shiftNutCalMonth(1)">›</button>
    </div>
    <p class="cal-click-hint">点击格子标记 / 取消"未记录饮食"</p>
    <div class="cal-grid">
      ${['日','一','二','三','四','五','六'].map(d => `<div class="cal-dow">${d}</div>`).join('')}
      ${cells.map(c => {
        if (!c) return '<div class="cal-cell empty"></div>';
        const isToday   = c.ds === todayStr;
        const isSkipped = skippedDates.has(c.ds);
        const isPast    = c.ds < todayStr;
        const bgCls = isSkipped ? 'has-nut-skipped' : isPast ? 'has-nut-missing' : '';
        return `<div class="cal-cell ${bgCls}${isToday ? ' today' : ''} cal-cell-clickable"
          onclick="toggleNutCalDay('${c.ds}')">
          <span class="cal-day-num">${c.d}</span>
          ${isSkipped ? `<div class="cal-dot nut-skipped"></div>` : ''}
        </div>`;
      }).join('')}
    </div>
    <div class="cal-legend">
      <span class="cal-legend-item"><span class="cal-dot nut-skipped"></span>已标记未记录</span>
      <span class="cal-legend-item"><span style="display:inline-block;width:5px;height:5px;border-radius:50%;background:rgba(148,163,184,.3)"></span>未标记</span>
    </div>
  </div>`;
}

function shiftNutCalMonth(delta) {
  _nutCalMonth += delta;
  if (_nutCalMonth > 11) { _nutCalMonth = 0; _nutCalYear++; }
  if (_nutCalMonth < 0)  { _nutCalMonth = 11; _nutCalYear--; }
  renderNutritionCalendar();
}

async function toggleNutCalDay(date) {
  if (!checkReady()) return;
  const existing = (cachedHistory.nutrition || []).find(r => r.date === date && _isSkippedRecord(r));
  try {
    if (existing) {
      await sbDelete('nutrition_logs', existing.id);
      cachedHistory.nutrition = cachedHistory.nutrition.filter(r => r.id !== existing.id);
      showToast('已取消标记', 'success');
    } else {
      const body = { date, calories: 0, protein: 0, carbs: 0, fat: 0, notes: '__skipped__' };
      let saved;
      try {
        saved = await sbPostReturn('nutrition_logs', { ...body, skipped: true });
      } catch(e) {
        if (e.message && (e.message.includes('skipped') || e.message.includes('column'))) {
          saved = await sbPostReturn('nutrition_logs', body);
        } else { throw e; }
      }
      if (saved && saved[0]) cachedHistory.nutrition = [saved[0], ...(cachedHistory.nutrition || [])];
      showToast(`✓ 已标记 ${date} 未记录`, 'success');
    }
  } catch(e) {
    showToast('操作失败：' + e.message, 'error');
  }
  renderNutritionCalendar();
  updateSkipBtnState();
}

// ── Settings ──
function saveSettings() {
  const url = document.getElementById('sb-url').value.trim().replace(/\/$/, '');
  const key = document.getElementById('sb-key').value.trim();
  if (!url || !key) { showStatus('URL 和 Key 都要填', 'err'); return; }
  localStorage.setItem('sbUrl', url); localStorage.setItem('sbKey', key);
  checkConfig(); showStatus('✓ 已保存', 'ok');
}
async function saveToGit() {
  const url = document.getElementById('sb-url').value.trim().replace(/\/$/, '') || localStorage.getItem('sbUrl');
  const key = document.getElementById('sb-key').value.trim() || localStorage.getItem('sbKey');
  const token = document.getElementById('gh-token').value.trim();
  if (!url || !key) { showStatus('请先填写 Supabase URL 和 Key', 'err'); return; }
  if (!token) { showStatus('请填写 GitHub Token', 'err'); return; }

  const btn = document.querySelector('.save-git-btn');
  btn.disabled = true; btn.textContent = '保存中…';
  showStatus('正在写入仓库…', '');

  const content = `window.SITE_CONFIG = {\n  sbUrl: '${url}',\n  sbKey: '${key}'\n};\n`;
  const encoded = btoa(unescape(encodeURIComponent(content)));
  const apiUrl  = 'https://api.github.com/repos/wzy236/Fitness/contents/docs/js/config.js';
  const headers = { 'Authorization': `Bearer ${token}`, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json' };

  try {
    // Get current SHA (file may already exist)
    const existing = await fetch(apiUrl, { headers });
    const sha = existing.ok ? (await existing.json()).sha : undefined;

    const res = await fetch(apiUrl, {
      method: 'PUT', headers,
      body: JSON.stringify({ message: 'config: update supabase credentials', content: encoded, ...(sha ? { sha } : {}) })
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.message); }

    localStorage.setItem('ghToken', token);
    localStorage.setItem('sbUrl', url);
    localStorage.setItem('sbKey', key);
    checkConfig();
    showStatus('✓ 已保存到仓库！GitHub Pages 约 1 分钟后自动更新，之后所有设备无需重新配置', 'ok');
  } catch (e) {
    showStatus('保存失败：' + e.message, 'err');
  } finally {
    btn.disabled = false; btn.textContent = '☁️ 保存到仓库';
  }
}

async function testConnection() {
  const url = document.getElementById('sb-url').value.trim().replace(/\/$/, '') || localStorage.getItem('sbUrl');
  const key = document.getElementById('sb-key').value.trim() || localStorage.getItem('sbKey');
  if (!url || !key) { showStatus('请先填写 URL 和 Key', 'err'); return; }
  localStorage.setItem('sbUrl', url); localStorage.setItem('sbKey', key);
  showStatus('测试中…', '');
  try {
    const data = await sbGet('workout_logs', 'select=count&limit=1');
    showStatus('✓ 连接成功！', 'ok'); checkConfig();
  } catch (e) { showStatus('连接失败：' + e.message, 'err'); }
}
function showStatus(msg, type) {
  const el = document.getElementById('settings-status');
  el.textContent = msg; el.className = 'settings-status ' + type;
}

// ── Helpers ──
function checkReady() {
  const { url, key } = sbConfig();
  if (!url || !key) { showToast('请先在设置里配置 Supabase', 'error'); return false; }
  return true;
}
function setLoading(btn, on, offText) {
  btn.disabled = on; if (!on) btn.textContent = offText;
}

// ── Plans ──
let currentPlanIdx = null;
let plansCache     = [];
let _editingPlanId = null;

function getPlans() { return JSON.parse(localStorage.getItem('training_plans') || '[]'); }

function _parsePlanSets(str) {
  if (!str) return { count: 1, reps: '' };
  const m = str.match(/(\d+)\s*组\s*[×xX]\s*(\d[\d\-~～]*)/);
  if (m) return { count: Math.min(parseInt(m[1]), 8), reps: m[2] };
  return { count: 1, reps: '' };
}

function _planExToLogEx(ex) {
  // New standard format: sets is array of {reps, weight}; also handle legacy target_sets
  const setsArr = Array.isArray(ex.sets) ? ex.sets
                : Array.isArray(ex.target_sets) ? ex.target_sets
                : null;
  if (setsArr && setsArr.length > 0) {
    const firstReps = setsArr[0].reps ? String(setsArr[0].reps) : '';
    const setsLabel = setsArr.length + '组' + (firstReps ? ' × ' + firstReps : '');
    const weights = setsArr.map(s => s.weight).filter(w => w !== '' && w != null);
    let planWeights = null;
    if (weights.length > 0) {
      const unique = [...new Set(weights.map(String))];
      planWeights = unique.length === 1
        ? unique[0] + ' lb'
        : weights.map(String).join(' / ') + ' lb';
    }
    const notesStr = ex.notes ? (typeof ex.notes === 'string' ? ex.notes : ex.notes.join(' · ')) : null;
    const planTarget = [ex.target, notesStr].filter(Boolean).join(' · ') || null;
    return {
      name: ex.name, category: '计划',
      sets: setsArr.map(s => ({ reps: '', weight: s.weight || '', plan_weight: s.weight || '' })),
      plan_sets: setsLabel, plan_rest: ex.rest || null,
      plan_target: planTarget, plan_reps: firstReps,
      plan_weights: planWeights,
    };
  }
  // Legacy string format
  let planSets   = (typeof ex.sets === 'string' ? ex.sets : null) || null;
  let planRest   = ex.rest   || null;
  let planTarget = ex.target || null;
  if (!planSets && ex.conditions && ex.conditions.length > 0) {
    planSets = ex.conditions[0].sets || null;
    planRest = planRest || ex.conditions[0].rest || null;
  }
  const { count, reps } = _parsePlanSets(planSets);
  return {
    name: ex.name, category: '计划',
    sets: Array.from({ length: count }, () => ({ reps: '', weight: '', plan_weight: '' })),
    plan_sets: planSets, plan_rest: planRest, plan_target: planTarget, plan_reps: reps,
    plan_weights: null,
  };
}

function dbPlanToInternal(row) {
  const warmup = (row.plan_warmup || [])
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(w => ({ name: w.name, duration: w.duration, speed: w.speed, note: w.note }));
  const exercises = (row.plan_exercises || [])
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(ex => {
      const target_sets = (ex.plan_sets || [])
        .filter(s => !s.is_warmup)
        .sort((a, b) => a.set_number - b.set_number)
        .map(s => ({ reps: s.reps || '', weight: s.weight_lb != null ? String(s.weight_lb) : '' }));
      const obj = {
        name: ex.name, category: ex.category || '', tag: ex.tag || '',
        rest: ex.rest_time || '', target: ex.target || '', warning: ex.warning || '',
        notes: ex.notes || [], warmup_sets: ex.warmup_sets || [], conditions: ex.conditions || [],
      };
      if (target_sets.length > 0) obj.target_sets = target_sets;
      return obj;
    });
  return { _id: row.id, name: row.name, description: row.description || '', warmup, exercises };
}

async function _savePlanToDb(plan, isEdit, editId) {
  const { url, key } = sbConfig();
  if (!url || !key) return null;

  let planId;
  if (isEdit) {
    await sbPatch('training_plans', editId, { name: plan.name, description: plan.description || '', updated_at: new Date().toISOString() });
    await sbDeleteWhere('plan_warmup',   `plan_id=eq.${editId}`);
    await sbDeleteWhere('plan_exercises', `plan_id=eq.${editId}`);
    planId = editId;
  } else {
    const rows = await sbPostReturn('training_plans', { name: plan.name, description: plan.description || '' });
    planId = rows[0].id;
  }

  if (plan.warmup && plan.warmup.length > 0) {
    await sbPost('plan_warmup', plan.warmup.map((w, i) => ({
      plan_id: planId, sort_order: i,
      name: w.name || '', duration: w.duration || '', speed: w.speed || '', note: w.note || ''
    })));
  }

  for (let i = 0; i < (plan.exercises || []).length; i++) {
    const ex = plan.exercises[i];
    const exRows = await sbPostReturn('plan_exercises', {
      plan_id: planId, sort_order: i,
      name: ex.name || '', category: ex.category || '', tag: ex.tag || '',
      rest_time: ex.rest || '', target: ex.target || '', warning: ex.warning || '',
      notes: ex.notes || [], warmup_sets: ex.warmup_sets || [], conditions: ex.conditions || []
    });
    const exId = exRows[0].id;
    if (ex.target_sets && ex.target_sets.length > 0) {
      await sbPost('plan_sets', ex.target_sets.map((s, si) => ({
        exercise_id: exId, set_number: si + 1,
        reps: s.reps || '',
        weight_lb: s.weight !== '' && s.weight != null ? Number(s.weight) : null,
        is_warmup: false
      })));
    }
  }

  return planId;
}

async function renderPlanList() {
  const el = document.getElementById('plan-list');
  if (!el) return;
  const { url, key } = sbConfig();
  if (url && key) {
    el.innerHTML = '<div class="plan-empty" style="padding:1rem">加载中…</div>';
    try {
      const rows = await sbGet('training_plans', 'select=*,plan_warmup(*),plan_exercises(*,plan_sets(*))&order=created_at.asc');
      plansCache = rows.map(dbPlanToInternal);
      localStorage.setItem('training_plans', JSON.stringify(plansCache));
    } catch { plansCache = getPlans(); }
  } else {
    plansCache = getPlans();
  }
  _renderPlanListUI();
}

function _renderPlanListUI() {
  const el = document.getElementById('plan-list');
  if (!el) return;
  if (plansCache.length === 0) {
    el.innerHTML = '<div class="plan-empty">还没有计划<br>点右上角「＋ 导入 JSON」添加第一个训练计划</div>';
    return;
  }
  el.innerHTML = plansCache.map((plan, i) => {
    const exCount = (plan.exercises || []).length;
    const wmCount = (plan.warmup || []).length;
    const meta = [exCount + ' 个动作', wmCount ? wmCount + ' 个热身' : null].filter(Boolean).join(' · ');
    return `<div class="plan-card" onclick="showPlanDetail(${i})">
      <div>
        <div class="plan-card-name">${plan.name}</div>
        <div class="plan-card-meta">${meta}</div>
      </div>
      <span class="plan-card-arrow">›</span>
    </div>`;
  }).join('');
}

function showPlanDetail(idx) {
  currentPlanIdx = idx;
  const plan = plansCache[idx];
  if (!plan) return;
  document.getElementById('plan-list-view').style.display = 'none';
  document.getElementById('plan-detail-view').style.display = 'block';
  document.getElementById('plan-detail-content').innerHTML = renderPlanDetailHTML(plan);
}

function showPlanList() {
  currentPlanIdx = null;
  document.getElementById('plan-list-view').style.display = '';
  document.getElementById('plan-detail-view').style.display = 'none';
}

function renderPlanDetailHTML(plan) {
  let html = `<h2 class="plan-detail-name">${plan.name}</h2>`;

  if (plan.warmup && plan.warmup.length > 0) {
    html += `<div class="plan-section"><div class="plan-section-title">🔥 热身</div>`;
    plan.warmup.forEach(w => {
      html += `<div class="warmup-item"><div class="warmup-name">${w.name}</div><div>`;
      if (w.duration) html += `<span class="warmup-meta">${w.duration}</span>`;
      if (w.speed)    html += `<span class="warmup-meta">${w.speed}</span>`;
      html += `</div>`;
      if (w.note) html += `<div class="warmup-note">${w.note}</div>`;
      html += `</div>`;
    });
    html += `</div>`;
  }

  if (plan.exercises && plan.exercises.length > 0) {
    html += `<div class="plan-section"><div class="plan-section-title">🏋️ 训练动作</div>`;
    plan.exercises.forEach((ex, i) => {
      html += `<div class="plan-ex-block">
        <div class="plan-ex-header">
          <span class="plan-ex-num">${i + 1}</span>
          <span class="plan-ex-name">${ex.name}</span>
          ${ex.tag ? `<span class="plan-ex-tag">${ex.tag}</span>` : ''}
        </div>`;
      if (ex.warning) html += `<div class="plan-warning">⚠️ ${ex.warning}</div>`;
      if (ex.warmup_sets && ex.warmup_sets.length > 0) {
        html += `<div class="plan-warmup-sets"><span class="plan-detail-label">热身组</span>` +
          ex.warmup_sets.map(s => `<span class="plan-warmup-set-tag">${s}</span>`).join('') + `</div>`;
      }
      if (ex.target_sets && ex.target_sets.length > 0) {
        html += `<table class="sets-table plan-sets-table"><thead><tr><th>组</th><th>次数</th><th>重量(lb)</th></tr></thead><tbody>` +
          ex.target_sets.map((s, si) =>
            `<tr><td class="set-num">${si+1}</td><td>${s.reps||'—'}</td><td>${s.weight||'—'}</td></tr>`
          ).join('') + `</tbody></table>`;
        if (ex.rest) html += `<div class="plan-ex-meta"><span class="plan-meta-item">⏱ ${ex.rest}</span></div>`;
      } else if (ex.conditions && ex.conditions.length > 0) {
        ex.conditions.forEach(cond => {
          html += `<div class="plan-condition"><div class="plan-condition-if">${cond.if}</div>`;
          if (cond.alt && cond.alt.length > 0)
            html += `<div class="plan-condition-alt">→ 换做：${cond.alt.join(' / ')}</div>`;
          const bits = [];
          if (cond.sets) bits.push(`<span class="plan-meta-item">📋 ${cond.sets}</span>`);
          if (cond.rest) bits.push(`<span class="plan-meta-item">⏱ ${cond.rest}</span>`);
          if (bits.length) html += `<div class="plan-condition-sets">${bits.join('')}</div>`;
          html += `</div>`;
        });
      } else {
        const bits = [];
        if (ex.sets)    bits.push(`<span class="plan-meta-item">📋 ${ex.sets}</span>`);
        if (ex.rest)    bits.push(`<span class="plan-meta-item">⏱ ${ex.rest}</span>`);
        if (ex.purpose) bits.push(`<span class="plan-meta-item purpose">🎯 ${ex.purpose}</span>`);
        if (bits.length) html += `<div class="plan-ex-meta">${bits.join('')}</div>`;
      }
      if (ex.target) html += `<div class="plan-target">目标：${ex.target}</div>`;
      if (ex.notes && ex.notes.length > 0)
        html += `<ul class="plan-notes">${ex.notes.map(n => `<li>${n}</li>`).join('')}</ul>`;
      html += `</div>`;
    });
    html += `</div>`;
  }
  return html;
}

async function deleteCurrentPlan() {
  if (currentPlanIdx === null) return;
  const plan = plansCache[currentPlanIdx];
  if (!confirm(`确定删除「${plan.name}」吗？`)) return;
  const { url, key } = sbConfig();
  if (url && key && plan._id) {
    try { await sbDelete('training_plans', plan._id); }
    catch (e) { showToast('删除失败：' + e.message, 'error'); return; }
  }
  plansCache.splice(currentPlanIdx, 1);
  localStorage.setItem('training_plans', JSON.stringify(plansCache));
  showPlanList();
  _renderPlanListUI();
  showToast(`✓ 已删除「${plan.name}」`, 'success');
}

function exportCurrentPlan() {
  if (currentPlanIdx === null) return;
  const plan = plansCache[currentPlanIdx];
  const clean = { ...plan };
  delete clean._id;
  const json = JSON.stringify(clean, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = (plan.name || 'plan') + '.json';
  a.click();
  URL.revokeObjectURL(url);
}

function editCurrentPlan() {
  if (currentPlanIdx === null) return;
  openPlanEditor(currentPlanIdx);
}

function usePlanToday() {
  if (currentPlanIdx === null) return;
  const plan = plansCache[currentPlanIdx];
  if (!plan) return;
  selectedExercises = (plan.exercises || []).map(_planExToLogEx);
  renderExerciseCards();
  _setPlanQuickBar(plan.name);
  switchTab('workout');
  switchSubTab('w-record');
  showToast(`✓ 已加载「${plan.name}」，共 ${selectedExercises.length} 个动作`, 'success');
}

// ── Plan Editor ──
let _planEditorBase = null;

function _planExToEditorEx(ex) {
  const notesStr = ex.notes ? (typeof ex.notes === 'string' ? ex.notes : ex.notes.join(' · ')) : '';
  // New standard format: sets is array of {reps, weight}
  const setsArr = Array.isArray(ex.sets) ? ex.sets
                : Array.isArray(ex.target_sets) ? ex.target_sets
                : null;
  if (setsArr) {
    return {
      name: ex.name, category: ex.category || '计划',
      rest: ex.rest || '', target: ex.target || '', notes: notesStr,
      sets: setsArr.map(s => ({ reps: s.reps || '', weight: s.weight || '' })),
    };
  }
  // Legacy string format
  const { count, reps } = _parsePlanSets(typeof ex.sets === 'string' ? ex.sets : '');
  return {
    name: ex.name, category: ex.category || '计划',
    rest: ex.rest || (ex.conditions?.[0]?.rest) || '',
    target: ex.target || '', notes: notesStr,
    sets: Array.from({ length: count || 1 }, () => ({ reps, weight: '' })),
  };
}

function openPlanEditor(idx) {
  if (idx !== null && idx !== undefined) {
    const plan = plansCache[idx];
    currentPlanIdx = idx;
    _editingPlanId = plan._id || null;
    _planEditorBase = { ...plan };
    document.getElementById('plan-editor-name').value = plan.name || '';
    planEditorExercises = (plan.exercises || []).map(_planExToEditorEx);
  } else {
    _editingPlanId = null;
    _planEditorBase = null;
    document.getElementById('plan-editor-name').value = '';
    planEditorExercises = [];
  }
  renderPlanEditorExCards();
  document.getElementById('plan-list-view').style.display = 'none';
  document.getElementById('plan-detail-view').style.display = 'none';
  document.getElementById('plan-editor-view').style.display = 'block';
}

function closePlanEditor() {
  const wasEditing = !!_editingPlanId && currentPlanIdx !== null;
  document.getElementById('plan-editor-view').style.display = 'none';
  if (wasEditing) {
    document.getElementById('plan-detail-view').style.display = 'block';
    const plan = plansCache[currentPlanIdx];
    if (plan) document.getElementById('plan-detail-content').innerHTML = renderPlanDetailHTML(plan);
  } else {
    showPlanList();
  }
  _editingPlanId = null;
  _planEditorBase = null;
}

function renderPlanEditorExCards() {
  const container = document.getElementById('plan-editor-exercises');
  if (!container) return;
  if (planEditorExercises.length === 0) { container.innerHTML = ''; return; }
  container.innerHTML = planEditorExercises.map((ex, ei) => `
    <div class="ex-card">
      <div class="ex-card-header">
        <span><span class="ex-card-name">${ex.name}</span><span class="ex-card-cat">${ex.category}</span></span>
        <button class="ex-card-remove" onclick="removePlanEditorEx(${ei})">✕</button>
      </div>
      <div class="plan-editor-ex-meta">
        <div class="plan-editor-field">
          <span class="plan-editor-label">休息时间</span>
          <input class="plan-editor-meta-input" type="text" value="${ex.rest}" placeholder="90秒"
            oninput="updatePlanEditorMeta(${ei},'rest',this.value)" />
        </div>
        <div class="plan-editor-field">
          <span class="plan-editor-label">目标提示</span>
          <input class="plan-editor-meta-input" type="text" value="${ex.target}" placeholder="RIR 1-2…"
            oninput="updatePlanEditorMeta(${ei},'target',this.value)" />
        </div>
      </div>
      <div class="plan-editor-field" style="margin-bottom:.25rem">
        <span class="plan-editor-label">备注</span>
        <input class="plan-editor-meta-input" type="text" value="${ex.notes || ''}" placeholder="动作要点、注意事项…"
          oninput="updatePlanEditorMeta(${ei},'notes',this.value)" />
      </div>
      <table class="sets-table">
        <thead><tr><th>组</th><th>次数范围</th><th>重量(lb)</th><th></th></tr></thead>
        <tbody>${(ex.sets || []).map((s, si) => `
          <tr>
            <td class="set-num">${si + 1}</td>
            <td><input class="set-input" type="text" value="${s.reps}" placeholder="8-12"
              oninput="updatePlanEditorSet(${ei},${si},'reps',this.value)" /></td>
            <td><input class="set-input" type="number" min="0" step="0.5" value="${s.weight}" placeholder="—"
              oninput="updatePlanEditorSet(${ei},${si},'weight',this.value)" /></td>
            <td>${(ex.sets || []).length > 1
              ? `<button class="remove-set-btn" onclick="removePlanEditorSet(${ei},${si})">−</button>`
              : '<span style="display:inline-block;width:22px"></span>'}</td>
          </tr>`).join('')}
        </tbody>
      </table>
      <div class="ex-card-footer">
        <button class="add-set-btn" onclick="addPlanEditorSet(${ei})">＋ 添加组</button>
      </div>
    </div>`).join('');
}

function removePlanEditorEx(ei) { planEditorExercises.splice(ei, 1); renderPlanEditorExCards(); }
function addPlanEditorSet(ei) { planEditorExercises[ei].sets.push({ reps: '', weight: '' }); renderPlanEditorExCards(); }
function removePlanEditorSet(ei, si) { planEditorExercises[ei].sets.splice(si, 1); renderPlanEditorExCards(); }
function updatePlanEditorSet(ei, si, field, val) { planEditorExercises[ei].sets[si][field] = val; }
function updatePlanEditorMeta(ei, field, val) { planEditorExercises[ei][field] = val; }

async function savePlanFromEditor() {
  const name = document.getElementById('plan-editor-name').value.trim();
  if (!name) { showToast('请输入计划名称', 'error'); return; }
  if (planEditorExercises.length === 0) { showToast('请至少添加一个动作', 'error'); return; }

  const isEdit = !!_editingPlanId;
  const plan = {
    ...(_planEditorBase || {}),
    name,
    exercises: planEditorExercises.map(ex => {
      const obj = { name: ex.name, category: ex.category, sets: ex.sets };
      if (ex.rest)   obj.rest   = ex.rest;
      if (ex.target) obj.target = ex.target;
      if (ex.notes)  obj.notes  = ex.notes;
      return obj;
    }),
  };
  delete plan._id;

  const btn = document.getElementById('plan-editor-save-btn');
  btn.disabled = true; btn.textContent = '保存中…';

  try {
    const planId = await _savePlanToDb(plan, isEdit, _editingPlanId);
    if (isEdit) {
      const idx = plansCache.findIndex(p => p._id === _editingPlanId);
      if (idx >= 0) plansCache[idx] = { ...plan, _id: _editingPlanId };
    } else {
      plansCache.push({ ...plan, _id: planId });
    }
    localStorage.setItem('training_plans', JSON.stringify(plansCache));
    showToast(`✓ 已${isEdit ? '保存' : '创建'}「${name}」`, 'success');
    closePlanEditor();
    _renderPlanListUI();
  } catch (e) {
    showToast('保存失败：' + e.message, 'error');
    btn.disabled = false; btn.textContent = isEdit ? '保存计划' : '创建计划';
  }
}

// ── Import Modal ──
function openImportModal() {
  _editingPlanId = null;
  document.getElementById('import-json').value = '';
  document.getElementById('import-modal-title').textContent = '导入训练计划';
  document.querySelector('#import-modal .save-btn').textContent = '导入计划';
  document.getElementById('import-overlay').classList.add('show');
  document.getElementById('import-modal').classList.add('show');
}
function closeImportModal() {
  document.getElementById('import-overlay').classList.remove('show');
  document.getElementById('import-modal').classList.remove('show');
  _editingPlanId = null;
  document.getElementById('import-modal-title').textContent = '导入训练计划';
  document.querySelector('#import-modal .save-btn').textContent = '导入计划';
}
async function confirmImport() {
  const raw = document.getElementById('import-json').value.trim();
  if (!raw) { showToast('请粘贴 JSON 内容', 'error'); return; }
  let plan;
  try { plan = JSON.parse(raw); } catch { showToast('JSON 格式错误，请检查后重试', 'error'); return; }
  if (!plan.name) { showToast('计划缺少 name 字段', 'error'); return; }
  if (!Array.isArray(plan.exercises)) { showToast('计划缺少 exercises 数组', 'error'); return; }

  const isEdit = !!_editingPlanId;
  const btn = document.querySelector('#import-modal .save-btn');
  btn.disabled = true; btn.textContent = '保存中…';

  try {
    const planId = await _savePlanToDb(plan, isEdit, _editingPlanId);
    if (isEdit) {
      const idx = plansCache.findIndex(p => p._id === _editingPlanId);
      if (idx >= 0) plansCache[idx] = { ...plan, _id: _editingPlanId };
    } else {
      plansCache.push({ ...plan, _id: planId });
    }
    localStorage.setItem('training_plans', JSON.stringify(plansCache));
    showToast(`✓ 已${isEdit ? '更新' : '导入'}「${plan.name}」`, 'success');
    closeImportModal();
    _renderPlanListUI();
  } catch (e) {
    showToast((isEdit ? '更新' : '导入') + '失败：' + e.message, 'error');
    btn.disabled = false; btn.textContent = isEdit ? '保存修改' : '导入计划';
  }
}

const EXAMPLE_PLAN = {"name":"背日","warmup":[{"name":"跑步机快走","duration":"5分钟","speed":"5.5-6 km/h","note":"微微出汗即可"}],"exercises":[{"name":"高位下拉","tag":"主动作","warmup_sets":["工作重量50% × 12","工作重量70% × 8"],"sets":"4组 × 8-12次","rest":"90秒","target":"最后一组还能剩1-2次力竭余量（RIR 1-2）"},{"name":"杠铃划船","warning":"先做空杆测试","conditions":[{"if":"如果下背完全没感觉","sets":"3组 × 8-10次","rest":"2分钟"},{"if":"如果下背还有酸紧","alt":["胸托划船","坐姿划船"],"sets":"3组 × 8-12次"}]},{"name":"坐姿划船","sets":"2组 × 10-12次","rest":"90秒","notes":["胸挺起来","肩胛骨主动后缩","不要后仰借力"]},{"name":"面拉","sets":"3组 × 12-15次","rest":"60秒","target":"拉向鼻子或眼睛高度","purpose":"后三角、菱形肌、肩袖"},{"name":"哑铃弯举","sets":"3组 × 10-15次","rest":"60秒"}]};

function fillExamplePlan() {
  document.getElementById('import-json').value = JSON.stringify(EXAMPLE_PLAN, null, 2);
}

// ── Plan Picker Modal ──
async function openPlanPickerModal() {
  if (plansCache.length === 0) {
    const { url, key } = sbConfig();
    if (url && key) {
      try {
        const rows = await sbGet('training_plans', 'select=*&order=created_at.asc');
        plansCache = rows.map(r => ({ ...r.plan_data, _id: r.id, name: r.name }));
        localStorage.setItem('training_plans', JSON.stringify(plansCache));
      } catch { plansCache = getPlans(); }
    } else { plansCache = getPlans(); }
  }
  if (plansCache.length === 0) { showToast('还没有计划，去「计划」tab 导入', 'error'); return; }
  document.getElementById('plan-picker-list').innerHTML = plansCache.map((plan, i) => {
    const exCount = (plan.exercises || []).length;
    return `<div class="plan-picker-item" onclick="selectPlanFromPicker(${i})">
      <div>
        <div class="plan-picker-item-name">${plan.name}</div>
        <div class="plan-picker-item-meta">${exCount} 个动作</div>
      </div>
      <span style="color:var(--muted);font-size:1.1rem">›</span>
    </div>`;
  }).join('');
  document.getElementById('plan-picker-overlay').classList.add('show');
  document.getElementById('plan-picker-modal').classList.add('show');
}
function closePlanPickerModal() {
  document.getElementById('plan-picker-overlay').classList.remove('show');
  document.getElementById('plan-picker-modal').classList.remove('show');
}
function selectPlanFromPicker(idx) {
  const plan = plansCache[idx];
  if (!plan) return;
  selectedExercises = (plan.exercises || []).map(_planExToLogEx);
  renderExerciseCards();
  _setPlanQuickBar(plan.name);
  closePlanPickerModal();
  showToast(`✓ 已加载「${plan.name}」`, 'success');
}
function _setPlanQuickBar(name) {
  const btn = document.getElementById('plan-quick-btn');
  const clr = document.getElementById('plan-quick-clear');
  if (btn) btn.textContent = name;
  if (clr) clr.style.display = '';
}
function clearSelectedPlan() {
  const btn = document.getElementById('plan-quick-btn');
  const clr = document.getElementById('plan-quick-clear');
  if (btn) btn.textContent = '选择今日计划…';
  if (clr) clr.style.display = 'none';
  selectedExercises = [];
  renderExerciseCards();
  showToast('已清空计划和动作', 'success');
}

// ── Toast ──
let _toastTimer;
function showToast(msg, type = '') {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  clearTimeout(_toastTimer);
  t.textContent = msg; t.className = `toast ${type}`;
  requestAnimationFrame(() => t.classList.add('show'));
  _toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
}
