// Curated StayFinder Listings (WebP Optimized Imagery via fm=webp)
const CATEGORIES = [
  { id: 'all', label: 'All Stays', icon: 'ph-compass' },
  { id: 'cabins', label: 'A-Frames & Cabins', icon: 'ph-tree-evergreen' },
  { id: 'beachfront', label: 'Beachfront', icon: 'ph-waves' },
  { id: 'design', label: 'Architectural', icon: 'ph-buildings' },
  { id: 'countryside', label: 'Vineyards & Estates', icon: 'ph-plant' },
  { id: 'alpine', label: 'Alpine Views', icon: 'ph-mountains' },
  { id: 'tropical', label: 'Tropical Villas', icon: 'ph-sun-horizon' }
];

// Editable site text & settings. These are the DEFAULTS: anything saved in /admin overrides them (see applyContent in app.js).
const SITE = {
  brandPrefix: 'Stay',
  brandAccent: 'Finder',
  pageTitle: 'StayFinder — Curated Vacation Rentals & Architectural Stays',
  metaDescription: 'Curated vacation rentals and architectural stays, handpicked by StayFinder.',
  searchPlaceholder: 'Search destinations or stays...',
  enquireButtonLabel: 'Enquire',
  totalToggleLabel: 'Display total stay price',
  emptyTitle: 'No stays match your filters',
  emptyText: 'Try adjusting your nightly budget, guest count, or clearing active filters to explore all curated properties.',
  bookingNote: 'No payment now. We confirm availability with the host first.',
  footerText: '© 2026 StayFinder Hospitality Inc. All rights reserved.',
  footerEnquiryLabel: 'Concierge Enquiry',
  whatsappPhone: '15550192834',
  whatsappGreeting: 'Hi StayFinder Concierge, I need help finding a stay.',
  facebookUrl: 'https://facebook.com',
  instagramUrl: 'https://instagram.com',
  youtubeUrl: 'https://youtube.com',
  enquiryBadge: 'Bespoke Stay Concierge',
  enquiryTitle: 'Plan Your Tailored Getaway',
  enquirySubtitle: 'Share your dates & preferences—our team sends handpicked availability within 15 minutes.',
  enquirySubmitLabel: 'Send Enquiry to Concierge',
  enquiryPopupDelaySec: 5, // 0 = never auto-open the enquiry popup
  budgetOptions: ['$150 - $250', '$250 - $400', '$400 - $600', '$600+'],
  defaultBudget: '$250 - $400',
  filterAmenities: ['Wi-Fi', 'Hot Tub', 'Pool', 'Fireplace', 'Full Kitchen', 'EV Charger'],
  priceMin: 150,
  priceMax: 600,
  cleaningFeePct: 18, // % of one night
  serviceFeePct: 11   // % of the subtotal
};

// Starter legal text, written as "## Heading" + paragraphs (editable in /admin → Legal pages).
const LEGAL_DEFAULTS = {
  privacy: `## What we collect
When you send a concierge enquiry or a reservation request we collect your name, email, phone number, travel dates, guest count and any notes you add.

## How we use it
We use these details only to respond to your enquiry, confirm availability with hosts and manage your stay. We do not sell your data.

## Where it is stored
Details are stored in our database and may be emailed to our team. Your saved stays are kept only in your own browser.

## Your choices
To see, correct or delete your information, contact us on WhatsApp or by email and quote your reference number.`,
  terms: `## Reservation requests
Submitting a reservation request does not guarantee a booking. A stay is confirmed only when our team confirms it with you. No payment is taken when you submit a request.

## Pricing
Totals shown include the nightly rate, a cleaning and prep fee and a service fee. We confirm the final amount before payment is requested.

## Cancellations
Cancellation terms are shared when your booking is confirmed.

## Using the site
Please do not misuse the site, submit false details or attempt to disrupt the service.`
};

