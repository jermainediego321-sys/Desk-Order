# Desk Order

Browse the Mndhavazi daily lunch menu, choose a pickup time, and submit an order. The menu date, categories, items, and prices are provided by the server. The kitchen view lists submitted orders by pickup time.

## Access the code

The source code is in the [Desk-Order GitHub repository](https://github.com/jermainediego321-sys/Desk-Order). To download a local copy, clone the repository and enter its folder:

```sh
git clone https://github.com/jermainediego321-sys/Desk-Order.git
cd Desk-Order
```

## Run locally

Requires Node.js 18 or newer. No packages need to be installed. From the repository folder, run:

```sh
npm start
```

Open <http://127.0.0.1:3000> for the customer menu. The menu editor is at <http://127.0.0.1:3000/manage>, and the kitchen view is at <http://127.0.0.1:3000/kitchen>. Set `PORT` to use another port. Run the tests with `npm test`.

Use **Edit menu** to change the title, date, categories, item names, and prices, or add and remove items. Click **Save menu** to publish updates immediately. Changes are saved in `data/menu.json` and remain after restarting the server. If no saved menu exists, the app starts with the supplied 08 December 2026 menu. Pickup slots run every 15 minutes from 11:00 a.m. to 1:45 p.m. in the server's local time, for the next seven calendar days; past slots are unavailable. Prices are displayed in South African rand. Orders are stored in `data/orders.jsonl`.

This is a local prototype: the server listens only on localhost, and the menu editor and kitchen view have no authentication. Do not expose it to a network or use it for sensitive data without adding access controls and other production safeguards. There is no payment processing or automatic order-ready notification.
