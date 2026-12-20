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

function getStore(key) {
  try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { return []; }
}
function setStore(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
}
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, s => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[s]));
}

let userId = localStorage.getItem('prgram_user_id');
if (!userId) {
  userId = 'u_' + Math.random().toString(36).slice(2, 10);
  localStorage.setItem('prgram_user_id', userId);
}

function getProfileNick() { return localStorage.getItem('prgram_nick') || ''; }
function setProfileNick(n) { localStorage.setItem('prgram_nick', n); }
function updateProfileDisplay() {
  const n = getProfileNick();
  document.getElementById('profileNickDisplay').textContent = n ? '(' + n + ')' : '';
}
updateProfileDisplay();

const ADMIN_LIST = {
  '@Programvlast': { role: 'Основатель', emoji: '👑', roleClass: 'founder' },
  '@Jester528': { role: 'Совлд', emoji: '🤝', roleClass: 'so-owner' },
  '@snake_499': { role: 'Админ', emoji: '🛡️', roleClass: 'admin' },
  '@kitiketeti': { role: 'Совлд', emoji: '🤝', roleClass: 'so-owner' },
  '@Zhngdnsk': { role: 'Ml.Admin', emoji: '⭐', roleClass: 'ml-admin' },
  '@phoenixxpo': { role: 'Владелец', emoji: '👑', roleClass: 'owner' },
  '@JohnDaveyHarrs': { role: 'St.Admin', emoji: '🛡️', roleClass: 'st-admin' },
};

function getAdminInfo(nick) {
  if (!nick) return null;
  const key = nick.startsWith('@') ? nick : '@' + nick;
  return ADMIN_LIST[key] || null;
}

function getStatusEmoji(nick) {
  const key = 'prgram_emoji_' + nick;
  const saved = localStorage.getItem(key);
  if (saved) return saved;
  const info = getAdminInfo(nick);
  return info ? info.emoji : '';
}
function setStatusEmoji(nick, emoji) {
  localStorage.setItem('prgram_emoji_' + nick, emoji);
}

const burgerBtn = document.getElementById('burgerBtn');
const drawer = document.getElementById('drawer');
const drawerOverlay = document.getElementById('drawerOverlay');
burgerBtn.addEventListener('click', () => {
  playClick();
  burgerBtn.classList.toggle('open');
  drawer.classList.toggle('open');
  drawerOverlay.classList.toggle('show');
});
drawerOverlay.addEventListener('click', () => {
  burgerBtn.classList.remove('open');
  drawer.classList.remove('open');
  drawerOverlay.classList.remove('show');
});
drawer.querySelectorAll('a').forEach(a => {
  a.addEventListener('click', () => {
    burgerBtn.classList.remove('open');
    drawer.classList.remove('open');
    drawerOverlay.classList.remove('show');
  });
});

const profileModal = document.getElementById('profileModal');
document.getElementById('profileBtn').addEventListener('click', () => {
  playClick();
  const loggedIn = localStorage.getItem('prgram_logged_in') === 'true';
  if (!loggedIn) {
    document.getElementById('loginModal').classList.add('show');
    return;
  }
  document.getElementById('profileNickInput').value = getProfileNick();

  const info = getAdminInfo(getProfileNick());
  const group = document.getElementById('statusEmojiGroup');
  if (info) {
    group.style.display = 'block';
    document.getElementById('statusEmojiSelect').value = getStatusEmoji(getProfileNick());
  } else {
    group.style.display = 'none';
  }
  profileModal.classList.add('show');
});
document.getElementById('profileCancel').addEventListener('click', () => {
  playClick();
  profileModal.classList.remove('show');
});
document.getElementById('profileSave').addEventListener('click', () => {
  playClick();
  const nick = getProfileNick();
  const info = getAdminInfo(nick);
  if (info) {
    const emoji = document.getElementById('statusEmojiSelect').value;
    setStatusEmoji(nick, emoji);
  }
  profileModal.classList.remove('show');
  renderReviews();
  renderQuestions();
  renderMyReviews();
  renderMyQuestions();
});

const WORKER_URL = 'https://prgram-auth.pen819840.workers.dev';
const BOT_USERNAME = 'Vhod_on_site_bot';

