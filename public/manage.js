const form = document.querySelector('#menu-form');
const rows = document.querySelector('#menu-items');
const message = document.querySelector('#message');
const menuName = document.querySelector('#menu-name');
const menuDate = document.querySelector('#menu-date');

function addItem(item = {}) {
  const row = document.createElement('tr');
  row.dataset.id = item.id || `new-${crypto.randomUUID()}`;
  const categoryCell = document.createElement('td');
  const nameCell = document.createElement('td');
  const priceCell = document.createElement('td');
  const actionCell = document.createElement('td');
  const category = document.createElement('input');
  category.value = item.category || '';
  category.maxLength = 60;
  category.required = true;
  category.setAttribute('aria-label', 'Item category');
  const name = document.createElement('input');
  name.value = item.name || '';
  name.maxLength = 160;
  name.required = true;
  name.setAttribute('aria-label', 'Menu item');
  const price = document.createElement('input');
  price.type = 'number';
  price.min = '0';
  price.max = '100000';
  price.step = '0.01';
  price.value = item.price === undefined ? '' : (item.price / 100).toFixed(2);
  price.required = true;
  price.setAttribute('aria-label', 'Price in rand');
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'Remove';
  remove.addEventListener('click', () => row.remove());
  categoryCell.append(category);
  nameCell.append(name);
  priceCell.append(price);
  actionCell.append(remove);
  row.append(categoryCell, nameCell, priceCell, actionCell);
  rows.append(row);
}

async function loadMenu() {
  const response = await fetch('/api/menu');
  if (!response.ok) throw new Error('Unable to load the menu.');
  const data = await response.json();
  menuName.value = data.name;
  menuDate.value = data.date;
  rows.replaceChildren();
  data.menu.forEach(addItem);
}

document.querySelector('#add-item').addEventListener('click', () => addItem());

form.addEventListener('submit', async event => {
  event.preventDefault();
  const menu = [...rows.querySelectorAll('tr')].map(row => {
    const [category, name, price] = row.querySelectorAll('input');
    return {
      id: row.dataset.id,
      category: category.value,
      name: name.value,
      price: Math.round(Number(price.value) * 100)
    };
  });
  const saveButton = form.querySelector('button[type="submit"]');
  saveButton.disabled = true;
  message.textContent = 'Saving menu…';
  try {
    const response = await fetch('/api/menu', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: menuName.value, date: menuDate.value, menu })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Unable to save the menu.');
    message.textContent = 'Menu saved. The customer page now shows your changes.';
    await loadMenu();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    saveButton.disabled = false;
  }
});

loadMenu().catch(error => { message.textContent = error.message; });
