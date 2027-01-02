// ===== ЗВУК =====
let audioCtx = null;
function playClick() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.12);
  } catch (e) {}
}

// ===== НАСТРОЙКИ =====
const WORKER_URL = 'https://prgram-auth.pen819840.workers.dev';
const BOT_USERNAME = 'Vhod_on_site_bot';

if (localStorage.getItem('prgram_logged_in') === 'true' && !localStorage.getItem('prgram_auth_token')) {
  localStorage.removeItem('prgram_logged_in');
  localStorage.removeItem('prgram_nick');
  console.warn('Старая сессия без токена сброшена. Войдите заново.');
}

let globalTheme = 'dark';
let rainInterval = null;
let customEmojis = [];
let uploadedImages = [];
let customStaff = [];
let siteTexts = {};
let editorMode = false;

let captchaId = null;
let captchaLevel = 1;
let captchaPuzzleTarget = 50;

const RAIN_SETS = {
  dark: [], light: [],
  cyberpunk: ['💜','💗','⚡','🌀','💎'],
  neon: ['💚','💙','💎','✨'],
  newyear: ['❄️','🎄','🎁','⭐','🔔'],
  christmas: ['❄️','🎄','🎁','⭐','🔔','🎅'],
  halloween: ['🎃','👻','🦇','🕷️','💀'],
  fire: ['🔥','💥','⭐'],
  ice: ['❄️','💎','⭐'],
  tropic: ['🌴','🌺','☀️','🍹']
};

const ROLE_MAP = {
  'helper': { title: 'Helper / Стажёр', cls: 'helper', emoji: '🌱', rank: 1 },
  'st.helper': { title: 'St.Helper', cls: 'st-helper', emoji: '🌿', rank: 2 },
  'ml.moderator': { title: 'Ml.Moderator', cls: 'ml-moderator', emoji: '🛡️', rank: 3 },
  'moderator': { title: 'Moderator', cls: 'moderator', emoji: '⚔️', rank: 4 },
  'st.moder': { title: 'St.Moder', cls: 'st-moder', emoji: '🛡️', rank: 5 },
  'ml.admin': { title: 'Ml.Admin', cls: 'ml-admin', emoji: '⭐', rank: 6 },
  'admin': { title: 'Admin', cls: 'admin', emoji: '🛡️', rank: 7 },
  'st.admin': { title: 'St.Admin', cls: 'st-admin', emoji: '🛡️', rank: 8 },
  'glava': { title: 'Glava', cls: 'glava', emoji: '⚖️', rank: 9 },
  'so-owner': { title: 'Совлд', cls: 'so-owner', emoji: '🤝', rank: 10 },
  'founder': { title: 'Основатель', cls: 'founder', emoji: '👑', rank: 10 },
  'owner': { title: 'Владелец', cls: 'owner', emoji: '👑', rank: 10 }
};

function normNick(nick) { return String(nick || '').replace('@', '').trim().toLowerCase(); }
function displayNick(nick) {
  const raw = String(nick || '').replace('@', '').trim();
  if (!raw) return 'Гость';
  if (raw.toLowerCase() === 'programvlast') return 'Programvlast';
  return raw;
}
function isSafeNick(nick) { return /^[a-zA-Z0-9_]{3,32}$/.test(String(nick || '').replace('@', '')); }

async function loadGlobalSettings() {
  try {
    const res = await fetch(`${WORKER_URL}/settings?t=${Date.now()}`, { cache: 'no-store' });
    const data = await res.json();
    const settings = data.settings || {};
    globalTheme = settings.global_theme || 'dark';
    try { customEmojis = settings.custom_emojis ? JSON.parse(settings.custom_emojis) : []; } catch { customEmojis = []; }
    try { uploadedImages = settings.uploaded_images ? JSON.parse(settings.uploaded_images) : []; } catch { uploadedImages = []; }
    try { siteTexts = settings.site_texts ? JSON.parse(settings.site_texts) : {}; } catch { siteTexts = {}; }
    const textWeight = settings.text_weight || '600';
    const neon = settings.neon_strength || '20';
    document.documentElement.style.setProperty('--text-weight', textWeight);
    document.documentElement.style.setProperty('--neon-strength', neon + '%');
    const fwSlider = document.getElementById('fontWeightSlider'); if (fwSlider) fwSlider.value = textWeight;
    const fwVal = document.getElementById('fontWeightVal'); if (fwVal) fwVal.textContent = textWeight;
    const nSlider = document.getElementById('neonSlider'); if (nSlider) nSlider.value = neon;
    const nVal = document.getElementById('neonVal'); if (nVal) nVal.textContent = neon;
    const capSel = document.getElementById('captchaLevelSelect'); if (capSel) capSel.value = settings.captcha_level || '1';
    const monTog = document.getElementById('monitorToggle'); if (monTog) monTog.checked = settings.monitoring_enabled !== 'false';
    if (customEmojis.length) RAIN_SETS.custom = customEmojis;
    applySiteTexts();
    const userTheme = localStorage.getItem('prgram_theme');
    let effectiveTheme;
    if (userTheme === 'light') effectiveTheme = 'light';
    else if (globalTheme && globalTheme !== 'dark' && globalTheme !== 'light') effectiveTheme = globalTheme;
    else effectiveTheme = userTheme || 'dark';
    document.documentElement.setAttribute('data-theme', effectiveTheme);
    const btn = document.getElementById('themeBtn'); if (btn) btn.textContent = effectiveTheme === 'dark' ? '🌙' : '☀️';
    if (localStorage.getItem('prgram_rain_disabled') !== 'true') startEmojiRain(effectiveTheme);
  } catch (e) { console.error('Settings load error:', e); }
}

async function loadStaffRoles() {
  try {
    const res = await fetch(`${WORKER_URL}/staff?t=${Date.now()}`, { cache: 'no-store' });
    const data = await res.json();
    customStaff = (data.staff || []).map(s => ({
      ...s,
      username: normNick(s.username),
      display_username: displayNick(s.display_username || s.username)
    }));
  } catch (e) { customStaff = []; }
}

function applySiteTexts() {
  document.querySelectorAll('[data-editable]').forEach(el => {
    const key = el.dataset.editable;
    if (siteTexts[key] !== undefined) el.innerHTML = siteTexts[key];
  });
}

function ensureRainContainer() {
  let container = document.getElementById('emojiRain');
  if (!container) { container = document.createElement('div'); container.id = 'emojiRain'; document.body.appendChild(container); }
  return container;
}

function startEmojiRain(themeName) {
  if (rainInterval) clearInterval(rainInterval);
  const container = ensureRainContainer();
  container.innerHTML = '';
  if (localStorage.getItem('prgram_rain_disabled') === 'true') return;
  const themeSet = RAIN_SETS[themeName] || [];
  const customSet = customEmojis || [];
  const images = uploadedImages || [];
  const combined = [...new Set([...themeSet, ...customSet])];
  if (!combined.length && !images.length) return;
  rainInterval = setInterval(() => {
    const useImage = images.length && Math.random() < 0.5;
    if (useImage) {
      const imgSrc = images[Math.floor(Math.random() * images.length)];
      const el = document.createElement('img');
      el.className = 'rain-emoji'; el.src = imgSrc; el.style.left = Math.random() * 100 + '%';
      el.style.animationDuration = (5 + Math.random() * 5) + 's'; el.style.width = '40px'; el.style.height = '40px'; el.style.objectFit = 'contain';
      el.addEventListener('click', (e) => { e.stopPropagation(); playClick(); createClickEffect(e.clientX, e.clientY, imgSrc, true); el.remove(); });
      container.appendChild(el); setTimeout(() => el.remove(), 12000);
    } else {
      const pool = combined.length ? combined : ['👤'];
      const emoji = pool[Math.floor(Math.random() * pool.length)];
      const el = document.createElement('div');
      el.className = 'rain-emoji'; el.textContent = emoji; el.style.left = Math.random() * 100 + '%';
      el.style.animationDuration = (5 + Math.random() * 5) + 's'; el.style.fontSize = (1.5 + Math.random() * 1.5) + 'rem';
      el.addEventListener('click', (e) => { e.stopPropagation(); playClick(); createClickEffect(e.clientX, e.clientY, emoji, false); el.remove(); });
      container.appendChild(el); setTimeout(() => el.remove(), 12000);
    }
  }, 600);
}

function createClickEffect(x, y, content, isImage) {
  const fx = document.createElement('div'); fx.className = 'click-effect';
  if (isImage) { const img = document.createElement('img'); img.src = content; img.style.width = '40px'; img.style.height = '40px'; fx.appendChild(img); }
  else fx.textContent = content;
  fx.style.left = x + 'px'; fx.style.top = y + 'px'; document.body.appendChild(fx); setTimeout(() => fx.remove(), 700);
}

function getStore(key) { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { return []; } }
function setStore(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
function escapeHtml(str) { return String(str).replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s])); }

let userId = localStorage.getItem('prgram_user_id');
if (!userId) { userId = 'u_' + Math.random().toString(36).slice(2, 10); localStorage.setItem('prgram_user_id', userId); }

function getProfileNick() { return localStorage.getItem('prgram_nick') || ''; }
function setProfileNick(n) { localStorage.setItem('prgram_nick', n); }
function updateProfileDisplay() { const n = getProfileNick(); const el = document.getElementById('profileNickDisplay'); if (el) el.textContent = n ? `(@${displayNick(n)})` : ''; }
updateProfileDisplay();
function isLoggedIn() { return localStorage.getItem('prgram_logged_in') === 'true' && !!localStorage.getItem('prgram_auth_token'); }
function isFounder() { return normNick(getProfileNick()) === 'programvlast'; }

function getAuthHeaders() {
  const username = normNick(getProfileNick());
  const token = localStorage.getItem('prgram_auth_token') || '';
  return { 'Content-Type': 'application/json', 'X-Auth-User': username, 'X-Auth-Token': token };
}

const ADMIN_LIST = {
  '@Programvlast': { role: 'Основатель', emoji: '👑', roleClass: 'founder', rank: 10 },
  '@Jester528': { role: 'Совлд', emoji: '🤝', roleClass: 'so-owner', rank: 9 },
  '@snake_499': { role: 'Админ', emoji: '🛡️', roleClass: 'admin', rank: 7 },
  '@kitiketeti': { role: 'Совлд', emoji: '🤝', roleClass: 'so-owner', rank: 9 },
  '@Zhngdnsk': { role: 'Ml.Admin', emoji: '⭐', roleClass: 'ml-admin', rank: 6 },
  '@phoenixxpo': { role: 'Владелец', emoji: '👑', roleClass: 'owner', rank: 10 },
  '@JohnDaveyHarrs': { role: 'St.Admin', emoji: '🛡️', roleClass: 'st-admin', rank: 8 },
};