const PROPERTIES = [
  {
    id: 'sf-101',
    title: 'Cedar & Moss Forest Glasshouse',
    location: 'Oakhaven Ridge, Oregon',
    category: 'cabins',
    pricePerNight: 285,
    rating: 4.96,
    reviewsCount: 142,
    guestFavorite: true,
    maxGuests: 4,
    bedrooms: 2,
    beds: 2,
    baths: 2,
    host: { name: 'Clara & Henrik', superhost: true, yearsHosting: 6 },
    description: 'Tucked beneath ancient Douglas firs, this passive-solar timber and glass pavilion features a cedar soaking tub, suspended wood-burning hearth, and floor-to-ceiling woodland views.',
    amenities: ['Wi-Fi', 'Hot Tub', 'Fireplace', 'Full Kitchen', 'EV Charger', 'Forest View'],
    bookedOffsets: [2, 3, 9, 10, 11],
    images: [
      'https://images.unsplash.com/photo-1510798831971-661eb04b3739?fm=webp&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1542718610-a1d656d1884c?fm=webp&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1518780664697-55e3ad937233?fm=webp&fit=crop&w=800&q=80'
    ]
  },
  {
    id: 'sf-102',
    title: 'Villa Oliveto Stone Sanctuary',
    location: 'Val d’Orcia, Tuscany',
    category: 'countryside',
    pricePerNight: 420,
    rating: 4.98,
    reviewsCount: 98,
    guestFavorite: true,
    maxGuests: 6,
    bedrooms: 3,
    beds: 3,
    baths: 3,
    host: { name: 'Matteo Conti', superhost: true, yearsHosting: 8 },
    description: 'Restored 17th-century limestone farmhouse surrounded by organic olive groves and cypress hills. Includes a saltwater infinity pool, outdoor pizza oven, and private sommelier tastings.',
    amenities: ['Pool', 'Wi-Fi', 'Full Kitchen', 'Air Conditioning', 'Olive Grove', 'Free Parking'],
    bookedOffsets: [5, 6, 7, 15, 16],
    images: [
      'https://images.unsplash.com/photo-1523217582562-09d0def993a6?fm=webp&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?fm=webp&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?fm=webp&fit=crop&w=800&q=80'
    ]
  },
  {
    id: 'sf-103',
    title: 'Solstice Cliffside Saltwater Villa',
    location: 'Big Sur Coast, California',
    category: 'beachfront',
    pricePerNight: 540,
    rating: 4.95,
    reviewsCount: 76,
    guestFavorite: true,
    maxGuests: 4,
    bedrooms: 2,
    beds: 2,
    baths: 2.5,
    host: { name: 'Elena Vance', superhost: true, yearsHosting: 5 },
    description: 'Cantilevered above crashing Pacific coves, Solstice combines warm travertine, blackened cedar, and an oceanfront terrace where migrating whales pass just offshore.',
    amenities: ['Oceanfront', 'Hot Tub', 'Wi-Fi', 'Fireplace', 'Full Kitchen', 'EV Charger'],
    bookedOffsets: [1, 2, 12, 13, 14],
    images: [
      'https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?fm=webp&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1502005229762-cf1b2da7c5d6?fm=webp&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1613490493576-7fde63acd811?fm=webp&fit=crop&w=800&q=80'
    ]
  },
  {
    id: 'sf-104',
    title: 'Kanso Concrete & Hinoki Courtyard House',
    location: 'Kyoto Higashiyama, Japan',
    category: 'design',
    pricePerNight: 310,
    rating: 4.99,
    reviewsCount: 164,
    guestFavorite: true,
    maxGuests: 3,
    bedrooms: 1,
    beds: 2,
    baths: 1,
    host: { name: 'Kenji Takahashi', superhost: true, yearsHosting: 7 },
    description: 'Minimalist architectural sanctuary framing a private moss and maple courtyard. Features a deep fragrant hinoki cypress bath, pour-over matcha bar, and heated terrazzo floors.',
    amenities: ['Wi-Fi', 'Air Conditioning', 'Courtyard', 'Full Kitchen', 'Workspace'],
    bookedOffsets: [4, 5, 18, 19],
    images: [
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?fm=webp&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?fm=webp&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?fm=webp&fit=crop&w=800&q=80'
    ]
  },
  {
    id: 'sf-105',
    title: 'Matterhorn Ridge Timber Chalet',
    location: 'Zermatt Valley, Switzerland',
    category: 'alpine',
    pricePerNight: 460,
    rating: 4.94,
    reviewsCount: 83,
    guestFavorite: false,
    maxGuests: 6,
    bedrooms: 3,
    beds: 4,
    baths: 2,
    host: { name: 'Lukas Meyer', superhost: true, yearsHosting: 9 },
    description: 'Ski-in alpine larch chalet featuring a panoramic sauna, South-facing sun balcony, and direct trail access into the high glacial meadows.',
    amenities: ['Sauna', 'Fireplace', 'Wi-Fi', 'Full Kitchen', 'Mountain View', 'Ski Access'],
    bookedOffsets: [8, 9, 20, 21, 22],
    images: [
      'https://images.unsplash.com/photo-1518732714860-b62714ce0c59?fm=webp&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1513584684374-8bab748fbf90?fm=webp&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1505691938895-1758d7feb511?fm=webp&fit=crop&w=800&q=80'
    ]
  },
  {
    id: 'sf-106',
    title: 'Ubud Bamboo & Jungle Plunge Pavilion',
    location: 'Sayan Ridge, Bali',
    category: 'tropical',
    pricePerNight: 215,
    rating: 4.92,
    reviewsCount: 211,
    guestFavorite: true,
    maxGuests: 2,
    bedrooms: 1,
    beds: 1,
    baths: 1,
    host: { name: 'Ayu Lestari', superhost: true, yearsHosting: 4 },
    description: 'Hand-crafted sustainable bamboo villa suspended over the Ayung River gorge with a private spring-fed plunge pool, outdoor rain shower, and daily tropical breakfast.',
    amenities: ['Pool', 'Wi-Fi', 'Air Conditioning', 'Jungle View', 'Breakfast Included'],
    bookedOffsets: [3, 4, 11, 12],
    images: [
      'https://images.unsplash.com/photo-1537996194471-e657df975ab4?fm=webp&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1540541338287-41700207dee6?fm=webp&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?fm=webp&fit=crop&w=800&q=80'
    ]
  },
  {
    id: 'sf-107',
    title: 'Nordic Dune & Birch Loft',
    location: 'Skagen Peninsula, Denmark',
    category: 'beachfront',
    pricePerNight: 245,
    rating: 4.91,
    reviewsCount: 64,
    guestFavorite: false,
    maxGuests: 4,
    bedrooms: 2,
    beds: 2,
    baths: 1,
    host: { name: 'Freja Lindqvist', superhost: false, yearsHosting: 3 },
    description: 'Light-drenched coastal hideaway nestled in white dunes where the North and Baltic seas meet. Furnished with Danish mid-century classics and a sheltered firepit deck.',
    amenities: ['Wi-Fi', 'Fireplace', 'Full Kitchen', 'Beach Access', 'Free Parking'],
    bookedOffsets: [6, 7, 17, 18],
    images: [
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?fm=webp&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1600585154526-990dced4db0d?fm=webp&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1600566752355-35792bedcfea?fm=webp&fit=crop&w=800&q=80'
    ]
  },
  {
    id: 'sf-108',
    title: 'High Desert Rammed-Earth Studio',
    location: 'Joshua Tree, California',
    category: 'design',
    pricePerNight: 295,
    rating: 4.97,
    reviewsCount: 119,
    guestFavorite: true,
    maxGuests: 2,
    bedrooms: 1,
    beds: 1,
    baths: 1,
    host: { name: 'Julian Mercer', superhost: true, yearsHosting: 5 },
    description: 'Sculptural desert residence crafted from local earth and weathered steel. Features a stargazing roof deck, cowboy soaking tub, and 10 acres of private boulder trails.',
    amenities: ['Hot Tub', 'Wi-Fi', 'Air Conditioning', 'Full Kitchen', 'EV Charger', 'Stargazing Deck'],
    bookedOffsets: [0, 1, 14, 15],
    images: [
      'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?fm=webp&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?fm=webp&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?fm=webp&fit=crop&w=800&q=80'
    ]
  }
];

