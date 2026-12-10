# Stayfinder

One-page, front-end stay-booking demo (Airbnb-style). No build step, no dependencies.

## Run
Open `index.html` in a browser, or serve the folder: `python3 -m http.server 8000`.

## Structure
```
stayfinder/
├── index.html        # page shell: header search, filters, grid, detail dialog
├── css/styles.css    # design tokens, layout, light/dark, responsive
├── js/
│   ├── data.js       # sample listings, rooms, bookings, reviews
│   ├── calendar.js   # reusable two-month range calendar
│   └── app.js        # search, filters, rendering, booking, ratings
└── README.md
```

## Features
- Search by place, amenity or type; filter by dates, guests, rating; sort by price or rating
- Image placeholders everywhere (swap `ph()` in `app.js` for `<img>` once you have photos)
- Room-level availability, date-range calendar, price summary, demo reservation
- Ratings: average, distribution bars, and a form to post a review

## Next steps (full stack)
Replace `LISTINGS` with `fetch('/api/listings')`, and POST reservations and reviews to your backend.