let loginPoll = null;

document.getElementById('loginSubmit').addEventListener('click', async () => {
  playClick();
  try {
    const res = await fetch(`${WORKER_URL}/create-token`);
    const { token } = await res.json();
    if (!token) { alert('Ошибка создания токена'); return; }

    window.open(`https://t.me/${BOT_USERNAME}?start=${token}`, '_blank');

    let attempts = 0;
    loginPoll = setInterval(async () => {
      attempts++;
      if (attempts > 60) {
        clearInterval(loginPoll);
        alert('Время ожидания истекло. Попробуйте снова.');
        return;
      }
      try {
        const r = await fetch(`${WORKER_URL}/check-token?token=${token}`);
        const data = await r.json();
        if (data.status === 'confirmed') {
          clearInterval(loginPoll);
          localStorage.setItem('prgram_logged_in', 'true');
          const nick = '@' + (data.username || 'user');
          setProfileNick(nick);
          updateProfileDisplay();
          document.getElementById('loginModal').classList.remove('show');

          const w = document.getElementById('welcomeOverlay');
          w.classList.add('show');
          setTimeout(() => {
            w.classList.remove('show');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }, 2200);

          if (data.username === 'Programvlast') {
            document.getElementById('adminSection').style.display = 'block';
            document.getElementById('adminLink').style.display = 'block';
            updateAdminStats();
          }
          renderReviews();
          renderQuestions();
        }
      } catch (e) {}
    }, 2000);
  } catch (e) {
    alert('Ошибка соединения с сервером');
  }
});

document.getElementById('loginCancel').addEventListener('click', () => {
  playClick();
  if (loginPoll) clearInterval(loginPoll);
  document.getElementById('loginModal').classList.remove('show');
});

function updateAdminStats() {
  const users = getStore('prgram_users');
  const registered = getStore('prgram_registered');
  const online = getStore('prgram_online');
  document.getElementById('statUsers').textContent = users.length || 1;
  document.getElementById('statRegistered').textContent = registered.length || 1;
  document.getElementById('statOnline').textContent = online.length || 1;
}

document.querySelectorAll('.rank-header').forEach(header => {
  header.addEventListener('click', () => {
    playClick();
    header.parentElement.classList.toggle('open');
  });
});

document.getElementById('search').addEventListener('input', (e) => {
  const query = e.target.value.toLowerCase();
  document.querySelectorAll('.rank-card').forEach(card => {
    const text = card.textContent.toLowerCase() + ' ' + (card.dataset.search || '');
    card.style.display = text.includes(query) ? 'block' : 'none';
  });
});

let reviewRating = 0;
document.querySelectorAll('#reviewStars .star').forEach(star => {
  star.addEventListener('click', () => {
    playClick();
    reviewRating = parseInt(star.dataset.value);
    document.querySelectorAll('#reviewStars .star').forEach(s => {
      s.classList.toggle('active', parseInt(s.dataset.value) <= reviewRating);
    });
  });
});

let questionImportance = 0;
document.querySelectorAll('#questionBugs .bug').forEach(bug => {
  bug.addEventListener('click', () => {
    playClick();
    questionImportance = parseInt(bug.dataset.value);
    document.querySelectorAll('#questionBugs .bug').forEach(b => {
      b.classList.toggle('active', parseInt(b.dataset.value) <= questionImportance);
    });
  });
});

function launchConfetti() {
  const canvas = document.getElementById('confettiCanvas');
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const pieces = [];
  const colors = ['#6c8cff','#a78bfa','#f472b6','#fbbf24','#34d399','#fb7185'];
  for (let i = 0; i < 150; i++) {
    pieces.push({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height,
      w: 6 + Math.random() * 8, h: 8 + Math.random() * 10,
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 4,
      rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 0.2
    });
  }
  let frame = 0;
  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.rot += p.vrot;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w/2, -p.h/2, p.w, p.h);
      ctx.restore();
    });
    frame++;
    if (frame < 180) requestAnimationFrame(animate);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  animate();
}