function getAdminInfo(nick) {
  if (!nick) return null;
  const uname = normNick(nick);
  const custom = customStaff.find(s => normNick(s.username) === uname);
  if (custom) return { role: custom.role_title, emoji: custom.emoji, roleClass: custom.role_class, rank: custom.rank, display: custom.display_username || displayNick(custom.username) };
  const key = Object.keys(ADMIN_LIST).find(k => normNick(k) === uname);
  return key ? ADMIN_LIST[key] : null;
}

function getStatusEmoji(nick, remoteEmoji) {
  if (remoteEmoji) return remoteEmoji;
  const info = getAdminInfo(nick);
  return info ? info.emoji : (localStorage.getItem('prgram_emoji_' + normNick(nick)) || '');
}
function setStatusEmoji(nick, emoji) { localStorage.setItem('prgram_emoji_' + normNick(nick), emoji); }

function nickWithStatus(nick, remoteEmoji, online, customStatus) {
  const info = getAdminInfo(nick);
  const emoji = getStatusEmoji(nick, remoteEmoji);
  let roleHtml = info ? `<span class="status-tag ${info.roleClass}">${info.role}</span>` : `<span class="status-tag user">Участник</span>`;
  let onlineHtml = '';
  if (online !== undefined) onlineHtml = online ? `<span class="online-dot online"></span><span class="online-text online">В сети</span>` : `<span class="online-dot offline"></span><span class="online-text offline">Оффлайн</span>`;
  let customHtml = customStatus ? `<div class="custom-status">${escapeHtml(customStatus)}</div>` : '';
  return `${emoji || '👤'} ${escapeHtml(displayNick(nick || 'Гость'))} ${roleHtml}${onlineHtml}${customHtml}`;
}

async function renderStaff() {
  const grid = document.getElementById('staffGrid'); if (!grid) return;
  let usersMap = {};
  try {
    const res = await fetch(`${WORKER_URL}/users?t=${Date.now()}`, { cache: 'no-store' });
    const data = await res.json();
    (data.users || []).forEach(u => { usersMap[normNick(u.username)] = u; });
  } catch (e) {}
  const list = [];
  Object.entries(ADMIN_LIST).forEach(([nick, info]) => list.push({ nick: displayNick(nick), info, base: true }));
  customStaff.forEach(cs => {
    const un = normNick(cs.username);
    if (!list.find(x => normNick(x.nick) === un)) {
      list.push({
        nick: displayNick(cs.display_username || cs.username),
        info: { role: cs.role_title, emoji: cs.emoji, roleClass: cs.role_class, rank: cs.rank },
        base: false
      });
    }
  });
  grid.innerHTML = list.map(({ nick, info, base }) => {
    const un = normNick(nick);
    const user = usersMap[un];
    const emoji = (user && user.status_emoji) || info.emoji;
    const online = !!(user && user.online);
    const custom = user?.custom_status || '';
    const onlineHtml = online
      ? `<div class="staff-online"><span class="online-dot online"></span><span class="online-text online">В сети</span></div>`
      : `<div class="staff-online"><span class="online-dot offline"></span><span class="online-text offline">Оффлайн</span></div>`;
    const removeBtn = (!base && editorMode && isFounder()) ? `<button class="staff-remove-btn" data-remove-staff="${escapeHtml(un)}">×</button>` : '';
    let roleSelect = '';
    if (editorMode && isFounder()) {
      const currentKey = Object.keys(ROLE_MAP).find(k => ROLE_MAP[k].cls === info.roleClass) || 'helper';
      roleSelect = `<select class="form-input staff-role-select" data-edit-role="${escapeHtml(un)}">
        ${Object.keys(ROLE_MAP).map(rk => `<option value="${rk}" ${rk === currentKey ? 'selected' : ''}>${ROLE_MAP[rk].title}</option>`).join('')}
      </select><button class="btn small" data-save-role="${escapeHtml(un)}">💾 Сохранить ранг</button>`;
    }
    return `<div class="staff-card">${removeBtn}<div class="staff-avatar">${emoji}</div><div class="staff-info"><div class="staff-nick">@${escapeHtml(displayNick(nick))}</div><div class="staff-role ${info.roleClass}">${info.role}</div>${onlineHtml}${custom ? `<div class="custom-status">${escapeHtml(custom)}</div>` : ''}${roleSelect}</div></div>`;
  }).join('');
  grid.querySelectorAll('[data-remove-staff]').forEach(btn => btn.addEventListener('click', async () => {
    playClick(); const uname = btn.dataset.removeStaff;
    if (!confirm(`Удалить @${uname} из состава и снять роль?`)) return;
    try {
      if (!(await require2FA('staff_delete'))) return;
      const res = await fetch(`${WORKER_URL}/staff/${encodeURIComponent(uname)}`, { method: 'DELETE', headers: getAuthHeaders() });
      if (!res.ok) { alert('Ошибка удаления'); return; }
      await loadStaffRoles();
      await renderStaff(); renderReviews(); renderQuestions(); renderMyReviews(); renderMyQuestions();
      alert('Удалено');
    } catch (e) { alert('Ошибка'); }
  }));
  grid.querySelectorAll('[data-save-role]').forEach(btn => btn.addEventListener('click', async () => {
    if (!isFounder()) return;
    playClick();
    const un = btn.dataset.saveRole;
    const select = grid.querySelector(`[data-edit-role="${un}"]`);
    const roleKey = select?.value;
    const roleInfo = ROLE_MAP[roleKey];
    if (!roleInfo) { alert('Неверный ранг'); return; }
    try {
      if (!(await require2FA('staff_update'))) return;
      const res = await fetch(`${WORKER_URL}/staff`, {
        method: 'PUT', headers: getAuthHeaders(),
        body: JSON.stringify({
          username: un,
          role_key: roleKey,
          role_title: roleInfo.title,
          role_class: roleInfo.cls,
          emoji: roleInfo.emoji,
          rank: roleInfo.rank
        })
      });
      if (!res.ok) { alert('Ошибка обновления'); return; }
      await loadStaffRoles(); await renderStaff(); renderReviews(); renderQuestions();
      alert('Ранг обновлён!');
    } catch (e) { alert('Ошибка'); }
  }));
}

function applyUserTheme(theme) {
  localStorage.setItem('prgram_theme', theme);
  let effective;
  if (theme === 'light') effective = 'light';
  else if (globalTheme && globalTheme !== 'dark' && globalTheme !== 'light') effective = globalTheme;
  else effective = 'dark';
  document.documentElement.setAttribute('data-theme', effective);
  const btn = document.getElementById('themeBtn'); if (btn) btn.textContent = effective === 'dark' ? '🌙' : '☀️';
  startEmojiRain(effective);
}

const burgerBtn = document.getElementById('burgerBtn');
const drawer = document.getElementById('drawer');
const drawerOverlay = document.getElementById('drawerOverlay');
burgerBtn?.addEventListener('click', () => { playClick(); burgerBtn.classList.toggle('open'); drawer.classList.toggle('open'); drawerOverlay.classList.toggle('show'); });
drawerOverlay?.addEventListener('click', () => { burgerBtn.classList.remove('open'); drawer.classList.remove('open'); drawerOverlay.classList.remove('show'); });
drawer?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { burgerBtn.classList.remove('open'); drawer.classList.remove('open'); drawerOverlay.classList.remove('show'); }));

const profileModal = document.getElementById('profileModal');
document.getElementById('profileBtn')?.addEventListener('click', async () => {
  playClick();
  if (!isLoggedIn()) { document.getElementById('loginModal').classList.add('show'); return; }
  const nick = getProfileNick();
  document.getElementById('profileNickInput').value = '@' + displayNick(nick);
  const info = getAdminInfo(nick);
  const group = document.getElementById('statusEmojiGroup');
  const customGroup = document.getElementById('customStatusGroup');
  const roleBadge = document.getElementById('profileRoleBadge');
  if (roleBadge) roleBadge.innerHTML = info ? `<span class="status-tag ${info.roleClass}">${info.role}</span>` : `<span class="status-tag user">Участник</span>`;
  const rainToggle = document.getElementById('rainToggle'); if (rainToggle) rainToggle.checked = localStorage.getItem('prgram_rain_disabled') !== 'true';
  if (info) {
    group.style.display = 'block'; document.getElementById('statusEmojiSelect').value = getStatusEmoji(nick);
    if (info.rank >= 5) {
      customGroup.style.display = 'block';
      try {
        const res = await fetch(`${WORKER_URL}/users?t=${Date.now()}`, { cache: 'no-store' });
        const data = await res.json();
        const user = (data.users || []).find(u => normNick(u.username) === normNick(nick));
        document.getElementById('customStatusInput').value = user?.custom_status || '';
      } catch (e) {}
    } else customGroup.style.display = 'none';
  } else { group.style.display = 'none'; customGroup.style.display = 'none'; }
  const coins = await fetchCoins(normNick(nick));
  const pc = document.getElementById('profileCoins'); if (pc) pc.textContent = coins;
  profileModal.classList.add('show');
});
document.getElementById('profileCancel')?.addEventListener('click', () => { playClick(); profileModal.classList.remove('show'); });
document.getElementById('profileSave')?.addEventListener('click', async () => {
  playClick(); const nick = getProfileNick(); const info = getAdminInfo(nick);
  const rainToggle = document.getElementById('rainToggle');
  if (rainToggle) {
    const disabled = !rainToggle.checked;
    localStorage.setItem('prgram_rain_disabled', disabled ? 'true' : 'false');
    if (disabled) { if (rainInterval) clearInterval(rainInterval); const c = ensureRainContainer(); c.innerHTML = ''; }
    else startEmojiRain(document.documentElement.getAttribute('data-theme') || globalTheme);
  }
  if (info) {
    const emoji = document.getElementById('statusEmojiSelect').value; setStatusEmoji(nick, emoji);
    try {
      const res = await fetch(`${WORKER_URL}/status`, {
        method: 'PUT', headers: getAuthHeaders(),
        body: JSON.stringify({ username: normNick(nick), status_emoji: emoji })
      });
      if (!res.ok) console.warn('status save failed', res.status);
    } catch (e) {}
    const customInput = document.getElementById('customStatusInput');
    if (customInput && info.rank >= 5) {
      const cs = customInput.value.trim();
      try {
        await fetch(`${WORKER_URL}/custom-status`, {
          method: 'PUT', headers: getAuthHeaders(),
          body: JSON.stringify({ username: normNick(nick), custom_status: cs })
        });
      } catch (e) {}
    }
  }
  profileModal.classList.remove('show');
  await renderStaff(); renderReviews(); renderQuestions(); renderMyReviews(); renderMyQuestions();
});

