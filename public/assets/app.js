/* Общие функции для всех страниц. */
const TOKEN_KEY = 'quiz.token';
const USER_KEY = 'quiz.user';

const getToken = () => localStorage.getItem(TOKEN_KEY);
const getUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
};

function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const error = new Error(data?.error || 'Ошибка запроса');
    error.status = response.status;
    error.fields = data?.fields || {};
    throw error;
  }
  return data;
}

function requireAuth() {
  if (!getToken()) {
    location.replace('/login');
    return false;
  }
  return true;
}

function logout() {
  clearSession();
  location.replace('/login');
}

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[ch]));

function fmtDate(value) {
  if (!value) return '—';
  const iso = String(value).includes('T') ? value : `${value.replace(' ', 'T')}Z`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function plural(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function toast(message) {
  let box = document.querySelector('.toast');
  if (!box) {
    box = document.createElement('div');
    box.className = 'toast';
    document.body.append(box);
  }
  box.textContent = message;
  box.classList.add('show');
  clearTimeout(box._timer);
  box._timer = setTimeout(() => box.classList.remove('show'), 2600);
}

/* Шапка: ссылки зависят от роли. */
function mountHeader(active = '') {
  const user = getUser();
  const host = document.getElementById('header');
  if (!host || !user) return;

  const adminLinks = user.role === 'admin'
    ? `<a href="/edit" class="${active === 'edit' ? 'active' : ''}">Новый тест</a>
       <a href="/admin" class="${active === 'admin' ? 'active' : ''}">Админка</a>`
    : '';

  host.innerHTML = `
    <header class="topbar">
      <div class="wrap">
        <a class="brand" href="/"><span class="dot"></span>Тесты</a>
        <nav class="nav">
          <a href="/" class="${active === 'index' ? 'active' : ''}">Каталог</a>
          ${adminLinks}
          <span class="who">${esc(user.name)}</span>
          <button class="linkish" type="button" id="logout">Выйти</button>
        </nav>
      </div>
    </header>`;

  document.getElementById('logout').addEventListener('click', logout);
}
