// Sample data – replace with an API call (e.g. fetch('/api/listings')) later.
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const parse = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y,m-1,d); };
const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const blocks = list => { const s = new Set(), t = new Date(); list.forEach(([o,l]) => { for (let i=0;i<l;i++) s.add(iso(addDays(t,o+i))); }); return s; };

const LISTINGS = [
 { id:1, title:'Lakeview homestay', place:'Udaipur, Rajasthan', type:'Homestay', guests:4, amenities:['Wi-Fi','Breakfast','Lake view','Parking'],
   about:'A family-run haveli with a rooftop that faces the lake. Breakfast is cooked by the host.',
   rooms:[{name:'Courtyard room',beds:'1 double bed',price:2800,booked:blocks([[3,4],[14,3]])},{name:'Rooftop suite',beds:'1 king bed + sofa',price:4600,booked:blocks([[6,5],[20,2]])}],
   reviews:[{name:'Anaya',stars:5,text:'Quiet, spotless and the sunset from the roof is unreal.',date:'Nov 2026'},{name:'Rohit',stars:4,text:'Great host. Hot water took a while in the morning.',date:'Oct 2026'}] },
 { id:2, title:'Pine ridge cabin', place:'Manali, Himachal Pradesh', type:'Cabin', guests:6, amenities:['Heater','Kitchen','Mountain view','Wi-Fi'],
   about:'Wooden cabin above the tree line with a full kitchen and a fireplace.',
   rooms:[{name:'Whole cabin',beds:'3 beds',price:7200,booked:blocks([[1,6],[12,4]])}],
   reviews:[{name:'Meera',stars:5,text:'Snow outside, fire inside. Perfect.',date:'Dec 2026'},{name:'Kabir',stars:5,text:'Easy check-in, very warm.',date:'Nov 2026'},{name:'Tara',stars:4,text:'Road is steep, hire a local driver.',date:'Oct 2026'}] },
 { id:3, title:'Backwater houseboat', place:'Alleppey, Kerala', type:'Boat', guests:4, amenities:['Meals','AC','Deck','Guide'],
   about:'Two-bedroom houseboat with a chef on board and a private sun deck.',
   rooms:[{name:'Bedroom 1',beds:'1 double bed',price:5400,booked:blocks([[2,3],[9,2]])},{name:'Bedroom 2',beds:'2 single beds',price:5000,booked:blocks([[5,6]])}],
   reviews:[{name:'Isha',stars:5,text:'Fresh fish every meal. Slow, calm days.',date:'Nov 2026'},{name:'Dev',stars:4,text:'AC was loud at night but otherwise lovely.',date:'Sep 2026'}] },
 { id:4, title:'City studio near station', place:'Pune, Maharashtra', type:'Apartment', guests:2, amenities:['Wi-Fi','AC','Workspace','Kitchenette'],
   about:'Compact studio with a proper desk, ten minutes from the railway station.',
   rooms:[{name:'Studio',beds:'1 queen bed',price:2200,booked:blocks([[0,2],[8,3],[18,5]])}],
   reviews:[{name:'Nikhil',stars:4,text:'Fast Wi-Fi, comfortable desk chair.',date:'Dec 2026'},{name:'Sana',stars:4,text:'Small but smart layout.',date:'Nov 2026'}] },
 { id:5, title:'Tea estate bungalow', place:'Darjeeling, West Bengal', type:'Bungalow', guests:5, amenities:['Breakfast','Garden','Mountain view','Parking'],
   about:'Colonial-era bungalow on a working tea estate. Walk the rows before breakfast.',
   rooms:[{name:'Garden room',beds:'1 double bed',price:3900,booked:blocks([[4,3]])},{name:'Estate suite',beds:'1 king bed',price:6100,booked:blocks([[10,6]])},{name:'Attic room',beds:'2 single beds',price:3200,booked:blocks([[2,2],[16,4]])}],
   reviews:[{name:'Priya',stars:5,text:'The best tea I have had, straight from the garden.',date:'Dec 2026'},{name:'Arjun',stars:5,text:'Staff remembered our names by day two.',date:'Nov 2026'}] },
 { id:6, title:'Beach shack with hammocks', place:'Gokarna, Karnataka', type:'Cabin', guests:3, amenities:['Beach access','Fan','Wi-Fi','Cafe'],
   about:'Basic, breezy and thirty steps from the sand.',
   rooms:[{name:'Shack',beds:'1 double + 1 single',price:1800,booked:blocks([[1,2],[7,4],[19,3]])}],
   reviews:[{name:'Zoya',stars:4,text:'Loved the waves, bring mosquito repellent.',date:'Nov 2026'},{name:'Aman',stars:3,text:'Simple. Showers are cold.',date:'Oct 2026'}] }
];