document.getElementById('logoutBtn')?.addEventListener('click', () => {
  playClick();
  if (!confirm('Выйти из аккаунта? Придётся заново войти через Telegram.')) return;
  localStorage.removeItem('prgram_logged_in');
  localStorage.removeItem('prgram_nick');
  localStorage.removeItem('prgram_auth_token');
  profileModal.classList.remove('show');
  updateProfileDisplay();
  const adminSection = document.getElementById('adminSection');
  const adminLink = document.getElementById('adminLink');
  if (adminSection) adminSection.style.display = 'none';
  if (adminLink) adminLink.style.display = 'none';
  alert('Вы вышли из аккаунта. Теперь войдите заново через Telegram.');
});

document.getElementById('resetCoinsBtn')?.addEventListener('click', async () => {
  playClick();
  if (!confirm('Аннулировать все ваши монеты? Это действие нельзя отменить.')) return;
  const nick = normNick(getProfileNick());
  if (!nick) { alert('Войди в аккаунт'); return; }
  try {
    if (!(await require2FA('coins_reset'))) return;
    const res = await fetch(`${WORKER_URL}/coins/reset`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ username: nick }) });
    const data = await res.json();
    if (data.ok) {
      const pc = document.getElementById('profileCoins'); if (pc) pc.textContent = '0';
      renderLeaderboard();
      alert('Монеты аннулированы 🗑️');
    } else alert('Ошибка: ' + (data.error || 'unknown'));
  } catch (e) { alert('Ошибка соединения'); }
});

let loginPoll = null;
document.getElementById('loginSubmit')?.addEventListener('click', async (e) => {
  playClick();
  const btn = e.currentTarget;
  if (btn.disabled) return;
  btn.disabled = true; setTimeout(() => btn.disabled = false, 2000);
  try {
    const res = await fetch(`${WORKER_URL}/create-token`, { cache: 'no-store' });
    if (res.status === 429) { alert('Слишком много попыток. Подожди минуту.'); return; }
    const data = await res.json();
    const token = data.token;
    if (!token) { alert(data.error ? 'Ошибка сервера: ' + data.error : 'Ошибка создания токена'); return; }
    window.open(`https://t.me/${BOT_USERNAME}?start=${token}`, '_blank');
    let attempts = 0;
    loginPoll = setInterval(async () => {
      attempts++;
      if (attempts > 60) { clearInterval(loginPoll); alert('Время ожидания истекло.'); return; }
      try {
        const r = await fetch(`${WORKER_URL}/check-token?token=${token}`, { cache: 'no-store' });
        const d = await r.json();
        if (d.status === 'confirmed') {
          clearInterval(loginPoll);
          localStorage.setItem('prgram_logged_in', 'true');
          localStorage.setItem('prgram_auth_token', token);
          const nick = '@' + displayNick(d.username || 'user');
          setProfileNick(nick);
          updateProfileDisplay();
          document.getElementById('loginModal').classList.remove('show');
          try { await fetch(`${WORKER_URL}/register`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ username: normNick(d.username || ''), id: d.user_id || 0, first_name: d.first_name || '' }) }); } catch (e) {}
          const w = document.getElementById('welcomeOverlay');
          w.classList.add('show');
          setTimeout(() => { w.classList.remove('show'); window.scrollTo({ top: 0, behavior: 'smooth' }); }, 2200);
          if (normNick(d.username || '') === 'programvlast') {
            document.getElementById('adminSection').style.display = 'block';
            document.getElementById('adminLink').style.display = 'block';
            updateAdminStats();
          }
          await touchUser();
          await loadStaffRoles();
          await renderStaff();
          renderReviews(); renderQuestions(); renderLeaderboard();
        }
      } catch (e) {}
    }, 2000);
  } catch (e) { alert('Ошибка соединения с сервером'); }
});
document.getElementById('loginCancel')?.addEventListener('click', () => { playClick(); if (loginPoll) clearInterval(loginPoll); document.getElementById('loginModal').classList.remove('show'); });

function requireLoginForGame() {
  if (isLoggedIn()) return true;
  document.getElementById('gameLoginModal').classList.add('show');
  return false;
}
document.getElementById('gameLoginCancel')?.addEventListener('click', () => { playClick(); document.getElementById('gameLoginModal').classList.remove('show'); });
document.getElementById('gameLoginGo')?.addEventListener('click', () => { playClick(); document.getElementById('gameLoginModal').classList.remove('show'); document.getElementById('loginModal').classList.add('show'); });

async function require2FA(action) {
  try {
    const req = await fetch(`${WORKER_URL}/2fa/request`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ action }) });
    const data = await req.json();
    if (!data.ok) { alert(data.error || 'Ошибка запроса 2FA'); return false; }
  } catch (e) { alert('Ошибка 2FA'); return false; }
  const code = prompt(`Введи 6-значный код из Telegram для действия: ${action}`);
  if (!code) return false;
  try {
    const v = await fetch(`${WORKER_URL}/2fa/verify`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ code, action }) });
    const vd = await v.json();
    if (!vd.ok) { alert('Неверный или просроченный код'); return false; }
    return true;
  } catch (e) { alert('Ошибка проверки 2FA'); return false; }
}

async function openCaptcha() {
  try {
    const res = await fetch(`${WORKER_URL}/captcha?t=${Date.now()}`);
    const data = await res.json();
    captchaId = data.id;
    captchaLevel = data.level;
    document.getElementById('captchaQuestion').textContent = data.question || '';
    document.getElementById('captchaAnswer').style.display = (captchaLevel === 1) ? 'block' : 'none';
    document.getElementById('captchaPuzzleWrap').style.display = (captchaLevel >= 2) ? 'block' : 'none';
    const canvas = document.getElementById('captchaCanvas');
    if (captchaLevel >= 2) {
      canvas.style.display = 'block';
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(108,140,255,0.15)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#6c8cff';
      ctx.fillRect(40, 30, 40, 40);
      ctx.fillStyle = '#f472b6';
      const x = 200 + Math.random() * 40;
      captchaPuzzleTarget = x;
      ctx.fillRect(x, 30, 40, 40);
    } else canvas.style.display = 'none';
    document.getElementById('captchaModal').classList.add('show');
  } catch (e) { alert('Ошибка капчи'); }
}
document.getElementById('captchaCancel')?.addEventListener('click', () => { playClick(); document.getElementById('captchaModal').classList.remove('show'); });
document.getElementById('captchaSlider')?.addEventListener('input', (e) => {
  const canvas = document.getElementById('captchaCanvas');
  if (!canvas || captchaLevel < 2) return;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(108,140,255,0.15)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#6c8cff';
  ctx.fillRect(40, 30, 40, 40);
  ctx.fillStyle = '#f472b6';
  ctx.fillRect(Number(e.target.value) * 2, 30, 40, 40);
});
document.getElementById('captchaSubmit')?.addEventListener('click', async () => {
  const answer = document.getElementById('captchaAnswer').value.trim();
  const sliderVal = Number(document.getElementById('captchaSlider').value) * 2;
  const payload = { id: captchaId, answer, slider: sliderVal, target: captchaPuzzleTarget };
  try {
    const res = await fetch(`${WORKER_URL}/captcha/verify`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.ok) { document.getElementById('captchaModal').classList.remove('show'); alert('Проверка пройдена'); }
    else alert('Неверно');
  } catch (e) { alert('Ошибка проверки'); }
});
document.getElementById('testCaptchaBtn')?.addEventListener('click', () => { playClick(); openCaptcha(); });

async function updateAdminStats() {
  let statsOk = false;
  try {
    const res = await fetch(`${WORKER_URL}/stats?t=${Date.now()}`, { cache: 'no-store', headers: getAuthHeaders() });
    if (res.ok) {
      const data = await res.json();
      document.getElementById('statUsers').textContent = data.users ?? 0;
      document.getElementById('statRegistered').textContent = data.registered ?? 0;
      document.getElementById('statOnline').textContent = data.online ?? 0;
      statsOk = true;
    }
  } catch (e) {}
  const chartData = await updateStatsChart();
  if (!statsOk && chartData) {
    const { users = [], reviews = [], questions = [] } = chartData;
    const totalUsers = users.reduce((a,b)=>a+b,0);
    document.getElementById('statUsers').textContent = totalUsers;
    document.getElementById('statRegistered').textContent = totalUsers;
    document.getElementById('statOnline').textContent = users[users.length-1] ?? 0;
    const elR = document.getElementById('statReviews'); if (elR) elR.textContent = reviews.reduce((a,b)=>a+b,0);
    const elQ = document.getElementById('statQuestions'); if (elQ) elQ.textContent = questions.reduce((a,b)=>a+b,0);
  }
}

let statsChart = null;
function ensureSevenDays(data) {
  const labels = (data && Array.isArray(data.labels) && data.labels.length) ? data.labels : ['Д-6','Д-5','Д-4','Д-3','Д-2','Д-1','Сегодня'];
  const users = (data && Array.isArray(data.users) && data.users.length) ? data.users : [0,0,0,0,0,0,0];
  const reviews = (data && Array.isArray(data.reviews) && data.reviews.length) ? data.reviews : [0,0,0,0,0,0,0];
  const questions = (data && Array.isArray(data.questions) && data.questions.length) ? data.questions : [0,0,0,0,0,0,0];
  return { labels, users, reviews, questions };
}