function attachSwipe(inner, card, onSwipe) {
  let startX = 0, startY = 0, swiping = false;
  card.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    swiping = false;
  }, { passive: true });
  card.addEventListener('touchmove', (e) => {
    const dx = e.touches[0].clientX - startX;
    const dy = e.touches[0].clientY - startY;
    if (Math.abs(dx) > Math.abs(dy) && dx < -30) {
      swiping = true;
      card.classList.add('swiping');
      inner.style.transform = `translateX(${Math.max(dx, -90)}px)`;
    }
  }, { passive: true });
  card.addEventListener('touchend', () => {
    if (swiping) {
      card.classList.remove('swiping');
      inner.style.transform = '';
      playClick();
      onSwipe();
    }
    swiping = false;
  });
}

function nickWithStatus(nick) {
  const info = getAdminInfo(nick);
  if (!info) return escapeHtml(nick || 'Гость');
  const emoji = getStatusEmoji(nick) || info.emoji;
  return `${emoji} ${escapeHtml(nick)} <span class="status-tag ${info.roleClass}">${info.role}</span>`;
}

function renderReviews() {
  const list = document.getElementById('reviewList');
  const reviews = getStore('prgram_reviews');
  if (!reviews.length) {
    list.innerHTML = '<div class="no-reviews">Пока нет отзывов. Будьте первым! 🌟</div>';
    return;
  }
  list.innerHTML = reviews.map(r => {
    const comments = r.comments || [];
    return `
    <div class="review-item" data-id="${r.id}">
      <div class="swipe-hint">← Свайп<br>коммент</div>
      <div class="review-inner">
        <div class="review-head">
          <span class="review-nick">${nickWithStatus(r.nick)}</span>
          <span class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(6 - r.rating)}</span>
        </div>
        <div class="review-text">${escapeHtml(r.text)}</div>
        <button class="btn small comments-btn" data-toggle-comments="${r.id}">💬 Комментарии отзыва (${comments.length})</button>
        <div class="comments-block" data-comments="${r.id}">
          ${comments.length ? comments.map(c => `
            <div class="comment-item" data-cid="${c.id}">
              <div class="swipe-hint">← Свайп<br>ответить</div>
              <div class="comment-inner">
                <div class="comment-head">
                  <span class="comment-nick">${nickWithStatus(c.nick)}</span>
                  ${c.replyTo ? `<span class="comment-to">→ ${escapeHtml(c.replyTo)}</span>` : ''}
                </div>
                <div class="comment-text">${escapeHtml(c.text)}</div>
                <div class="comment-form" data-reply-form="${c.id}" style="display:none;">
                  <input placeholder="Ответить на комментарий..." data-c-reply-input="${c.id}">
                  <input class="cf-to" placeholder="@тег" data-c-reply-to="${c.id}" value="${escapeHtml(c.nick || '')}">
                  <button class="btn small" data-c-reply-btn="${c.id}">Ответить</button>
                </div>
              </div>
            </div>
          `).join('') : '<div class="no-reviews" style="font-size:0.85rem;">Комментариев пока нет.</div>'}
          <div class="comment-form">
            <input placeholder="Написать комментарий..." data-r-comment-input="${r.id}">
            <button class="btn small" data-r-comment-btn="${r.id}">Отправить</button>
          </div>
        </div>
      </div>
    </div>
  `}).join('');

  list.querySelectorAll('.review-item').forEach(card => {
    const inner = card.querySelector('.review-inner');
    const id = card.dataset.id;
    attachSwipe(inner, card, () => {
      const block = card.querySelector(`[data-comments="${id}"]`);
      if (block) { block.classList.add('show'); block.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    });
    card.querySelectorAll('.comment-item').forEach(cc => {
      const cInner = cc.querySelector('.comment-inner');
      const cid = cc.dataset.cid;
      attachSwipe(cInner, cc, () => {
        const form = cc.querySelector(`[data-reply-form="${cid}"]`);
        if (form) { form.style.display = 'flex'; form.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
      });
    });
  });

  list.querySelectorAll('[data-toggle-comments]').forEach(btn => {
    btn.addEventListener('click', () => {
      playClick();
      const id = btn.dataset.toggleComments;
      const block = list.querySelector(`[data-comments="${id}"]`);
      if (block) block.classList.toggle('show');
    });
  });

  list.querySelectorAll('[data-r-comment-btn]').forEach(btn => {
    btn.addEventListener('click', () => {
      playClick();
      const id = btn.dataset.rCommentBtn;
      const card = btn.closest('.review-item');
      const text = card.querySelector(`[data-r-comment-input="${id}"]`).value.trim();
      if (!text) { alert('Напишите комментарий!'); return; }
      const nick = getProfileNick() || 'Гость';
      const reviews = getStore('prgram_reviews');
      const rev = reviews.find(x => x.id === id);
      if (!rev) return;
      rev.comments = rev.comments || [];
      rev.comments.push({ id: 'c_' + Date.now(), nick, text, date: Date.now() });
      setStore('prgram_reviews', reviews);
      renderReviews(); renderMyReviews();
      const nb = document.querySelector(`[data-comments="${id}"]`);
      if (nb) nb.classList.add('show');
    });
  });

  list.querySelectorAll('[data-c-reply-btn]').forEach(btn => {
    btn.addEventListener('click', () => {
      playClick();
      const cid = btn.dataset.cReplyBtn;
      const cc = btn.closest('.comment-item');
      const reviewCard = btn.closest('.review-item');
      const rid = reviewCard.dataset.id;
      const text = cc.querySelector(`[data-c-reply-input="${cid}"]`).value.trim();
      const replyTo = cc.querySelector(`[data-c-reply-to="${cid}"]`).value.trim();
      if (!text) { alert('Напишите ответ!'); return; }
      const nick = getProfileNick() || 'Гость';
      const reviews = getStore('prgram_reviews');
      const rev = reviews.find(x => x.id === rid);
      if (!rev) return;
      rev.comments = rev.comments || [];
      rev.comments.push({ id: 'c_' + Date.now(), nick, text, replyTo, date: Date.now() });
      setStore('prgram_reviews', reviews);
      renderReviews(); renderMyReviews();
      const nb = document.querySelector(`[data-comments="${rid}"]`);
      if (nb) nb.classList.add('show');
    });
  });
}

function renderQuestions() {
  const list = document.getElementById('questionList');
  const questions = getStore('prgram_questions');
  if (!questions.length) {
    list.innerHTML = '<div class="no-reviews">Пока нет вопросов. Задайте первый! ❓</div>';
    return;
  }
  list.innerHTML = questions.map(q => {
    const comments = q.comments || [];
    return `
    <div class="question-item ${q.urgent ? 'urgent' : ''}" data-id="${q.id}">
      <div class="swipe-hint">← Свайп<br>коммент</div>
      <div class="question-inner">
        <div class="review-head">
          <span class="review-nick">${nickWithStatus(q.nick)}</span>
          <span class="review-bugs">${'🐛'.repeat(q.importance)}</span>
        </div>
        <div class="review-text">${escapeHtml(q.text)}</div>
        ${q.urgent ? `<div class="urgent-badge">🔴 Очень срочный вопрос или предложение. Необходимо его закрыть</div>` : ''}
        <button class="btn small comments-btn" data-toggle-qcomments="${q.id}">💬 Комментарии вопроса (${comments.length})</button>
        <div class="comments-block" data-qcomments="${q.id}">
          ${comments.length ? comments.map(c => `
            <div class="comment-item" data-cid="${c.id}">
              <div class="swipe-hint">← Свайп<br>ответить</div>
              <div class="comment-inner">
                <div class="comment-head">
                  <span class="comment-nick">${nickWithStatus(c.nick)}</span>
                  ${c.replyTo ? `<span class="comment-to">→ ${escapeHtml(c.replyTo)}</span>` : ''}
                </div>
                <div class="comment-text">${escapeHtml(c.text)}</div>
                <div class="comment-form" data-q-reply-form="${c.id}" style="display:none;">
                  <input placeholder="Ответить на комментарий..." data-cq-reply-input="${c.id}">
                  <input class="cf-to" placeholder="@тег" data-cq-reply-to="${c.id}" value="${escapeHtml(c.nick || '')}">
                  <button class="btn small" data-cq-reply-btn="${c.id}">Ответить</button>
                </div>
              </div>
            </div>
          `).join('') : '<div class="no-reviews" style="font-size:0.85rem;">Комментариев пока нет.</div>'}
          <div class="comment-form">
            <input placeholder="Написать комментарий..." data-q-comment-input="${q.id}">
            <button class="btn small" data-q-comment-btn="${q.id}">Отправить</button>
          </div>
        </div>
      </div>
    </div>
  `}).join('');

  list.querySelectorAll('.question-item').forEach(card => {
    const inner = card.querySelector('.question-inner');
    const id = card.dataset.id;
    attachSwipe(inner, card, () => {
      const block = card.querySelector(`[data-qcomments="${id}"]`);
      if (block) { block.classList.add('show'); block.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    });
    card.querySelectorAll('.comment-item').forEach(cc => {
      const cInner = cc.querySelector('.comment-inner');
      const cid = cc.dataset.cid;
      attachSwipe(cInner, cc, () => {
        const form = cc.querySelector(`[data-q-reply-form="${cid}"]`);
        if (form) { form.style.display = 'flex'; form.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
      });
    });
  });

  list.querySelectorAll('[data-toggle-qcomments]').forEach(btn => {
    btn.addEventListener('click', () => {
      playClick();
      const id = btn.dataset.toggleQcomments;
      const block = list.querySelector(`[data-qcomments="${id}"]`);
      if (block) block.classList.toggle('show');
    });
  });

  list.querySelectorAll('[data-q-comment-btn]').forEach(btn => {
    btn.addEventListener('click', () => {
      playClick();
      const id = btn.dataset.qCommentBtn;
      const card = btn.closest('.question-item');
      const text = card.querySelector(`[data-q-comment-input="${id}"]`).value.trim();
      if (!text) { alert('Напишите комментарий!'); return; }
      const nick = getProfileNick() || 'Гость';
      const questions = getStore('prgram_questions');
      const q = questions.find(x => x.id === id);
      if (!q) return;
      q.comments = q.comments || [];
      q.comments.push({ id: 'c_' + Date.now(), nick, text, date: Date.now() });
      setStore('prgram_questions', questions);
      renderQuestions(); renderMyQuestions();
      const nb = document.querySelector(`[data-qcomments="${id}"]`);
      if (nb) nb.classList.add('show');
    });
  });

  list.querySelectorAll('[data-cq-reply-btn]').forEach(btn => {
    btn.addEventListener('click', () => {
      playClick();
      const cid = btn.dataset.cqReplyBtn;
      const cc = btn.closest('.comment-item');
      const questionCard = btn.closest('.question-item');
      const qid = questionCard.dataset.id;
      const text = cc.querySelector(`[data-cq-reply-input="${cid}"]`).value.trim();
      const replyTo = cc.querySelector(`[data-cq-reply-to="${cid}"]`).value.trim();
      if (!text) { alert('Напишите ответ!'); return; }
      const nick = getProfileNick() || 'Гость';
      const questions = getStore('prgram_questions');
      const q = questions.find(x => x.id === qid);
      if (!q) return;
      q.comments = q.comments || [];
      q.comments.push({ id: 'c_' + Date.now(), nick, text, replyTo, date: Date.now() });
      setStore('prgram_questions', questions);
      renderQuestions(); renderMyQuestions();
      const nb = document.querySelector(`[data-qcomments="${qid}"]`);
      if (nb) nb.classList.add('show');
    });
  });
}

function renderMyReviews() {
  const box = document.getElementById('myReviewsList');
  const reviews = getStore('prgram_reviews').filter(r => r.owner === userId);
  if (!reviews.length) {
    box.innerHTML = '<div class="no-reviews">Вы ещё не оставляли отзывов.</div>';
    return;
  }
  box.innerHTML = reviews.map(r => `
    <div class="mine-item" data-mid="${r.id}">
      <div class="review-head">
        <span class="review-nick">${nickWithStatus(r.nick)}</span>
        <span class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(6 - r.rating)}</span>
      </div>
      <div class="review-text">${escapeHtml(r.text)}</div>
      <div class="mine-edit-row">
        <div class="stars" data-edit-stars="${r.id}">
          ${[1,2,3,4,5,6].map(v => `<span class="star ${v <= r.rating ? 'active' : ''}" data-value="${v}">★</span>`).join('')}
        </div>
      </div>
      <div class="mine-edit-row">
        <textarea class="form-textarea" data-edit-text="${r.id}" style="min-height:60px;">${escapeHtml(r.text)}</textarea>
      </div>
      <div class="mine-edit-row">
        <button class="btn small" data-save-review="${r.id}">Сохранить</button>
        <button class="btn small danger" data-del-review="${r.id}">Удалить</button>
      </div>
    </div>
  `).join('');

  box.querySelectorAll('[data-edit-stars]').forEach(starBox => {
    starBox.querySelectorAll('.star').forEach(star => {
      star.addEventListener('click', () => {
        playClick();
        const val = parseInt(star.dataset.value);
        const id = starBox.dataset.editStars;
        const reviews = getStore('prgram_reviews');
        const rev = reviews.find(x => x.id === id);
        if (!rev) return;
        rev.rating = val;
        setStore('prgram_reviews', reviews);
        renderMyReviews(); renderReviews();
      });
    });
  });

  box.querySelectorAll('[data-save-review]').forEach(btn => {
    btn.addEventListener('click', () => {
      playClick();
      const id = btn.dataset.saveReview;
      const text = box.querySelector(`[data-edit-text="${id}"]`).value.trim();
      if (!text) { alert('Текст не может быть пустым!'); return; }
      const reviews = getStore('prgram_reviews');
      const rev = reviews.find(x => x.id === id);
      if (!rev) return;
      rev.text = text;
      setStore('prgram_reviews', reviews);
      renderMyReviews(); renderReviews();
    });
  });

  box.querySelectorAll('[data-del-review]').forEach(btn => {
    btn.addEventListener('click', () => {
      playClick();
      if (!confirm('Удалить этот отзыв?')) return;
      const id = btn.dataset.delReview;
      const reviews = getStore('prgram_reviews').filter(x => x.id !== id);
      setStore('prgram_reviews', reviews);
      renderMyReviews(); renderReviews();
    });
  });
}

function renderMyQuestions() {
  const box = document.getElementById('myQuestionsList');
  const questions = getStore('prgram_questions').filter(q => q.owner === userId);
  if (!questions.length) {
    box.innerHTML = '<div class="no-reviews">Вы ещё не задавали вопросов.</div>';
    return;
  }
  box.innerHTML = questions.map(q => `
    <div class="mine-item ${q.urgent ? 'urgent' : ''}" data-mid="${q.id}">
      <div class="review-head">
        <span class="review-nick">${nickWithStatus(q.nick)}</span>
        <span class="review-bugs">${'🐛'.repeat(q.importance)}</span>
      </div>
      <div class="review-text">${escapeHtml(q.text)}</div>
      ${q.urgent ? `<div class="urgent-badge">🔴 Очень срочный вопрос или предложение. Необходимо его закрыть</div>` : ''}
      <div class="mine-edit-row">
        <div class="bugs" data-edit-bugs="${q.id}">
          ${[1,2,3,4,5].map(v => `<span class="bug ${v <= q.importance ? 'active' : ''}" data-value="${v}">🐛</span>`).join('')}
        </div>
      </div>
      <div class="mine-edit-row">
        <textarea class="form-textarea" data-edit-qtext="${q.id}" style="min-height:60px;">${escapeHtml(q.text)}</textarea>
      </div>
      <div class="mine-edit-row">
        <button class="btn small" data-save-question="${q.id}">Сохранить</button>
        <button class="btn small danger" data-del-question="${q.id}">Удалить</button>
      </div>
    </div>
  `).join('');

  box.querySelectorAll('[data-edit-bugs]').forEach(bugBox => {
    bugBox.querySelectorAll('.bug').forEach(bug => {
      bug.addEventListener('click', () => {
        playClick();
        const val = parseInt(bug.dataset.value);
        const id = bugBox.dataset.editBugs;
        const questions = getStore('prgram_questions');
        const q = questions.find(x => x.id === id);
        if (!q) return;
        q.importance = val;
        if (val < 5) q.urgent = false;
        setStore('prgram_questions', questions);
        renderMyQuestions(); renderQuestions();
      });
    });
  });

  box.querySelectorAll('[data-save-question]').forEach(btn => {
    btn.addEventListener('click', () => {
      playClick();
      const id = btn.dataset.saveQuestion;
      const text = box.querySelector(`[data-edit-qtext="${id}"]`).value.trim();
      if (!text) { alert('Текст не может быть пустым!'); return; }
      const questions = getStore('prgram_questions');
      const q = questions.find(x => x.id === id);
      if (!q) return;
      q.text = text;
      setStore('prgram_questions', questions);
      renderMyQuestions(); renderQuestions();
    });
  });

  box.querySelectorAll('[data-del-question]').forEach(btn => {
    btn.addEventListener('click', () => {
      playClick();
      if (!confirm('Удалить этот вопрос?')) return;
      const id = btn.dataset.delQuestion;
      const questions = getStore('prgram_questions').filter(x => x.id !== id);
      setStore('prgram_questions', questions);
      renderMyQuestions(); renderQuestions();
    });
  });
}

document.getElementById('reviewSubmit').addEventListener('click', () => {
  playClick();
  const text = document.getElementById('reviewText').value.trim();
  if (!text) { alert('Напишите отзыв, пожалуйста!'); return; }
  if (!reviewRating) { alert('Поставьте оценку от 1 до 6 звёзд!'); return; }
  const nick = getProfileNick() || 'Гость';
  const reviews = getStore('prgram_reviews');
  reviews.unshift({ id: 'rev_' + Date.now(), owner: userId, nick, rating: reviewRating, text, comments: [], date: Date.now() });
  setStore('prgram_reviews', reviews);
  document.getElementById('reviewText').value = '';
  const ratingGiven = reviewRating;
  reviewRating = 0;
  document.querySelectorAll('#reviewStars .star').forEach(s => s.classList.remove('active'));
  renderReviews(); renderMyReviews();

  if (ratingGiven >= 5) {
    launchConfetti();
    const banner = document.createElement('div');
    banner.className = 'thanks-banner';
    banner.innerHTML = `
      <div class="thanks-main">🎉 Спасибо! Я очень рад, что вам всё понравилось! 🎉</div>
      <div class="thanks-ps">p.s. послание от разработчика</div>
    `;
    document.querySelector('.section.reviews').appendChild(banner);
    setTimeout(() => banner.remove(), 6000);
  }
});

let pendingQuestion = null;
const modal = document.getElementById('confirmModal');

document.getElementById('questionSubmit').addEventListener('click', () => {
  playClick();
  const text = document.getElementById('questionText').value.trim();
  if (!text) { alert('Напишите вопрос или предложение!'); return; }
  if (!questionImportance) { alert('Выберите важность вопроса (жучки)!'); return; }
  const nick = getProfileNick() || 'Гость';

  if (questionImportance === 5) {
    pendingQuestion = { nick, text, importance: questionImportance };
    modal.classList.add('show');
  } else {
    saveQuestion({ nick, text, importance: questionImportance, urgent: false });
  }
});

document.getElementById('confirmYes').addEventListener('click', () => {
  playClick();
  modal.classList.remove('show');
  if (pendingQuestion) {
    saveQuestion({ ...pendingQuestion, urgent: true });
    pendingQuestion = null;
  }
});

document.getElementById('confirmNo').addEventListener('click', () => {
  playClick();
  modal.classList.remove('show');
  if (pendingQuestion) {
    saveQuestion({ ...pendingQuestion, urgent: false });
    pendingQuestion = null;
  }
});

function saveQuestion(q) {
  const questions = getStore('prgram_questions');
  questions.unshift({ id: 'q_' + Date.now(), owner: userId, ...q, comments: [], date: Date.now() });
  setStore('prgram_questions', questions);
  document.getElementById('questionText').value = '';
  questionImportance = 0;
  document.querySelectorAll('#questionBugs .bug').forEach(b => b.classList.remove('active'));
  renderQuestions(); renderMyQuestions();
}

renderReviews();
renderQuestions();
renderMyReviews();
renderMyQuestions();
updateAdminStats();

if (localStorage.getItem('prgram_logged_in') === 'true' && getProfileNick() === '@Programvlast') {
  document.getElementById('adminSection').style.display = 'block';
  document.getElementById('adminLink').style.display = 'block';
}
