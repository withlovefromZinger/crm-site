const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const { randomUUID } = require('crypto'); // ✅ генерируем id на сервере при необходимости

const DATA_FILE = path.join(__dirname, 'contacts.json');
const SEED_FILE = path.join(__dirname, 'contacts.seed.json');

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?\d[\d\s\-()]{7,}$/;

function readAll() {
  const raw = fs.readFileSync(DATA_FILE, 'utf-8');
  const data = JSON.parse(raw);
  if (!Array.isArray(data)) throw new Error('contacts.json должен содержать массив');
  return data;
}
function writeAll(list) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), 'utf-8');
}
function send(res, code, payload, headers = {}) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  res.writeHead(code, { 'Content-Type': 'application/json', ...headers });
  res.end(body);
}
function notFound(res) { res.writeHead(404); res.end('Not found'); }

function validate(contact, partial=false) {
  const { id, name, email, phone, status } = contact;
  if (!partial) {
    if (!id || !UUID_V4.test(id)) throw new Error('id должен быть UUID v4');
    if (!name || typeof name !== 'string' || name.length < 2) throw new Error('name некорректен');
    if (!EMAIL_RE.test(email)) throw new Error('email некорректен');
    if (!PHONE_RE.test(phone)) throw new Error('phone некорректен');
    if (!['активный', 'неактивный'].includes(status)) throw new Error('status должен быть "активный" или "неактивный"');
  } else {
    if (id !== undefined && !UUID_V4.test(id)) throw new Error('id должен быть UUID v4');
    if (name !== undefined && (typeof name !== 'string' || name.length < 2)) throw new Error('name некорректен');
    if (email !== undefined && !EMAIL_RE.test(email)) throw new Error('email некорректен');
    if (phone !== undefined && !PHONE_RE.test(phone)) throw new Error('phone некорректен');
    if (status !== undefined && !['активный', 'неактивный'].includes(status)) throw new Error('status должен быть "активный" или "неактивный"');
  }
}

function serveStatic(req, res) {
  const mime = { '.html':'text/html', '.js':'text/javascript', '.json':'application/json', '.css':'text/css' };
  const urlPath = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  const filePath = path.join(__dirname, urlPath);
  if (!fs.existsSync(filePath)) return notFound(res);
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': mime[ext] || 'text/plain' });
  fs.createReadStream(filePath).pipe(res);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body='';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch(e){ reject(e); }
    });
  });
}

http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);
  const method = req.method;
  const pathname = parsed.pathname;

  // API routes
  if (pathname === '/api/contacts' && method === 'GET') {
    try {
      const list = readAll();
      const status = parsed.query.status; // 'активный' | 'неактивный' | undefined
      const q = (parsed.query.q || '').toLowerCase();
      let filtered = list;
      if (status === 'активный' || status === 'неактивный') {
        filtered = filtered.filter(c => c.status === status);
      }
      if (q) {
        filtered = filtered.filter(c =>
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q)
        );
      }
      return send(res, 200, filtered);
    } catch (e) {
      return send(res, 500, { error: String(e.message || e) });
    }
  }

  if (pathname === '/api/contacts' && method === 'POST') {
    try {
      const body = await parseBody(req);
      // ✅ если id не пришёл или неверный — генерируем на сервере
      if (!body.id || !UUID_V4.test(body.id)) body.id = randomUUID();
      validate(body, false);
      const list = readAll();
      if (list.some(x => x.id === body.id)) return send(res, 400, { error: 'контакт с таким id уже существует' });
      list.push(body);
      writeAll(list);
      return send(res, 201, { ok: true, id: body.id });
    } catch (e) {
      return send(res, 400, { error: String(e.message || e) });
    }
  }

  if (pathname.startsWith('/api/contacts/') && method === 'PUT') {
    try {
      const id = pathname.split('/').pop();
      const body = await parseBody(req);
      validate(body, true);
      const list = readAll();
      const idx = list.findIndex(c => c.id === id);
      if (idx === -1) return send(res, 404, { error: 'контакт не найден' });
      const updated = { ...list[idx], ...body };
      validate(updated, false);
      list[idx] = updated;
      writeAll(list);
      return send(res, 200, { ok: true });
    } catch (e) {
      return send(res, 400, { error: String(e.message || e) });
    }
  }

  if (pathname.startsWith('/api/contacts/') && method === 'DELETE') {
    const id = pathname.split('/').pop();
    const list = readAll();
    const idx = list.findIndex(c => c.id === id);
    if (idx === -1) return send(res, 404, { error: 'контакт не найден' });
    list.splice(idx, 1);
    writeAll(list);
    return send(res, 200, { ok: true });
  }

  if (pathname === '/api/reset' && method === 'POST') {
    fs.copyFileSync(SEED_FILE, DATA_FILE);
    return send(res, 200, { ok: true });
  }

  // static
  return serveStatic(req, res);
}).listen(process.env.PORT || 8080, '0.0.0.0', () => console.log('Server running'));