async function updateStatsChart() {
  const canvas = document.getElementById('statsChart'); if (!canvas) return null;
  let data = null;
  try {
    const res = await fetch(`${WORKER_URL}/stats/chart?t=${Date.now()}`, { cache: 'no-store', headers: getAuthHeaders() });
    if (res.ok) data = await res.json();
  } catch (e) {}
  const norm = ensureSevenDays(data);
  if (typeof Chart !== 'undefined') {
    if (statsChart) { statsChart.destroy(); statsChart = null; }
    statsChart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: norm.labels,
        datasets: [
          { label: 'Пользователи', data: norm.users, borderColor: '#6c8cff', backgroundColor: 'rgba(108,140,255,0.15)', borderWidth: 3, tension: 0.4, fill: false, pointBackgroundColor: '#6c8cff', pointBorderColor: '#fff', pointRadius: 5, pointHoverRadius: 7 },
          { label: 'Отзывы', data: norm.reviews, borderColor: '#a78bfa', backgroundColor: 'rgba(167,139,250,0.15)', borderWidth: 3, tension: 0.4, fill: false, pointBackgroundColor: '#a78bfa', pointBorderColor: '#fff', pointRadius: 5, pointHoverRadius: 7 },
          { label: 'Вопросы', data: norm.questions, borderColor: '#f472b6', backgroundColor: 'rgba(244,114,182,0.15)', borderWidth: 3, tension: 0.4, fill: false, pointBackgroundColor: '#f472b6', pointBorderColor: '#fff', pointRadius: 5, pointHoverRadius: 7 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { color: '#e0e6f0', boxWidth: 16, boxHeight: 3, padding: 14, font: { size: 13, weight: '600' }, usePointStyle: true, pointStyle: 'line' } },
          tooltip: { backgroundColor: 'rgba(20,26,46,0.95)', borderColor: '#6c8cff', borderWidth: 1, titleColor: '#e0e6f0', bodyColor: '#b0b8d0', padding: 12, cornerRadius: 10 }
        },
        scales: {
          x: { ticks: { color: '#8a94b0', font: { size: 11 } }, grid: { color: 'rgba(108,140,255,0.08)' } },
          y: { beginAtZero: true, ticks: { color: '#8a94b0', stepSize: 1, font: { size: 11 } }, grid: { color: 'rgba(108,140,255,0.08)' } }
        }
      }
    });
  }
  return norm;
}

async function loadMonitor() {
  try {
    const res = await fetch(`${WORKER_URL}/monitor/stats?t=${Date.now()}`, { headers: getAuthHeaders() });
    const data = await res.json();
    const list = document.getElementById('monitorList');
    if (!list) return;
    list.innerHTML = (data.requests || []).slice(0, 50).map(r =>
      `<div style="display:flex; gap:8px; align-items:center; border-bottom:1px solid var(--border); padding:4px 0;">
         <span>${new Date(r.ts).toLocaleTimeString()} — ${escapeHtml(r.method)} ${escapeHtml(r.path)} (${r.status}) · ${escapeHtml(r.ip)}</span>
         <button class="btn small danger" data-block-ip="${escapeHtml(r.ip)}">🚫</button>
       </div>`
    ).join('') || '<div>Пока пусто</div>';
    list.querySelectorAll('[data-block-ip]').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('Заблокировать IP ' + btn.dataset.blockIp + '?')) return;
      try {
        await fetch(`${WORKER_URL}/monitor/block`, { method:'POST', headers:getAuthHeaders(), body: JSON.stringify({ ip: btn.dataset.blockIp, reason: 'manual' }) });
        loadMonitor();
      } catch (e) {}
    }));
  } catch (e) {}
}
document.getElementById('monitorToggle')?.addEventListener('change', async (e) => {
  playClick();
  try {
    await fetch(`${WORKER_URL}/monitor/toggle`, {
      method: 'POST', headers: getAuthHeaders(),
      body: JSON.stringify({ enabled: e.target.checked })
    });
  } catch (e) {}
});
document.getElementById('loadMonitorBtn')?.addEventListener('click', () => { playClick(); loadMonitor(); });

document.getElementById('saveCaptchaLevel')?.addEventListener('click', async () => {
  playClick();
  const val = document.getElementById('captchaLevelSelect')?.value || '1';
  try {
    await fetch(`${WORKER_URL}/settings`, { method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify({ captcha_level: val }) });
    alert('Уровень капчи: ' + val);
  } catch (e) { alert('Ошибка'); }
});

async function touchUser() {
  const nick = getProfileNick(); if (!nick) return;
  try { await fetch(`${WORKER_URL}/register`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ username: normNick(nick) }) }); } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) touchUser(); });

document.querySelectorAll('.rank-header').forEach(header => {
  header.addEventListener('click', () => { playClick(); header.parentElement.classList.toggle('open'); });
});

document.getElementById('search')?.addEventListener('input', (e) => {
  const query = e.target.value.toLowerCase().trim();
  document.querySelectorAll('.rank-card').forEach(card => {
    const text = card.textContent.toLowerCase() + ' ' + (card.dataset.search || '');
    const match = !query || text.includes(query);
    card.style.display = match ? 'block' : 'none';
    if (match && query) card.classList.add('open');
    if (!query) card.classList.remove('open');
  });
  document.querySelectorAll('.rank-body li').forEach(li => {
    if (!query) { li.style.background = ''; return; }
    const hit = li.textContent.toLowerCase().includes(query);
    li.style.background = hit ? 'rgba(108,140,255,0.15)' : '';
  });
});

let reviewRating = 0;
document.querySelectorAll('#reviewStars .star').forEach(star => {
  star.addEventListener('click', () => {
    playClick();
    reviewRating = parseInt(star.dataset.value);
    document.querySelectorAll('#reviewStars .star').forEach(s => { s.classList.toggle('active', parseInt(s.dataset.value) <= reviewRating); });
  });
});
let questionImportance = 0;
document.querySelectorAll('#questionBugs .bug').forEach(bug => {
  bug.addEventListener('click', () => {
    playClick();
    questionImportance = parseInt(bug.dataset.value);
    document.querySelectorAll('#questionBugs .bug').forEach(b => { b.classList.toggle('active', parseInt(b.dataset.value) <= questionImportance); });
  });
});

function launchConfetti() {
  const canvas = document.getElementById('confettiCanvas'); const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
  const pieces = []; const colors = ['#6c8cff','#a78bfa','#f472b6','#fbbf24','#34d399','#fb7185'];
  for (let i = 0; i < 150; i++) pieces.push({ x: Math.random() * canvas.width, y: -20 - Math.random() * canvas.height, w: 6 + Math.random() * 8, h: 8 + Math.random() * 10, color: colors[Math.floor(Math.random() * colors.length)], vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 4, rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 0.2 });
  let frame = 0;
  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.rot += p.vrot; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color; ctx.fillRect(-p.w/2, -p.h/2, p.w, p.h); ctx.restore(); });
    frame++;
    if (frame < 180) requestAnimationFrame(animate);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  animate();
}

function attachSwipe(inner, card, onSwipe) {
  let startX = 0, startY = 0, swiping = false;
  card.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; startY = e.touches[0].clientY; swiping = false; }, { passive: true });
  card.addEventListener('touchmove', (e) => {
    const dx = e.touches[0].clientX - startX; const dy = e.touches[0].clientY - startY;
    if (Math.abs(dx) > Math.abs(dy) && dx < -30) {
      swiping = true; card.classList.add('swiping');
      inner.style.transform = `translateX(${Math.max(dx, -90)}px)`;
    }
  }, { passive: true });
  card.addEventListener('touchend', () => {
    if (swiping) { card.classList.remove('swiping'); inner.style.transform = ''; playClick(); onSwipe(); }
    swiping = false;
  });
}

let localReviews = getStore('prgram_local_reviews');
let localQuestions = getStore('prgram_local_questions');
function cleanOldTemp() {
  const now = Date.now();
  const filterOld = (arr) => arr.filter(x => { if (x.id.startsWith('temp_')) return x.date && (now - x.date < 30000); return true; });
  localReviews = filterOld(localReviews); localQuestions = filterOld(localQuestions); saveLocalCache();
}
function saveLocalCache() { setStore('prgram_local_reviews', localReviews); setStore('prgram_local_questions', localQuestions); }
function mergeArrays(local, remote) {
  const result = [...remote];
  const remoteClientIds = new Set(remote.map(x => x.client_id).filter(Boolean));
  const remoteIds = new Set(remote.map(x => x.id));
  for (const item of local) if (item.id.startsWith('temp_')) { if (!remoteClientIds.has(item.id) && !remoteIds.has(item.id)) result.push(item); }
  result.sort((a, b) => b.date - a.date);
  return result;
}

async function fetchReviews() { try { cleanOldTemp(); const res = await fetch(`${WORKER_URL}/reviews?t=${Date.now()}`, { cache: 'no-store' }); const data = await res.json(); const remote = data.reviews || []; localReviews = mergeArrays(localReviews, remote); saveLocalCache(); return localReviews; } catch (e) { return localReviews; } }
async function fetchQuestions() { try { cleanOldTemp(); const res = await fetch(`${WORKER_URL}/questions?t=${Date.now()}`, { cache: 'no-store' }); const data = await res.json(); const remote = data.questions || []; localQuestions = mergeArrays(localQuestions, remote); saveLocalCache(); return localQuestions; } catch (e) { return localQuestions; } }
async function saveReview(review) { try { await fetch(`${WORKER_URL}/reviews`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(review) }); } catch (e) {} }
async function saveQuestionRemote(question) { try { await fetch(`${WORKER_URL}/questions`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(question) }); } catch (e) {} }
async function updateReview(id, data) { try { await fetch(`${WORKER_URL}/reviews/${id}`, { method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify(data) }); } catch (e) {} }
async function deleteReview(id) { try { await fetch(`${WORKER_URL}/reviews/${id}`, { method: 'DELETE', headers: getAuthHeaders() }); localReviews = localReviews.filter(x => x.id !== id && x.client_id !== id); saveLocalCache(); } catch (e) {} }
async function updateQuestion(id, data) { try { await fetch(`${WORKER_URL}/questions/${id}`, { method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify(data) }); } catch (e) {} }
async function deleteQuestion(id) { try { await fetch(`${WORKER_URL}/questions/${id}`, { method: 'DELETE', headers: getAuthHeaders() }); localQuestions = localQuestions.filter(x => x.id !== id && x.client_id !== id); saveLocalCache(); } catch (e) {} }

