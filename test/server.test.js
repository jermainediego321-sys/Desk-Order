const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createServer, pickupSlots } = require('../server');

async function setup(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'desk-order-'));
  const dataFile = path.join(directory, 'orders.jsonl');
  const server = createServer({ dataFile });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await fs.rm(directory, { recursive: true, force: true });
  });
  return { base: `http://127.0.0.1:${server.address().port}`, dataFile };
}

test('menu, order submission, and persisted kitchen orders', async t => {
  const { base, dataFile } = await setup(t);
  const { menu, slots } = await (await fetch(`${base}/api/menu`)).json();
  assert.ok(menu.length > 0);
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

test('pickup slots are future breakfast times within seven calendar days', () => {
  const now = new Date(2026, 0, 1, 9, 30);
  const slots = pickupSlots(now).map(value => new Date(value));
  assert.equal(slots[0].getHours(), 9);
  assert.equal(slots[0].getMinutes(), 45);
  assert.ok(slots.every(slot => slot > now && slot.getHours() >= 7 && slot.getHours() < 10));
  assert.equal(slots.at(-1).getDate(), 7);
});
