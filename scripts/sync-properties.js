// Generates lib/properties.json from public/js/data.js so the browser and the server
// always share ONE source of truth for prices, capacity and seeded blocked dates.
// Runs automatically on every Vercel build (see vercel.json) and via `npm run sync`.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '../public/js/data.js'), 'utf8');
const ctx = { window: {} }; // data.js touches window.REMOTE_BLOCKED
vm.createContext(ctx);
vm.runInContext(`${src}\n;this.__out = { PROPERTIES };`, ctx);
const properties = ctx.__out.PROPERTIES;
if (!Array.isArray(properties) || !properties.length) throw new Error('No PROPERTIES found in data.js');

const slim = properties.map((p) => ({
  id: p.id, title: p.title, location: p.location,
  pricePerNight: p.pricePerNight, maxGuests: p.maxGuests,
  bookedOffsets: p.bookedOffsets || []
}));
fs.writeFileSync(path.join(__dirname, '../lib/properties.json'), JSON.stringify(slim, null, 2) + '\n');
console.log(`lib/properties.json written (${slim.length} properties)`);