async function renderReviews() {
  const list = document.getElementById('reviewList'); const reviews = await fetchReviews(); if (!list) return;
  if (!reviews.length) { list.innerHTML = '<div class="no-reviews">Пока нет отзывов. Будьте первым! 🌟</div>'; return; }
  list.innerHTML = reviews.map(r => {
    const comments = r.comments || [];
    return `<div class="review-item" data-id="${r.id}"><div class="swipe-hint">← Свайп<br>коммент</div><div class="review-inner"><div class="review-head"><span class="review-nick">${nickWithStatus(r.nick, r.status_emoji, r.online, r.custom_status)}</span><span class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(6 - r.rating)}</span></div><div class="review-text">${escapeHtml(r.text)}</div><button class="btn small comments-btn" data-toggle-comments="${r.id}">💬 Комментарии отзыва (${comments.length})</button><div class="comments-block" data-comments="${r.id}">${comments.length ? comments.map(c => `<div class="comment-item" data-cid="${c.id}"><div class="swipe-hint">← Свайп<br>ответить</div><div class="comment-inner"><div class="comment-head"><span class="comment-nick">${nickWithStatus(c.nick, c.status_emoji, c.online, c.custom_status)}</span>${c.replyTo ? `<span class="comment-to">→ ${escapeHtml(c.replyTo)}</span>` : ''}</div><div class="comment-text">${escapeHtml(c.text)}</div><div class="comment-form" data-reply-form="${c.id}" style="display:none;"><input placeholder="Ответить на комментарий..." data-c-reply-input="${c.id}"><input class="cf-to" placeholder="@тег" data-c-reply-to="${c.id}" value="${escapeHtml(c.nick || '')}"><button class="btn small" data-c-reply-btn="${c.id}">Ответить</button></div></div></div>`).join('') : '<div class="no-reviews" style="font-size:0.85rem;">Комментариев пока нет.</div>'}<div class="comment-form"><input placeholder="Написать комментарий..." data-r-comment-input="${r.id}"><button class="btn small" data-r-comment-btn="${r.id}">Отправить</button></div></div></div></div>`;
  }).join('');
  list.querySelectorAll('.review-item').forEach(card => {
    const inner = card.querySelector('.review-inner'); const id = card.dataset.id;
    attachSwipe(inner, card, () => { const block = card.querySelector(`[data-comments="${id}"]`); if (block) { block.classList.add('show'); block.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } });
    card.querySelectorAll('.comment-item').forEach(cc => { const cInner = cc.querySelector('.comment-inner'); const cid = cc.dataset.cid; attachSwipe(cInner, cc, () => { const form = cc.querySelector(`[data-reply-form="${cid}"]`); if (form) { form.style.display = 'flex'; form.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } }); });
  });
  list.querySelectorAll('[data-toggle-comments]').forEach(btn => btn.addEventListener('click', () => { playClick(); const id = btn.dataset.toggleComments; const block = list.querySelector(`[data-comments="${id}"]`); if (block) block.classList.toggle('show'); }));
  list.querySelectorAll('[data-r-comment-btn]').forEach(btn => btn.addEventListener('click', async () => {
    playClick(); const id = btn.dataset.rCommentBtn; const card = btn.closest('.review-item'); const text = card.querySelector(`[data-r-comment-input="${id}"]`).value.trim();
    if (!text) { alert('Напишите комментарий!'); return; } const nick = displayNick(getProfileNick() || 'Гость');
    const reviews = await fetchReviews(); const rev = reviews.find(x => x.id === id); if (!rev) return;
    rev.comments = rev.comments || []; rev.comments.push({ id: 'c_' + Date.now(), nick, text, date: Date.now() });
    await updateReview(id, { comments: rev.comments }); await renderReviews(); await renderMyReviews(); const nb = document.querySelector(`[data-comments="${id}"]`); if (nb) nb.classList.add('show');
  }));
  list.querySelectorAll('[data-c-reply-btn]').forEach(btn => btn.addEventListener('click', async () => {
    playClick(); const cid = btn.dataset.cReplyBtn; const cc = btn.closest('.comment-item'); const reviewCard = btn.closest('.review-item'); const rid = reviewCard.dataset.id;
    const text = cc.querySelector(`[data-c-reply-input="${cid}"]`).value.trim(); const replyTo = cc.querySelector(`[data-c-reply-to="${cid}"]`).value.trim();
    if (!text) { alert('Напишите ответ!'); return; } const nick = displayNick(getProfileNick() || 'Гость');
    const reviews = await fetchReviews(); const rev = reviews.find(x => x.id === rid); if (!rev) return;
    rev.comments = rev.comments || []; rev.comments.push({ id: 'c_' + Date.now(), nick, text, replyTo, date: Date.now() });
    await updateReview(rid, { comments: rev.comments }); await renderReviews(); await renderMyReviews(); const nb = document.querySelector(`[data-comments="${rid}"]`); if (nb) nb.classList.add('show');
  }));
}

async function renderQuestions() {
  const list = document.getElementById('questionList'); const questions = await fetchQuestions(); if (!list) return;
  if (!questions.length) { list.innerHTML = '<div class="no-reviews">Пока нет вопросов. Задайте первый! ❓</div>'; return; }
  list.innerHTML = questions.map(q => {
    const comments = q.comments || [];
    return `<div class="question-item ${q.urgent ? 'urgent' : ''}" data-id="${q.id}"><div class="swipe-hint">← Свайп<br>коммент</div><div class="question-inner"><div class="review-head"><span class="review-nick">${nickWithStatus(q.nick, q.status_emoji, q.online, q.custom_status)}</span><span class="review-bugs">${'🐛'.repeat(q.importance)}</span></div><div class="review-text">${escapeHtml(q.text)}</div>${q.urgent ? `<div class="urgent-badge">🔴 Очень срочный вопрос или предложение. Необходимо его закрыть</div>` : ''}<button class="btn small comments-btn" data-toggle-qcomments="${q.id}">💬 Комментарии вопроса (${comments.length})</button><div class="comments-block" data-qcomments="${q.id}">${comments.length ? comments.map(c => `<div class="comment-item" data-cid="${c.id}"><div class="swipe-hint">← Свайп<br>ответить</div><div class="comment-inner"><div class="comment-head"><span class="comment-nick">${nickWithStatus(c.nick, c.status_emoji, c.online, c.custom_status)}</span>${c.replyTo ? `<span class="comment-to">→ ${escapeHtml(c.replyTo)}</span>` : ''}</div><div class="comment-text">${escapeHtml(c.text)}</div><div class="comment-form" data-q-reply-form="${c.id}" style="display:none;"><input placeholder="Ответить на комментарий..." data-cq-reply-input="${c.id}"><input class="cf-to" placeholder="@тег" data-cq-reply-to="${c.id}" value="${escapeHtml(c.nick || '')}"><button class="btn small" data-cq-reply-btn="${c.id}">Ответить</button></div></div></div>`).join('') : '<div class="no-reviews" style="font-size:0.85rem;">Комментариев пока нет.</div>'}<div class="comment-form"><input placeholder="Написать комментарий..." data-q-comment-input="${q.id}"><button class="btn small" data-q-comment-btn="${q.id}">Отправить</button></div></div></div></div>`;
  }).join('');
  list.querySelectorAll('.question-item').forEach(card => {
    const inner = card.querySelector('.question-inner'); const id = card.dataset.id;
    attachSwipe(inner, card, () => { const block = card.querySelector(`[data-qcomments="${id}"]`); if (block) { block.classList.add('show'); block.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } });
    card.querySelectorAll('.comment-item').forEach(cc => { const cInner = cc.querySelector('.comment-inner'); const cid = cc.dataset.cid; attachSwipe(cInner, cc, () => { const form = cc.querySelector(`[data-q-reply-form="${cid}"]`); if (form) { form.style.display = 'flex'; form.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } }); });
  });
  list.querySelectorAll('[data-toggle-qcomments]').forEach(btn => btn.addEventListener('click', () => { playClick(); const id = btn.dataset.toggleQcomments; const block = list.querySelector(`[data-qcomments="${id}"]`); if (block) block.classList.toggle('show'); }));
  list.querySelectorAll('[data-q-comment-btn]').forEach(btn => btn.addEventListener('click', async () => {
    playClick(); const id = btn.dataset.qCommentBtn; const card = btn.closest('.question-item'); const text = card.querySelector(`[data-q-comment-input="${id}"]`).value.trim();
    if (!text) { alert('Напишите комментарий!'); return; } const nick = displayNick(getProfileNick() || 'Гость');
    const questions = await fetchQuestions(); const q = questions.find(x => x.id === id); if (!q) return;
    q.comments = q.comments || []; q.comments.push({ id: 'c_' + Date.now(), nick, text, date: Date.now() });
    await updateQuestion(id, { comments: q.comments }); await renderQuestions(); await renderMyQuestions(); const nb = document.querySelector(`[data-qcomments="${id}"]`); if (nb) nb.classList.add('show');
  }));
  list.querySelectorAll('[data-cq-reply-btn]').forEach(btn => btn.addEventListener('click', async () => {
    playClick(); const cid = btn.dataset.cqReplyBtn; const cc = btn.closest('.comment-item'); const questionCard = btn.closest('.question-item'); const qid = questionCard.dataset.id;
    const text = cc.querySelector(`[data-cq-reply-input="${cid}"]`).value.trim(); const replyTo = cc.querySelector(`[data-cq-reply-to="${cid}"]`).value.trim();
    if (!text) { alert('Напишите ответ!'); return; } const nick = displayNick(getProfileNick() || 'Гость');
    const questions = await fetchQuestions(); const q = questions.find(x => x.id === qid); if (!q) return;
    q.comments = q.comments || []; q.comments.push({ id: 'c_' + Date.now(), nick, text, replyTo, date: Date.now() });
    await updateQuestion(qid, { comments: q.comments }); await renderQuestions(); await renderMyQuestions(); const nb = document.querySelector(`[data-qcomments="${qid}"]`); if (nb) nb.classList.add('show');
  }));
}

async function renderMyReviews() {
  const box = document.getElementById('myReviewsList'); if (!box) return;
  const all = await fetchReviews(); const reviews = all.filter(r => r.owner === userId);
  if (!reviews.length) { box.innerHTML = '<div class="no-reviews">Вы ещё не оставляли отзывов.</div>'; return; }
  box.innerHTML = reviews.map(r => `<div class="mine-item" data-mid="${r.id}"><div class="review-head"><span class="review-nick">${nickWithStatus(r.nick, r.status_emoji, r.online, r.custom_status)}</span><span class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(6 - r.rating)}</span></div><div class="review-text">${escapeHtml(r.text)}</div><div class="mine-edit-row"><div class="stars" data-edit-stars="${r.id}">${[1,2,3,4,5,6].map(v => `<span class="star ${v <= r.rating ? 'active' : ''}" data-value="${v}">★</span>`).join('')}</div></div><div class="mine-edit-row"><textarea class="form-textarea" data-edit-text="${r.id}" style="min-height:60px;">${escapeHtml(r.text)}</textarea></div><div class="mine-edit-row"><button class="btn small" data-save-review="${r.id}">Сохранить</button><button class="btn small danger" data-del-review="${r.id}">Удалить</button></div></div>`).join('');
  box.querySelectorAll('[data-edit-stars]').forEach(starBox => starBox.querySelectorAll('.star').forEach(star => star.addEventListener('click', async () => { playClick(); const val = parseInt(star.dataset.value); const id = starBox.dataset.editStars; await updateReview(id, { rating: val }); await renderMyReviews(); await renderReviews(); })));
  box.querySelectorAll('[data-save-review]').forEach(btn => btn.addEventListener('click', async () => { playClick(); const id = btn.dataset.saveReview; const text = box.querySelector(`[data-edit-text="${id}"]`).value.trim(); if (!text) { alert('Текст не может быть пустым!'); return; } await updateReview(id, { text }); await renderMyReviews(); await renderReviews(); }));
  box.querySelectorAll('[data-del-review]').forEach(btn => btn.addEventListener('click', async () => { playClick(); if (!confirm('Удалить этот отзыв?')) return; const id = btn.dataset.delReview; await deleteReview(id); await renderMyReviews(); await renderReviews(); }));
}

