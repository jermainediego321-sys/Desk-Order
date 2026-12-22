const money = cents => `R${(cents / 100).toFixed(2).replace('.', ',')}`;
const displayTime = time => new Date(time).toLocaleString([], {
  weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
});
const element = (tag, text, className) => {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
};

async function json(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

const form = document.querySelector('#order-form');
if (form) {
  const menuContainer = document.querySelector('#menu');
  const pickup = document.querySelector('#pickup');
  const message = document.querySelector('#message');
  const button = form.querySelector('button');
  let menu = [];

  function updateTotal() {
    const total = menu.reduce((sum, item) => sum + item.price * Number(form.elements[item.id].value || 0), 0);
    document.querySelector('#total').textContent = `Total: ${money(total)}`;
  }

  async function loadMenu() {
    const data = await json('/api/menu');
    menu = data.menu;
    menuContainer.replaceChildren();
    document.querySelector('#menu-title').textContent = data.name;
    document.querySelector('#menu-date').textContent = `Date: ${data.date}`;
    let category;
    for (const item of menu) {
      if (item.category !== category) {
        category = item.category;
        menuContainer.append(element('h3', category, 'category'));
      }
      const card = element('div', '', 'card');
      const details = element('div', '');
      details.append(element('h3', item.name), element('strong', money(item.price)));
      const label = element('label', `Quantity for ${item.name}`);
      const quantity = document.createElement('input');
      quantity.type = 'number';
      quantity.name = item.id;
      quantity.min = '0';
      quantity.max = '10';
      quantity.step = '1';
      quantity.value = '0';
      label.append(quantity);
      card.append(details, label);
      menuContainer.append(card);
    }
    pickup.replaceChildren(new Option('Select a pickup time', ''));
    for (const slot of data.slots) pickup.add(new Option(displayTime(slot), slot));
    button.disabled = data.slots.length === 0;
  }

  form.addEventListener('input', updateTotal);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const items = menu.map(item => ({ id: item.id, quantity: Number(form.elements[item.id].value) }))
      .filter(item => item.quantity > 0);
    if (!items.length) {
      message.textContent = 'Please select at least one item.';
      return;
    }
    button.disabled = true;
    message.textContent = 'Placing your order…';
    try {
      const order = await json('/api/orders', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.elements.name.value, pickup: pickup.value, items })
      });
      message.textContent = `Order confirmed! ${order.name}, collect your lunch ${displayTime(order.pickup)}. Total: ${money(order.total)}. Order reference: ${order.id}`;
      form.reset();
      updateTotal();
    } catch (error) {
      message.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
  loadMenu().catch(() => { message.textContent = 'Unable to load the menu. Please refresh the page.'; });
}

const orders = document.querySelector('#orders');
if (orders) {
  async function loadOrders() {
    orders.textContent = 'Loading orders…';
    try {
      const data = await json('/api/orders');
      orders.replaceChildren();
      if (!data.length) orders.append(element('p', 'No orders yet.'));
      data.sort((a, b) => a.pickup.localeCompare(b.pickup));
      for (const order of data) {
        const card = element('article', '', 'order');
        card.append(element('h2', `${displayTime(order.pickup)} — ${order.name}`));
        const list = element('ul', '');
        for (const item of order.items) list.append(element('li', `${item.quantity} × ${item.name} (${item.category})`));
        card.append(list, element('p', `Total: ${money(order.total)} · Reference: ${order.id}`));
        orders.append(card);
      }
    } catch {
      orders.textContent = 'Unable to load orders. Please try again.';
    }
  }
  document.querySelector('#refresh').addEventListener('click', loadOrders);
  loadOrders();
}
