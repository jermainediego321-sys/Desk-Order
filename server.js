const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const defaultMenu = [
  { id: 'beef-curry', category: 'Meal of the Day', name: 'Beef Curry with starch and veg', price: 6800 },
  { id: 'fish-and-chips', category: 'Meal of the Day', name: 'Grilled or Fried Fish and Chips', price: 6500 },
  { id: 'bbq-chicken', category: 'Meal of the Day', name: 'Roasted BBQ Chicken with starch and Veg', price: 5800 },
  { id: 'thai-chicken-curry', category: 'Meal of the Day', name: 'Red Thai Chicken Curry with Starch and Veg', price: 6800 },
  { id: 'lamb-chop', category: 'Special', name: 'Grilled Lamb Chop with starch and veg', price: 9000 },
  { id: 'salmon', category: 'Special', name: 'Grilled Salmon with side chips only or salad and veg', price: 13000 },
  { id: 'roasted-topside', category: 'Carvery', name: 'Roasted Topside with starch and veg', price: 7500 },
  { id: 'chicken-pasta', category: 'Work Station', name: 'Chicken Pasta', price: 6000 },
  { id: 'vegetable-curry', category: 'Vegetarian', name: 'Vegetable Curry served with starch and salad', price: 4000 },
  { id: 'ox-liver', category: 'Budget Meal', name: 'Grilled Ox-Liver with starch and veg', price: 3800 },
  { id: 'burgers', category: 'Call Order', name: 'Burgers Chicken or Beef', price: 5900 },
  { id: 'dagwood-and-chips', category: 'Call Order', name: 'Dagwood and Chips', price: 6400 },
  { id: 'chicken-strips-and-chips', category: 'Call Order', name: 'Chicken Strips and Chips', price: 5800 }
];
const defaultMenuDetails = {
  name: 'Mndhavazi Daily Lunch Menu',
  date: '08 December 2026',
  menu: defaultMenu
};

function pickupSlots(now = new Date()) {
  const slots = [];
  for (let day = 0; day < 7; day++) {
    for (let minute = 11 * 60; minute < 14 * 60; minute += 15) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, 0, minute);
      if (date > now) slots.push(date.toISOString());
    }
  }
  return slots;
}

function sendJson(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (Buffer.byteLength(body) > 65536) throw new Error('Request is too large');
  }
  return JSON.parse(body);
}

function validMenu(input) {
  if (!input || typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 100 ||
      typeof input.date !== 'string' || !input.date.trim() || input.date.trim().length > 100 ||
      !Array.isArray(input.menu) || input.menu.length === 0 || input.menu.length > 100) return false;
  const ids = new Set();
  return input.menu.every(item => {
    if (!item || typeof item.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id) ||
        ids.has(item.id) || typeof item.category !== 'string' || !item.category.trim() ||
        item.category.trim().length > 60 || typeof item.name !== 'string' || !item.name.trim() ||
        item.name.trim().length > 160 || !Number.isSafeInteger(item.price) || item.price < 0 ||
        item.price > 10000000) return false;
    ids.add(item.id);
    return true;
  });
}

async function loadMenu(menuFile) {
  try {
    const saved = JSON.parse(await fs.readFile(menuFile, 'utf8'));
    if (!validMenu(saved)) throw new Error('Saved menu is invalid');
    return saved;
  } catch (error) {
    if (error.code === 'ENOENT') return defaultMenuDetails;
    throw error;
  }
}

async function saveMenu(menuFile, data) {
  await fs.mkdir(path.dirname(menuFile), { recursive: true });
  const temporaryFile = `${menuFile}.${randomUUID()}.tmp`;
  await fs.writeFile(temporaryFile, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
  await fs.rename(temporaryFile, menuFile);
}

function createServer({
  dataFile = path.join(__dirname, 'data', 'orders.jsonl'),
  menuFile = path.join(__dirname, 'data', 'menu.json')
} = {}) {
  const pages = {
    '/': ['index.html', 'text/html; charset=utf-8'],
    '/kitchen': ['kitchen.html', 'text/html; charset=utf-8'],
    '/manage': ['manage.html', 'text/html; charset=utf-8'],
    '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
    '/manage.js': ['manage.js', 'text/javascript; charset=utf-8'],
    '/style.css': ['style.css', 'text/css; charset=utf-8']
  };

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && pages[url.pathname]) {
        const [file, type] = pages[url.pathname];
        const content = await fs.readFile(path.join(__dirname, 'public', file));
        res.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' });
        return res.end(content);
      }
      if (req.method === 'GET' && url.pathname === '/api/menu') {
        const details = await loadMenu(menuFile);
        return sendJson(res, 200, { ...details, slots: pickupSlots() });
      }
      if (req.method === 'PUT' && url.pathname === '/api/menu') {
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
          return sendJson(res, 415, { error: 'Expected a JSON menu.' });
        }
        let input;
        try {
          input = await readJson(req);
        } catch {
          return sendJson(res, 400, { error: 'Invalid menu.' });
        }
        if (!validMenu(input)) {
          return sendJson(res, 400, { error: 'Provide a menu name, date, and up to 100 valid items with unique IDs and prices.' });
        }
        const details = {
          name: input.name.trim(),
          date: input.date.trim(),
          menu: input.menu.map(item => ({
            id: item.id,
            category: item.category.trim(),
            name: item.name.trim(),
            price: item.price
          }))
        };
        await saveMenu(menuFile, details);
        return sendJson(res, 200, details);
      }
      if (req.method === 'GET' && url.pathname === '/api/orders') {
        let contents;
        try {
          contents = await fs.readFile(dataFile, 'utf8');
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
          contents = '';
        }
        return sendJson(res, 200, contents.split('\n').filter(Boolean).map(line => JSON.parse(line)));
      }
      if (req.method === 'POST' && url.pathname === '/api/orders') {
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
          return sendJson(res, 415, { error: 'Expected a JSON order.' });
        }
        let input;
        try {
          input = await readJson(req);
        } catch {
          return sendJson(res, 400, { error: 'Invalid order.' });
        }
        if (!input || typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 100 ||
            !pickupSlots().includes(input.pickup) || !Array.isArray(input.items) || input.items.length === 0) {
          return sendJson(res, 400, { error: 'Enter a name, choose an available pickup time, and select at least one item.' });
        }
        const { menu } = await loadMenu(menuFile);
        if (input.items.length > menu.length) {
          return sendJson(res, 400, { error: 'Invalid item or quantity.' });
        }
        const seen = new Set();
        const items = [];
        for (const item of input.items) {
          const product = item && menu.find(entry => entry.id === item.id);
          if (!product || seen.has(item.id) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) {
            return sendJson(res, 400, { error: 'Invalid item or quantity.' });
          }
          seen.add(item.id);
          items.push({
            id: product.id,
            category: product.category,
            name: product.name,
            price: product.price,
            quantity: item.quantity
          });
        }
        const order = {
          id: randomUUID(),
          name: input.name.trim(),
          pickup: input.pickup,
          items,
          total: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
          createdAt: new Date().toISOString()
        };
        await fs.mkdir(path.dirname(dataFile), { recursive: true });
        await fs.appendFile(dataFile, JSON.stringify(order) + '\n');
        return sendJson(res, 201, order);
      }
      return sendJson(res, 404, { error: 'Not found.' });
    } catch (error) {
      console.error(error);
      if (!res.headersSent) sendJson(res, 500, { error: 'Unable to process the request.' });
      else res.end();
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, '127.0.0.1', () => console.log(`Desk Order: http://127.0.0.1:${port}`));
}

module.exports = { createServer, defaultMenuDetails, pickupSlots, validMenu };