async function renderMyQuestions() {
  const box = document.getElementById('myQuestionsList'); if (!box) return;
  const all = await fetchQuestions(); const questions = all.filter(q => q.owner === userId);
  if (!questions.length) { box.innerHTML = '<div class="no-reviews">Вы ещё не задавали вопросов.</div>'; return; }
  box.innerHTML = questions.map(q => `<div class="mine-item ${q.urgent ? 'urgent' : ''}" data-mid="${q.id}"><div class="review-head"><span class="review-nick">${nickWithStatus(q.nick, q.status_emoji, q.online, q.custom_status)}</span><span class="review-bugs">${'🐛'.repeat(q.importance)}</span></div><div class="review-text">${escapeHtml(q.text)}</div>${q.urgent ? `<div class="urgent-badge">🔴 Очень срочный вопрос или предложение. Необходимо его закрыть</div>` : ''}<div class="mine-edit-row"><div class="bugs" data-edit-bugs="${q.id}">${[1,2,3,4,5].map(v => `<span class="bug ${v <= q.importance ? 'active' : ''}" data-value="${v}">🐛</span>`).join('')}</div></div><div class="mine-edit-row"><textarea class="form-textarea" data-edit-qtext="${q.id}" style="min-height:60px;">${escapeHtml(q.text)}</textarea></div><div class="mine-edit-row"><button class="btn small" data-save-question="${q.id}">Сохранить</button><button class="btn small danger" data-del-question="${q.id}">Удалить</button></div></div>`).join('');
  box.querySelectorAll('[data-edit-bugs]').forEach(bugBox => bugBox.querySelectorAll('.bug').forEach(bug => bug.addEventListener('click', async () => { playClick(); const val = parseInt(bug.dataset.value); const id = bugBox.dataset.editBugs; const questions = await fetchQuestions(); const q = questions.find(x => x.id === id); if (!q) return; const data = { importance: val }; if (val < 5) data.urgent = false; await updateQuestion(id, data); await renderMyQuestions(); await renderQuestions(); })));
  box.querySelectorAll('[data-save-question]').forEach(btn => btn.addEventListener('click', async () => { playClick(); const id = btn.dataset.saveQuestion; const text = box.querySelector(`[data-edit-qtext="${id}"]`).value.trim(); if (!text) { alert('Текст не может быть пустым!'); return; } await updateQuestion(id, { text }); await renderMyQuestions(); await renderQuestions(); }));
  box.querySelectorAll('[data-del-question]').forEach(btn => btn.addEventListener('click', async () => { playClick(); if (!confirm('Удалить этот вопрос?')) return; const id = btn.dataset.delQuestion; await deleteQuestion(id); await renderMyQuestions(); await renderQuestions(); }));
}

document.getElementById('reviewSubmit')?.addEventListener('click', async () => {
  playClick(); const text = document.getElementById('reviewText').value.trim();
  if (!text) { alert('Напишите отзыв, пожалуйста!'); return; }
  if (!reviewRating) { alert('Поставьте оценку от 1 до 6 звёзд!'); return; }
  const nick = displayNick(getProfileNick() || 'Гость'); const tempId = 'temp_' + Date.now();
  const optimisticReview = { id: tempId, client_id: tempId, owner: userId, nick, rating: reviewRating, text, comments: [], date: Date.now() };
  localReviews.unshift(optimisticReview); saveLocalCache(); await renderReviews(); await renderMyReviews();
  const ratingGiven = reviewRating; document.getElementById('reviewText').value = ''; reviewRating = 0; document.querySelectorAll('#reviewStars .star').forEach(s => s.classList.remove('active'));
  await saveReview({ client_id: tempId, owner: userId, nick, rating: ratingGiven, text, comments: [] });
  if (ratingGiven >= 5) { launchConfetti(); const banner = document.createElement('div'); banner.className = 'thanks-banner'; banner.innerHTML = `<div class="thanks-main">🎉 Спасибо! Я очень рад, что вам всё понравилось! 🎉</div><div class="thanks-ps">p.s. послание от разработчика</div>`; document.querySelector('.section.reviews').appendChild(banner); setTimeout(() => banner.remove(), 6000); }
});

let pendingQuestion = null; const modal = document.getElementById('confirmModal');
document.getElementById('questionSubmit')?.addEventListener('click', () => {
  playClick(); const text = document.getElementById('questionText').value.trim();
  if (!text) { alert('Напишите вопрос или предложение!'); return; }
  if (!questionImportance) { alert('Выберите важность вопроса (жучки)!'); return; }
  const nick = displayNick(getProfileNick() || 'Гость');
  if (questionImportance === 5) { pendingQuestion = { nick, text, importance: questionImportance }; modal.classList.add('show'); }
  else saveQuestion({ nick, text, importance: questionImportance, urgent: false });
});
document.getElementById('confirmYes')?.addEventListener('click', () => { playClick(); modal.classList.remove('show'); if (pendingQuestion) { saveQuestion({ ...pendingQuestion, urgent: true }); pendingQuestion = null; } });
document.getElementById('confirmNo')?.addEventListener('click', () => { playClick(); modal.classList.remove('show'); if (pendingQuestion) { saveQuestion({ ...pendingQuestion, urgent: false }); pendingQuestion = null; } });
async function saveQuestion(q) {
  const tempId = 'temp_' + Date.now(); const optimisticQuestion = { id: tempId, client_id: tempId, owner: userId, ...q, comments: [], date: Date.now() };
  localQuestions.unshift(optimisticQuestion); saveLocalCache(); await renderQuestions(); await renderMyQuestions();
  document.getElementById('questionText').value = ''; questionImportance = 0; document.querySelectorAll('#questionBugs .bug').forEach(b => b.classList.remove('active'));
  await saveQuestionRemote({ client_id: tempId, owner: userId, ...q, comments: [] });
}

document.getElementById('refreshBtn')?.addEventListener('click', async () => { playClick(); const btn = document.getElementById('refreshBtn'); btn.textContent = '⏳ Обновление...'; btn.disabled = true; await touchUser(); await renderStaff(); await renderReviews(); await renderQuestions(); await renderMyReviews(); await renderMyQuestions(); await renderLeaderboard(); btn.textContent = '🔄 Обновить'; btn.disabled = false; });
document.getElementById('refreshQuestionsBtn')?.addEventListener('click', async () => { playClick(); const btn = document.getElementById('refreshQuestionsBtn'); btn.textContent = '⏳ Обновление...'; btn.disabled = true; await touchUser(); await renderStaff(); await renderReviews(); await renderQuestions(); await renderMyReviews(); await renderMyQuestions(); await renderLeaderboard(); btn.textContent = '🔄 Обновить'; btn.disabled = false; });

document.getElementById('applyGlobalTheme')?.addEventListener('click', async () => { playClick(); const theme = document.getElementById('globalThemeSelect').value; try { await fetch(`${WORKER_URL}/settings`, { method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify({ global_theme: theme }) }); globalTheme = theme; localStorage.removeItem('prgram_theme'); document.documentElement.setAttribute('data-theme', theme); startEmojiRain(theme); alert('Глобальная тема: ' + theme); } catch (e) { alert('Ошибка'); } });
document.getElementById('saveCustomEmojis')?.addEventListener('click', async () => { playClick(); const input = document.getElementById('customEmojisInput').value.trim(); const arr = input.split(',').map(s => s.trim()).filter(Boolean); try { await fetch(`${WORKER_URL}/settings`, { method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify({ custom_emojis: JSON.stringify(arr) }) }); customEmojis = arr; RAIN_SETS.custom = arr; startEmojiRain(document.documentElement.getAttribute('data-theme') || globalTheme); alert('Сохранено: ' + arr.length); } catch (e) { alert('Ошибка'); } });

let pendingImages = [];
document.getElementById('uploadEmojiBtn')?.addEventListener('click', () => { playClick(); document.getElementById('emojiFileInput').click(); });
document.getElementById('addMoreEmojiBtn')?.addEventListener('click', () => { playClick(); document.getElementById('emojiFileInput').click(); });
document.getElementById('emojiFileInput')?.addEventListener('change', (e) => {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => { pendingImages.push(ev.target.result); renderUploadedPreview(); document.getElementById('addMoreEmojiBtn').style.display = 'inline-block'; e.target.value = ''; };
  reader.readAsDataURL(file);
});
function renderUploadedPreview() {
  const preview = document.getElementById('uploadedEmojisPreview'); if (!preview) return;
  preview.innerHTML = pendingImages.map((src, i) => `<div style="position:relative; display:inline-block;"><img src="${src}" style="width:60px; height:60px; object-fit:contain; border-radius:8px; border:1px solid var(--border-strong);"><button data-remove-img="${i}" style="position:absolute; top:-6px; right:-6px; width:20px; height:20px; border-radius:50%; background:#fb7185; color:#fff; border:none; cursor:pointer; font-size:0.8rem; line-height:1;">×</button></div>`).join('');
  preview.querySelectorAll('[data-remove-img]').forEach(btn => btn.addEventListener('click', () => { pendingImages.splice(parseInt(btn.dataset.removeImg), 1); renderUploadedPreview(); }));
}
document.getElementById('saveImageEmojis')?.addEventListener('click', async () => {
  playClick(); if (!pendingImages.length) { alert('Загрузите хотя бы одну картинку'); return; }
  try { await fetch(`${WORKER_URL}/settings`, { method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify({ uploaded_images: JSON.stringify(pendingImages) }) }); uploadedImages = [...pendingImages]; pendingImages = []; renderUploadedPreview(); startEmojiRain(document.documentElement.getAttribute('data-theme') || globalTheme); alert('Сохранено: ' + uploadedImages.length); } catch (e) { alert('Ошибка'); }
});

