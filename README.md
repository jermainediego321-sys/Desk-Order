# Desk Order

Browse the Mndhavazi daily lunch menu, choose a pickup time, and submit an order. The menu date, categories, items, and prices are provided by the server. The kitchen view lists submitted orders by pickup time.

## Run locally

Requires Node.js 18 or newer. No packages need to be installed.

```sh
npm start
```

Open <http://127.0.0.1:3000>. The kitchen view is at <http://127.0.0.1:3000/kitchen>. Set `PORT` to use another port. Run the tests with `npm test`.

The menu is defined in `server.js`. Pickup slots run every 15 minutes from 11:00 a.m. to 1:45 p.m. in the server's local time, for the next seven calendar days; past slots are unavailable. Prices are displayed in South African rand. Orders are stored in `data/orders.jsonl` and remain available after restarting the server.

This is a local prototype: the server listens only on localhost, and the kitchen view has no authentication. It is not intended for deployment or sensitive data without adding access controls and other production safeguards. There is no payment processing or automatic order-ready notification.
