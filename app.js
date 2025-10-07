const $ = (sel) => document.querySelector(sel);
const tbody = $('#tbl tbody');
const emptyMsg = $('#empty');
const form = $('#form-contact');
const msg = $('#msg');

function uuidv4() {
  const c = (typeof globalThis !== 'undefined' && globalThis.crypto) ? globalThis.crypto : null;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID(); // ✅ безопасная проверка
  // fallback
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
    const r = Math.random()*16|0, v = ch === 'x' ? r : (r&0x3|0x8);
    return v.toString(16);
  });
}

async function fetchJSON(url, opts) {
  const res = await fetch(url, {headers:{'Content-Type':'application/json'}, ...opts});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

function rowHTML(c) {
  const badge = c.status === 'активный' ? '<span class="badge active">активный</span>' : '<span class="badge inactive">неактивный</span>';
  return `<tr data-id="${c.id}">
    <td>${c.name}</td>
    <td>${c.email}</td>
    <td>${c.phone}</td>
    <td>${badge}</td>
    <td>
      <button class="edit">Изменить</button>
      <button class="toggle">${c.status === 'активный' ? 'Сделать неактивным' : 'Сделать активным'}</button>
      <button class="danger delete">Удалить</button>
    </td>
  </tr>`;
}

async function load() {
  const status = $('#filter-status').value;
  const q = $('#filter-q').value.trim();
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (q) params.set('q', q);
  const list = await fetchJSON('/api/contacts?' + params.toString());
  tbody.innerHTML = list.map(rowHTML).join('');
  emptyMsg.style.display = list.length ? 'none' : '';
}

$('#btn-apply').addEventListener('click', load);
$('#btn-refresh').addEventListener('click', load);
$('#btn-reset').addEventListener('click', async () => {
  await fetchJSON('/api/reset', {method:'POST'});
  await load();
  form.reset();
  $('#id').value = '';
  msg.textContent = 'Данные сброшены к исходным';
  setTimeout(()=> msg.textContent = '', 2000);
});

tbody.addEventListener('click', async (e) => {
  const btn = e.target.closest('button'); if (!btn) return;
  const tr = e.target.closest('tr'); const id = tr?.dataset?.id; if (!id) return;

  if (btn.classList.contains('edit')) {
    const tds = tr.querySelectorAll('td');
    $('#id').value = id;
    $('#name').value = tds[0].textContent;
    $('#email').value = tds[1].textContent;
    $('#phone').value = tds[2].textContent;
    $('#status').value = tr.querySelector('.badge.active') ? 'активный' : 'неактивный';
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  }

  if (btn.classList.contains('toggle')) {
    const isActive = tr.querySelector('.badge.active');
    const newStatus = isActive ? 'неактивный' : 'активный';
    await fetchJSON('/api/contacts/' + id, { method:'PUT', body: JSON.stringify({ status: newStatus }) });
    await load();
  }

  if (btn.classList.contains('delete')) {
    if (!confirm('Удалить контакт?')) return;
    await fetchJSON('/api/contacts/' + id, { method:'DELETE' });
    await load();
  }
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    id: $('#id').value || uuidv4(), // ✅ если нет id — сгенерируем (а сервер подстрахует)
    name: $('#name').value.trim(),
    email: $('#email').value.trim(),
    phone: $('#phone').value.trim(),
    status: $('#status').value
  };
  try {
    if ($('#id').value) {
      await fetchJSON('/api/contacts/' + payload.id, { method:'PUT', body: JSON.stringify(payload) });
      msg.textContent = 'Контакт обновлён';
    } else {
      await fetchJSON('/api/contacts', { method:'POST', body: JSON.stringify(payload) });
      msg.textContent = 'Контакт добавлен';
    }
    await load();
    form.reset();
    $('#id').value = '';
    setTimeout(()=> msg.textContent = '', 2000);
  } catch (err) {
    msg.textContent = 'Ошибка: ' + err.message;
  }
});

$('#btn-clear').addEventListener('click', () => { form.reset(); $('#id').value=''; msg.textContent=''; });

// initial
load();