async function fetchCoins(username) { try { const res = await fetch(`${WORKER_URL}/coins?username=${encodeURIComponent(normNick(username))}`, { cache: 'no-store' }); const data = await res.json(); return data.coins ?? 0; } catch (e) { return 0; } }
async function addCoins(username, amount) { try { const res = await fetch(`${WORKER_URL}/coins`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ username: normNick(username), amount }) }); const data = await res.json(); return data.coins ?? 0; } catch (e) { return 0; } }
async function renderLeaderboard() {
  const list = document.getElementById('leaderboardList'); if (!list) return;
  try {
    const res = await fetch(`${WORKER_URL}/leaderboard?t=${Date.now()}`, { cache: 'no-store' });
    const data = await res.json(); const leaders = data.leaders || [];
    if (!leaders.length) { list.innerHTML = '<div class="no-reviews">Пока никто не заработал монетки. Будь первым!</div>'; return; }
    list.innerHTML = leaders.map(l => `<div class="leaderboard-item ${l.rank <= 3 ? 'top-' + l.rank : ''}"><span class="lb-rank">#${l.rank}</span><span class="lb-nick">@${escapeHtml(displayNick(l.username))}</span><span class="lb-coins">🪙 ${l.coins}</span></div>`).join('');
  } catch (e) {}
}

let guessSecret = Math.floor(Math.random() * 100) + 1; let guessAttempts = 0; let guessActive = true;
function resetGuessGame() { guessSecret = Math.floor(Math.random() * 100) + 1; guessAttempts = 0; guessActive = true; document.getElementById('guessResult').textContent = 'Новая игра! Загадано число 1-100.'; document.getElementById('guessInput').value = ''; }
document.getElementById('guessBtn')?.addEventListener('click', async () => {
  if (!requireLoginForGame()) return;
  playClick(); if (!guessActive) { alert('Игра окончена. Нажми «Заново»'); return; }
  const input = document.getElementById('guessInput'); const val = parseInt(input.value);
  if (isNaN(val) || val < 1 || val > 100) { alert('Введи число 1-100'); return; }
  guessAttempts++; const result = document.getElementById('guessResult');
  if (val === guessSecret) {
    guessActive = false; const reward = Math.max(1, 8 - guessAttempts); result.textContent = `🎉 Угадал с ${guessAttempts} попытки! +${reward} 🪙`;
    try { const res = await fetch(`${WORKER_URL}/games/guess`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ reward }) }); const data = await res.json(); if (data.ok) { const pc = document.getElementById('profileCoins'); if (pc) pc.textContent = data.coins; } } catch (e) {}
    renderLeaderboard();
  } else if (guessAttempts >= 7) { guessActive = false; result.textContent = `😢 Попытки кончились. Было число ${guessSecret}.`; }
  else result.textContent = val < guessSecret ? `⬆️ Больше (${guessAttempts}/7)` : `⬇️ Меньше (${guessAttempts}/7)`;
  input.value = '';
});
document.getElementById('guessReset')?.addEventListener('click', () => { playClick(); resetGuessGame(); });

let rpsActive = false, rpsTimer = null, rpsCountdown = 4, rpsInterval = null, rpsPlayerChoice = null;
function startRpsRound() {
  if (rpsActive) return;
  rpsActive = true; rpsPlayerChoice = null; rpsCountdown = 4;
  const resultEl = document.getElementById('rpsResult'); const timerEl = document.getElementById('rpsTimer');
  if (resultEl) resultEl.textContent = '';
  if (timerEl) { timerEl.textContent = `⏱️ Выбери: ${rpsCountdown} с`; timerEl.classList.remove('warning'); }
  rpsInterval = setInterval(() => {
    rpsCountdown--;
    if (timerEl) { timerEl.textContent = `⏱️ Осталось: ${rpsCountdown} с`; if (rpsCountdown <= 2) timerEl.classList.add('warning'); }
    if (rpsCountdown <= 0) {
      clearInterval(rpsInterval);
      if (!rpsPlayerChoice) { if (resultEl) resultEl.textContent = '💀 Время вышло! Автоматическое поражение.'; rpsActive = false; if (timerEl) { timerEl.textContent = ''; timerEl.classList.remove('warning'); } }
    }
  }, 1000);
  rpsTimer = setTimeout(() => {
    if (rpsActive && !rpsPlayerChoice) { clearInterval(rpsInterval); if (resultEl) resultEl.textContent = '💀 Время вышло! Автоматическое поражение.'; rpsActive = false; if (timerEl) { timerEl.textContent = ''; timerEl.classList.remove('warning'); } }
  }, 4000);
}
async function rpsChoose(player) {
  if (!rpsActive || rpsPlayerChoice) return;
  rpsPlayerChoice = player; clearInterval(rpsInterval); clearTimeout(rpsTimer);
  const choices = ['rock', 'paper', 'scissors']; const comp = choices[Math.floor(Math.random() * 3)];
  const emoji = { rock: '✊', paper: '✋', scissors: '✌️' };
  let res = '', win = false;
  if (player === comp) res = '🤝 Ничья!';
  else if ((player === 'rock' && comp === 'scissors') || (player === 'paper' && comp === 'rock') || (player === 'scissors' && comp === 'paper')) { res = '🎉 Победа! +3 🪙'; win = true; }
  else res = '😢 Проигрыш';
  const resultEl = document.getElementById('rpsResult'); if (resultEl) resultEl.textContent = `Ты: ${emoji[player]} | Комп: ${emoji[comp]} — ${res}`;
  const timerEl = document.getElementById('rpsTimer'); if (timerEl) { timerEl.textContent = ''; timerEl.classList.remove('warning'); }
  if (win) {
    try { const res2 = await fetch(`${WORKER_URL}/games/rps`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ win: true }) }); const data = await res2.json(); if (data.ok && data.coins != null) { const pc = document.getElementById('profileCoins'); if (pc) pc.textContent = data.coins; } } catch (e) {}
    renderLeaderboard();
  }
  rpsActive = false; rpsPlayerChoice = null;
}
document.getElementById('rpsStartBtn')?.addEventListener('click', () => { if (!requireLoginForGame()) return; playClick(); if (rpsActive) return; startRpsRound(); });
document.querySelectorAll('[data-rps]').forEach(btn => btn.addEventListener('click', () => { if (!requireLoginForGame()) return; if (!rpsActive) { alert('Сначала нажми «Играть»'); return; } playClick(); rpsChoose(btn.dataset.rps); }));

document.getElementById('diceBtn')?.addEventListener('click', async () => {
  if (!requireLoginForGame()) return;
  playClick(); const bet = parseInt(document.getElementById('diceBet').value);
  if (!bet || bet < 1) { alert('Введи ставку'); return; } const nick = normNick(getProfileNick()); if (!nick) { alert('Войди в аккаунт'); return; }
  try { const res = await fetch(`${WORKER_URL}/games/dice`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ username: nick, bet }) }); const data = await res.json(); if (data.error) { alert(data.error); return; } document.getElementById('diceResult').textContent = `🎲 ${data.d1} + ${data.d2} = ${data.sum} — ${data.win ? '🎉 Победа! +' + data.payout + ' 🪙' : '😢 Проигрыш'}`; const pc = document.getElementById('profileCoins'); if (pc) pc.textContent = data.coins; renderLeaderboard(); } catch (e) { alert('Ошибка'); }
});

document.getElementById('rouletteChoice')?.addEventListener('change', (e) => { const numInput = document.getElementById('rouletteNumber'); if (numInput) numInput.style.display = e.target.value === 'number' ? 'block' : 'none'; });
document.getElementById('rouletteBtn')?.addEventListener('click', async () => {
  if (!requireLoginForGame()) return;
  playClick(); const bet = parseInt(document.getElementById('rouletteBet').value); const choice = document.getElementById('rouletteChoice').value; const number = document.getElementById('rouletteNumber').value;
  if (!bet || bet < 1) { alert('Введи ставку'); return; } const nick = normNick(getProfileNick()); if (!nick) { alert('Войди в аккаунт'); return; }
  try { const res = await fetch(`${WORKER_URL}/games/roulette`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ username: nick, bet, choice, number }) }); const data = await res.json(); if (data.error) { alert(data.error); return; } const color = data.number === 0 ? '🟢' : data.isRed ? '🔴' : '⚫'; document.getElementById('rouletteResult').textContent = `🎡 Выпало ${data.number} ${color} — ${data.win ? '🎉 Победа! +' + data.payout + ' 🪙' : '😢 Проигрыш'}`; const pc = document.getElementById('profileCoins'); if (pc) pc.textContent = data.coins; renderLeaderboard(); } catch (e) { alert('Ошибка'); }
});

