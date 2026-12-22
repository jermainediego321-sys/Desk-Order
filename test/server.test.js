const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createServer, pickupSlots } = require('../server');

async function setup(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'desk-order-'));
  const dataFile = path.join(directory, 'orders.jsonl');
  const menuFile = path.join(directory, 'menu.json');
  const server = createServer({ dataFile, menuFile });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await fs.rm(directory, { recursive: true, force: true });
  });
  return { base: `http://127.0.0.1:${server.address().port}`, dataFile, menuFile };
}

test('menu, order submission, and persisted kitchen orders', async t => {
  const { base, dataFile } = await setup(t);
  const { menu, slots } = await (await fetch(`${base}/api/menu`)).json();
  assert.equal(menu.length, 13);
  assert.ok(slots.length > 0);
  const response = await fetch(`${base}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: '  Sam  ', pickup: slots[0],
      items: [{ id: menu[0].id, quantity: 2, price: 1 }]
    })
  });
  assert.equal(response.status, 201);
  const order = await response.json();
  assert.equal(order.name, 'Sam');
  assert.equal(order.total, menu[0].price * 2);
  assert.equal(order.items[0].category, menu[0].category);
  assert.equal(order.pickup, slots[0]);
  assert.deepEqual(await (await fetch(`${base}/api/orders`)).json(), [order]);
  assert.deepEqual(JSON.parse((await fs.readFile(dataFile, 'utf8')).trim()), order);
});

test('rejects invalid orders without saving them', async t => {
  const { base } = await setup(t);
  const { menu, slots } = await (await fetch(`${base}/api/menu`)).json();
  const valid = { name: 'Sam', pickup: slots[0], items: [{ id: menu[0].id, quantity: 1 }] };
  for (const invalid of [
    { ...valid, name: '  ' },
    { ...valid, pickup: '2000-01-01T07:00:00.000Z' },
    { ...valid, items: [] },
    { ...valid, items: [{ id: 'unknown', quantity: 1 }] },
    { ...valid, items: [{ id: menu[0].id, quantity: 11 }] },
    { ...valid, items: [valid.items[0], valid.items[0]] }
  ]) {
    const response = await fetch(`${base}/api/orders`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(invalid)
    });
    assert.equal(response.status, 400);
  }
  const wrongType = await fetch(`${base}/api/orders`, { method: 'POST', body: JSON.stringify(valid) });
  assert.equal(wrongType.status, 415);
  assert.deepEqual(await (await fetch(`${base}/api/orders`)).json(), []);
});

test('daily lunch menu has the supplied categories and rand prices', async t => {
  const { base } = await setup(t);
  const data = await (await fetch(`${base}/api/menu`)).json();
  assert.equal(data.name, 'Mndhavazi Daily Lunch Menu');
  assert.equal(data.date, '08 December 2026');
  assert.deepEqual(data.menu.map(item => item.price), [
    6800, 6500, 5800, 6800, 9000, 13000, 7500, 6000, 4000, 3800, 5900, 6400, 5800
  ]);
  assert.deepEqual([...new Set(data.menu.map(item => item.category))], [
    'Meal of the Day', 'Special', 'Carvery', 'Work Station', 'Vegetarian', 'Budget Meal', 'Call Order'
  ]);
});

test('menu editor saves changes for the customer menu and future orders', async t => {
  const { base, menuFile } = await setup(t);
  const original = await (await fetch(`${base}/api/menu`)).json();
  const updated = {
    name: 'Updated lunch menu',
    date: '09 December 2026',
    menu: [
      { ...original.menu[0], name: 'Updated beef curry', price: 7250 },
      { ...original.menu[1], id: 'new-salad', category: 'Vegetarian', name: 'Garden salad', price: 3000 }
    ]
  };
  const response = await fetch(`${base}/api/menu`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updated)
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), updated);
  const customerMenu = await (await fetch(`${base}/api/menu`)).json();
  assert.equal(customerMenu.name, updated.name);
  assert.equal(customerMenu.date, updated.date);
  assert.deepEqual(customerMenu.menu, updated.menu);
  assert.deepEqual(JSON.parse(await fs.readFile(menuFile, 'utf8')), updated);

  const orderResponse = await fetch(`${base}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Sam',
      pickup: customerMenu.slots[0],
      items: [{ id: 'beef-curry', quantity: 1 }]
    })
  });
  const order = await orderResponse.json();
  assert.equal(orderResponse.status, 201);
  assert.equal(order.items[0].name, 'Updated beef curry');
  assert.equal(order.total, 7250);
});

test('menu editor rejects invalid or duplicate item IDs without changing menu', async t => {
  const { base, menuFile } = await setup(t);
  const original = await (await fetch(`${base}/api/menu`)).json();
  for (const invalidMenu of [
    { ...original, menu: [] },
    { ...original, menu: [original.menu[0], original.menu[0]] },
    { ...original, menu: [{ ...original.menu[0], price: -1 }] }
  ]) {
    const response = await fetch(`${base}/api/menu`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(invalidMenu)
    });
    assert.equal(response.status, 400);
  }
  assert.deepEqual((await (await fetch(`${base}/api/menu`)).json()).menu, original.menu);
  await assert.rejects(fs.access(menuFile));
});

test('pickup slots are future lunch times within seven calendar days', () => {
  const now = new Date(2026, 0, 1, 13, 30);
  const slots = pickupSlots(now).map(value => new Date(value));
  assert.equal(slots[0].getHours(), 13);
  assert.equal(slots[0].getMinutes(), 45);
  assert.ok(slots.every(slot => slot > now && slot.getHours() >= 11 && slot.getHours() < 14));
  assert.equal(slots.at(-1).getDate(), 7);
});
