/* Mock inventory. `booked` = [offsetDaysFromToday, nights] so availability always looks current. */
(function(S){
  const L = [
    {id:1,title:'Canal-view double room',city:'Lisbon, Portugal',type:'Rooms',price:112,rating:4.92,reviews:218,guests:2,bedrooms:1,beds:1,baths:1,size:24,booked:[[2,3],[10,4],[24,6]],blurb:'A bright room above a quiet canal street, ten minutes on foot from the tram line.',amen:['Wi-Fi','Air conditioning','Breakfast tray','Desk','Balcony','Blackout curtains']},
    {id:2,title:'Harbor suite with soaking tub',city:'Cape Town, South Africa',type:'Suites',price:240,rating:4.88,reviews:96,guests:3,bedrooms:1,beds:2,baths:1,size:48,booked:[[5,5],[18,3],[30,7]],blurb:'A corner suite facing the water, with a deep tub and a separate sitting area.',amen:['Wi-Fi','Kitchenette','Soaking tub','Parking','Air conditioning','Workspace']},
    {id:3,title:'Pine cabin by the lake',city:'Banff, Canada',type:'Cabins',price:185,rating:4.97,reviews:341,guests:4,bedrooms:2,beds:3,baths:1,size:62,booked:[[0,2],[8,5],[22,4]],blurb:'A timber cabin with a wood stove, ten steps from the shoreline trail.',amen:['Wi-Fi','Wood stove','Full kitchen','Free parking','Fire pit','Board games']},
    {id:4,title:'Courtyard villa for groups',city:'Marrakech, Morocco',type:'Villas',price:420,rating:4.85,reviews:73,guests:8,bedrooms:4,beds:5,baths:3,size:210,booked:[[12,6],[28,5]],blurb:'Four bedrooms around a shaded courtyard with a plunge pool and a rooftop terrace.',amen:['Wi-Fi','Plunge pool','Rooftop terrace','Daily cleaning','Air conditioning','Chef on request']},
    {id:5,title:'Loft room near the station',city:'Kyoto, Japan',type:'Rooms',price:98,rating:4.79,reviews:402,guests:2,bedrooms:1,beds:1,baths:1,size:20,booked:[[1,4],[14,3],[26,5]],blurb:'A tatami-floor loft with a low bed, tea set, and a short walk to the first train.',amen:['Wi-Fi','Tea set','Heated floor','Luggage storage','Air conditioning','Shared laundry']},
    {id:6,title:'Garden suite with terrace',city:'Lisbon, Portugal',type:'Suites',price:165,rating:4.9,reviews:130,guests:3,bedrooms:1,beds:2,baths:1,size:40,booked:[[6,4],[16,6]],blurb:'A ground-floor suite that opens straight onto a lemon-tree garden.',amen:['Wi-Fi','Private terrace','Kitchenette','Air conditioning','Washer','Bikes to borrow']},
    {id:7,title:'A-frame in the cedar woods',city:'Portland, USA',type:'Cabins',price:150,rating:4.94,reviews:187,guests:2,bedrooms:1,beds:1,baths:1,size:34,booked:[[3,2],[11,3],[20,8]],blurb:'A quiet A-frame with floor-to-ceiling windows and a hot tub under the trees.',amen:['Wi-Fi','Hot tub','Fireplace','Kitchen','Free parking','Pet friendly']},
    {id:8,title:'Hillside villa with pool',city:'Cape Town, South Africa',type:'Villas',price:360,rating:4.83,reviews:58,guests:6,bedrooms:3,beds:4,baths:2,size:150,booked:[[9,5],[21,4]],blurb:'Three bedrooms, an infinity pool, and long views over the bay.',amen:['Wi-Fi','Infinity pool','Braai area','Parking','Air conditioning','Housekeeping']}
  ];
  const t = S.u.today();
  L.forEach(l => {
    l.blocked = new Set();
    l.booked.forEach(([o,n]) => { for(let i=0;i<n;i++) l.blocked.add(+S.u.addDays(t,o+i)); });
  });
  S.listings = L;
  S.isBlocked = (l,d) => l.blocked.has(+d);
  S.isOpen = (l,a,b) => { for(let d=a; d<b; d=S.u.addDays(d,1)) if(S.isBlocked(l,d)) return false; return true; };
  S.freeNights = (l,days=30) => { let n=0; for(let i=0;i<days;i++) if(!S.isBlocked(l,S.u.addDays(t,i))) n++; return n; };
})(window.Stay);
