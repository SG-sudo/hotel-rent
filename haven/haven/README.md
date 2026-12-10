# Haven: hotel and room rental front end

A one-page, Airbnb-style search and booking interface. Plain HTML, CSS and JavaScript, no build step.

## Run
Open `index.html` in a browser, or serve the folder: `python3 -m http.server` then visit http://localhost:8000.

## Structure
```
haven/
├── index.html          Page shell: header search pill, chips, grid, detail dialog
├── css/
│   ├── base.css        Design tokens, reset, typography, focus styles
│   ├── layout.css      Header, page grid, responsive rules
│   └── components.css  Search pill, cards, calendar, dialog, booking panel
└── js/
    ├── utils.js        Date, money and DOM helpers (Stay.u)
    ├── data.js         Mock rooms and availability (swap for an API later)
    ├── calendar.js     Reusable date-range calendar
    ├── listings.js     Filtering, sorting, card rendering
    ├── booking.js      Room detail dialog, time and guest pickers, price breakdown
    └── app.js          State and event wiring
```
Image areas are placeholders (`.ph`); replace them with `<img>` tags when you have photos.
