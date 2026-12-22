# Desk Order

Browse a sample canteen breakfast menu, choose a pickup time, and submit an order. The kitchen view lists submitted orders by pickup time.

## Run locally

Requires Node.js 18 or newer. No packages need to be installed.

```sh
npm start
```

Open <http://127.0.0.1:3000>. The kitchen view is at <http://127.0.0.1:3000/kitchen>. Set `PORT` to use another port. Run the tests with `npm test`.

The sample menu and prices are defined in `server.js`. Pickup slots run every 15 minutes from 7:00 to 9:45 a.m. in the server's local time, for the next seven calendar days; past slots are unavailable. Orders are stored in `data/orders.jsonl` and remain available after restarting the server.

This is a local prototype: the server listens only on localhost, and the kitchen view has no authentication. It is not intended for deployment or sensitive data without adding access controls and other production safeguards. There is no payment processing or automatic order-ready notification.