// Availability helpers: bookedOffsets are day offsets from today
function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

// Live blocked nights from /api/availability (set by app.js); falls back to the seeded offsets below.
window.REMOTE_BLOCKED = window.REMOTE_BLOCKED || null;

function getBookedDates(prop) {
  if (window.REMOTE_BLOCKED && window.REMOTE_BLOCKED[prop.id]) return new Set(window.REMOTE_BLOCKED[prop.id]);
  const set = new Set();
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  (prop.bookedOffsets || []).forEach(off => {
    const d = new Date(base);
    d.setDate(d.getDate() + off);
    set.add(toISODate(d));
  });
  (prop.blockedRanges || []).forEach(r => {
    const [y, m, dd] = r.from.split('-').map(Number);
    const cur = new Date(y, m - 1, dd);
    const [y2, m2, d2] = r.to.split('-').map(Number);
    const end = new Date(y2, m2 - 1, d2);
    while (cur <= end) { set.add(toISODate(cur)); cur.setDate(cur.getDate() + 1); }
  });
  return set;
}

// A stay occupies nights from checkIn (inclusive) to checkOut (exclusive)
function isAvailable(prop, checkIn, checkOut) {
  if (!checkIn || !checkOut) return true;
  const booked = getBookedDates(prop);
  const [y, m, dd] = checkIn.split('-').map(Number);
  const [y2, m2, d2] = checkOut.split('-').map(Number);
  const cur = new Date(y, m - 1, dd);
  const end = new Date(y2, m2 - 1, d2);
  while (cur < end) {
    if (booked.has(toISODate(cur))) return false;
    cur.setDate(cur.getDate() + 1);
  }
  return true;
}

function formatDateLabel(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Price breakdown shared by the property modal and the booking form (the server recomputes it with the same formula).
function calcFees(price, nights) {
  const subtotal = price * nights;
  const cleaning = Math.round(price * SITE.cleaningFeePct / 100);
  const service = Math.round(subtotal * SITE.serviceFeePct / 100);
  return { subtotal, cleaning, service, total: subtotal + cleaning + service };
}