let bjState = null; const BJ_SUITS = ['♠','♥','♦','♣']; const BJ_VALUES = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
function bjNewDeck() { const deck = []; for (const s of BJ_SUITS) for (const v of BJ_VALUES) deck.push({ value: v, suit: s }); for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } return deck; }
function bjCardValue(card) { if (card.value === 'A') return 11; if (['J','Q','K'].includes(card.value)) return 10; return parseInt(card.value); }
function bjHandTotal(hand) { let total = 0, aces = 0; for (const c of hand) { total += bjCardValue(c); if (c.value === 'A') aces++; } while (total > 21 && aces > 0) { total -= 10; aces--; } return total; }
function bjRender() { if (!bjState) return; const table = document.getElementById('bjTable'); if (!table) return; const playerCards = bjState.player.map(c => { const red = ['♥','♦'].includes(c.suit); return `<div class="bj-card ${red ? 'red' : ''}">${c.value}<span style="font-size:0.75rem;">${c.suit}</span></div>`; }).join(''); const dealerCards = bjState.dealer.map((c, i) => { const red = ['♥','♦'].includes(c.suit); if (i === 1 && !bjState.dealerRevealed) return `<div class="bj-card back">🂠</div>`; return `<div class="bj-card ${red ? 'red' : ''}">${c.value}<span style="font-size:0.75rem;">${c.suit}</span></div>`; }).join(''); const playerTotal = bjHandTotal(bjState.player); const dealerTotal = bjState.dealerRevealed ? bjHandTotal(bjState.dealer) : '?'; table.innerHTML = `<div class="bj-hand"><span class="bj-label">🃏 Ты:</span><div class="bj-cards">${playerCards}</div><span class="bj-total">${playerTotal}</span></div><div class="bj-hand"><span class="bj-label">🎩 Дилер:</span><div class="bj-cards">${dealerCards}</div><span class="bj-total">${dealerTotal}</span></div>`; }
function bjUpdateButtons() { const actions = document.getElementById('bjActions'); if (!actions) return; if (!bjState || bjState.finished) { actions.innerHTML = `<button class="btn small" id="bjBtn">🃏 Начать игру</button>`; document.getElementById('bjBtn')?.addEventListener('click', bjStart); } else { actions.innerHTML = `<button class="btn small" id="bjHit">🃏 Ещё карту</button><button class="btn small danger" id="bjStand">✋ Хватит</button>`; document.getElementById('bjHit')?.addEventListener('click', bjHit); document.getElementById('bjStand')?.addEventListener('click', bjStand); } }
async function bjStart() { if (!requireLoginForGame()) return; playClick(); const bet = parseInt(document.getElementById('bjBet').value); if (!bet || bet < 1) { alert('Введи ставку'); return; } const nick = normNick(getProfileNick()); if (!nick) { alert('Войди в аккаунт'); return; } const coins = await fetchCoins(nick); if (bet > coins) { alert('Недостаточно монет!'); return; } const afterBet = await addCoins(nick, -bet); const pc = document.getElementById('profileCoins'); if (pc) pc.textContent = afterBet; bjState = { bet, nick, deck: bjNewDeck(), player: [], dealer: [], finished: false, dealerRevealed: false }; bjState.player.push(bjState.deck.pop(), bjState.deck.pop()); bjState.dealer.push(bjState.deck.pop(), bjState.deck.pop()); bjRender(); bjUpdateButtons(); if (bjHandTotal(bjState.player) === 21) bjStand(); }
async function bjHit() { playClick(); if (!bjState || bjState.finished) return; bjState.player.push(bjState.deck.pop()); bjRender(); if (bjHandTotal(bjState.player) > 21) await bjFinish(false, '😢 Перебор! Проигрыш'); }
async function bjStand() { playClick(); if (!bjState || bjState.finished) return; bjState.dealerRevealed = true; bjRender(); while (bjHandTotal(bjState.dealer) < 17) { bjState.dealer.push(bjState.deck.pop()); bjRender(); await new Promise(r => setTimeout(r, 500)); } const playerTotal = bjHandTotal(bjState.player); const dealerTotal = bjHandTotal(bjState.dealer); if (dealerTotal > 21) await bjFinish(true, `🎉 Дилер перебрал (${dealerTotal})! Победа!`); else if (playerTotal > dealerTotal) await bjFinish(true, `🎉 Ты победил (${playerTotal} vs ${dealerTotal})!`); else if (playerTotal < dealerTotal) await bjFinish(false, `😢 Дилер победил (${dealerTotal} vs ${playerTotal})`); else await bjFinish(null, `🤝 Ничья (${playerTotal})`); }
async function bjFinish(win, message) { if (!bjState || bjState.finished) return; bjState.finished = true; bjState.dealerRevealed = true; bjRender(); const resultEl = document.getElementById('bjResult'); if (resultEl) resultEl.textContent = message; const result = win === true ? 'win' : win === null ? 'draw' : 'lose'; try { const res = await fetch(`${WORKER_URL}/games/blackjack/payout`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ bet: bjState.bet, result }) }); const data = await res.json(); if (data.ok) { const pc = document.getElementById('profileCoins'); if (pc) pc.textContent = data.coins; } } catch (e) {} renderLeaderboard(); bjUpdateButtons(); }
document.getElementById('bjBtn')?.addEventListener('click', bjStart);

const editorToggle = document.getElementById('editorModeToggle');
const editorControls = document.getElementById('editorControls');
const staffEditor = document.getElementById('staffEditor');

function collectEditableElements() {
  const els = Array.from(document.querySelectorAll('h1, h2, h3, p, .subtitle, .community-desc, .rule-item strong, .rule-item span, .staff-cta, footer, label, .hint, .rank-title'));
  els.forEach((el, idx) => {
    if (!el.dataset.editable) {
      if (el.closest('button') || el.closest('input') || el.closest('select') || el.closest('textarea')) return;
      el.dataset.editable = 'auto-' + idx;
    }
  });
}

editorToggle?.addEventListener('change', (e) => {
  if (!isFounder()) { e.target.checked = false; alert('Только @Programvlast может включать режим редактора.'); return; }
  editorMode = e.target.checked;
  document.body.classList.toggle('editor-mode', editorMode);
  if (editorControls) editorControls.style.display = editorMode ? 'block' : 'none';
  if (staffEditor) staffEditor.style.display = editorMode ? 'block' : 'none';
  if (editorMode) collectEditableElements();
  document.querySelectorAll('[data-editable]').forEach(el => { el.contentEditable = editorMode ? 'true' : 'false'; });
  renderStaff();
});

const fontSlider = document.getElementById('fontWeightSlider');
fontSlider?.addEventListener('input', (e) => { document.documentElement.style.setProperty('--text-weight', e.target.value); const v = document.getElementById('fontWeightVal'); if (v) v.textContent = e.target.value; });
const neonSlider = document.getElementById('neonSlider');
neonSlider?.addEventListener('input', (e) => { document.documentElement.style.setProperty('--neon-strength', e.target.value + '%'); const v = document.getElementById('neonVal'); if (v) v.textContent = e.target.value; });

document.getElementById('saveEditorChanges')?.addEventListener('click', async () => {
  if (!isFounder()) return;
  playClick();
  collectEditableElements();
  const texts = {};
  document.querySelectorAll('[data-editable]').forEach(el => { texts[el.dataset.editable] = el.innerHTML; });
  const fw = document.getElementById('fontWeightSlider')?.value || '600';
  const ns = document.getElementById('neonSlider')?.value || '20';
  try {
    const res = await fetch(`${WORKER_URL}/settings`, { method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify({ site_texts: JSON.stringify(texts), text_weight: fw, neon_strength: ns }) });
    if (!res.ok) { alert('Ошибка сохранения (нет прав?)'); return; }
    siteTexts = texts;
    alert('Изменения сохранены!');
  } catch (e) { alert('Ошибка сохранения'); }
});

document.getElementById('addStaffCard')?.addEventListener('click', () => { if (!isFounder()) return; playClick(); document.getElementById('addStaffModal').classList.add('show'); });
document.getElementById('addStaffCancel')?.addEventListener('click', () => { playClick(); document.getElementById('addStaffModal').classList.remove('show'); });
document.getElementById('addStaffConfirm')?.addEventListener('click', async () => {
  if (!isFounder()) return;
  playClick();
  let unameRaw = document.getElementById('newStaffNick').value.trim().replace('@', '');
  if (!/^[a-zA-Z0-9_]{3,32}$/.test(unameRaw)) { alert('Юзернейм должен быть 3–32 символа, только латиница, цифры и подчёркивания.'); return; }
  const display = displayNick(unameRaw);
  const uname = normNick(unameRaw);
  const roleKey = document.getElementById('newStaffRole').value;
  const roleInfo = ROLE_MAP[roleKey];
  if (!roleInfo) { alert('Неверный ранг'); return; }
  try {
    const res = await fetch(`${WORKER_URL}/staff`, {
      method: 'POST', headers: getAuthHeaders(),
      body: JSON.stringify({ username: uname, display_username: display, role_key: roleKey, role_title: roleInfo.title, role_class: roleInfo.cls, emoji: roleInfo.emoji, rank: roleInfo.rank })
    });
    const data = await res.json();
    if (!data.ok) { alert(data.error || 'Ошибка'); return; }
    try { await fetch(`${WORKER_URL}/register`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ username: uname }) }); } catch (e) {}
    await loadStaffRoles();
    document.getElementById('addStaffModal').classList.remove('show');
    document.getElementById('newStaffNick').value = '';
    await renderStaff(); renderReviews(); renderQuestions(); renderMyReviews(); renderMyQuestions();
    alert('Администратор сохранён и добавлен!');
  } catch (e) { alert('Ошибка соединения'); }
});

document.getElementById('downloadSiteBackup')?.addEventListener('click', async () => {
  if (!isFounder()) return; playClick();
  try {
    const res = await fetch(`${WORKER_URL}/backup/site`, { headers: getAuthHeaders() });
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `site-backup-${Date.now()}.json`; a.click();
    URL.revokeObjectURL(url);
  } catch (e) { alert('Ошибка скачивания'); }
});
document.getElementById('downloadBotBackup')?.addEventListener('click', async () => {
  if (!isFounder()) return; playClick();
  try {
    const res = await fetch(`${WORKER_URL}/backup/bot`, { headers: getAuthHeaders() });
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `bot-backup-${Date.now()}.json`; a.click();
    URL.revokeObjectURL(url);
  } catch (e) { alert('Ошибка скачивания'); }
});
document.getElementById('uploadBackupBtn')?.addEventListener('click', () => { if (!isFounder()) return; playClick(); document.getElementById('uploadBackupInput').click(); });
document.getElementById('uploadBackupInput')?.addEventListener('change', async (e) => {
  if (!isFounder()) return;
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = async (ev) => {
    try {
      const json = JSON.parse(ev.target.result);
      if (!(await require2FA('backup_restore'))) return;
      const res = await fetch(`${WORKER_URL}/backup/restore`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(json) });
      const data = await res.json();
      if (data.ok) { alert('Бэкап восстановлен! Все пользователи будут оффлайн до следующего входа.'); location.reload(); }
      else alert('Ошибка восстановления: ' + (data.error || 'unknown'));
    } catch (err) { alert('Неверный JSON'); }
  };
  reader.readAsText(file);
  e.target.value = '';
});

(async () => {
  await loadGlobalSettings();
  await loadStaffRoles();
  await touchUser();
  await renderStaff();
  renderReviews();
  renderQuestions();
  renderMyReviews();
  renderMyQuestions();
  updateAdminStats();
  renderLeaderboard();

  const themeBtn = document.getElementById('themeBtn');
  if (themeBtn) themeBtn.addEventListener('click', () => { playClick(); const current = localStorage.getItem('prgram_theme') || 'dark'; applyUserTheme(current === 'dark' ? 'light' : 'dark'); });

  const rainToggle = document.getElementById('rainToggle');
  if (rainToggle) rainToggle.addEventListener('change', (e) => {
    const disabled = !e.target.checked; localStorage.setItem('prgram_rain_disabled', disabled ? 'true' : 'false');
    if (disabled) { if (rainInterval) clearInterval(rainInterval); const c = ensureRainContainer(); c.innerHTML = ''; }
    else startEmojiRain(document.documentElement.getAttribute('data-theme') || globalTheme);
  });
})();

if (localStorage.getItem('prgram_logged_in') === 'true' && isFounder()) {
  document.getElementById('adminSection').style.display = 'block';
  document.getElementById('adminLink').style.display = 'block';
}
