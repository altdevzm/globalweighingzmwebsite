export const COMPANY_INFO = {
  name: 'Global Weighing Equipments Ltd',
  shortName: 'Global Weighing Equipment',
  tagline: 'Trusted for 10+ Years – Reliable Weighing Solutions in Zambia',
  email: 'info@globalweighing.co.zm',
  phonePrimary: '+260-211-241930',
  phoneMobile: '+260 972 483 006',
  phoneRaw: '+260972483006',
  whatsappNumber: '260972483006',
  address: 'Plot 17, Chitemene Road Northmead',
  cityCountry: 'Lusaka, Zambia.',
  fullAddress: 'Plot 17, Chitemene Road Northmead, Lusaka, Zambia',
  hours: {
    weekdays: 'Monday – Saturday: 08:00 – 17:00',
    sunday: 'Sunday: Closed',
  },
  offices: ['Lusaka (Headquarters)', 'Kitwe', 'Ndola', 'Choma'],
  socials: {
    facebook: 'https://www.facebook.com/share/1A2aRmd28x/',
    twitter: 'https://twitter.com/',
    instagram: 'https://www.instagram.com/',
    linkedin: 'https://www.linkedin.com/',
  },
};

export const REGIONAL_BRANCHES = [
  {
    id: 'lusaka-hq',
    city: 'Lusaka',
    badge: 'Headquarters & Main Showroom',
    address: 'Plot 17, Chitemene Road, Northmead, Lusaka',
    coverage: 'Lusaka, Central & Eastern Provinces',
    phone: '+260-211-241930 / +260 972 483 006',
    phoneRaw: '+260972483006',
    email: 'info@globalweighing.co.zm',
    services: [
      '20-Ton Certified Calibration Depot',
      'Full Equipment Showroom & Spare Parts',
      'Weighbridge Civil & Turnkey Engineering Hub',
    ],
    hours: 'Mon – Sat: 08:00 – 17:00',
  },
  {
    id: 'kitwe-branch',
    city: 'Kitwe',
    badge: 'Copperbelt Mining & Industrial Hub',
    address: 'Heavy Industrial Area, Kitwe, Copperbelt Province',
    coverage: 'Kitwe, Chingola, Chililabombwe, Mufulira & North-Western Mines',
    phone: '+260 972 483 006',
    phoneRaw: '+260972483006',
    email: 'info@globalweighing.co.zm',
    services: [
      'Mining Haulage & 120T Weighbridge Support',
      'Slurry Flow Meters & Process Instrumentation',
      '24/7 Emergency Breakdown & Load Cell Replacement',
    ],
    hours: 'Mon – Sat: 08:00 – 17:00',
  },
  {
    id: 'ndola-branch',
    city: 'Ndola',
    badge: 'Logistics & Manufacturing Center',
    address: 'Industrial Road, Skyways Industrial Area, Ndola',
    coverage: 'Ndola, Luanshya, Kapiri Mposhi & Northern Corridor',
    phone: '+260 972 483 006',
    phoneRaw: '+260972483006',
    email: 'info@globalweighing.co.zm',
    services: [
      'Fleet & Cross-Border Logistics Weighbridges',
      'Factory Platform Scales & Silo Batching',
      'On-Site ZABS Verification & Calibration Assistance',
    ],
    hours: 'Mon – Sat: 08:00 – 17:00',
  },
  {
    id: 'choma-branch',
    city: 'Choma',
    badge: 'Southern Agricultural & Livestock Hub',
    address: 'Livingstone Road Commercial Area, Choma, Southern Province',
    coverage: 'Choma, Mazabuka, Monze, Kalomo & Livingstone',
    phone: '+260 972 483 006',
    phoneRaw: '+260972483006',
    email: 'info@globalweighing.co.zm',
    services: [
      'Cattle Crush, Livestock & 3-Point Tractor Scales',
      'Grain Depot Weighbridges & Bagging Scales',
      'Field Calibration & Solar Scale Installations',
    ],
    hours: 'Mon – Sat: 08:00 – 17:00',
  },
];

export const PRODUCT_CATEGORIES = [
  { id: 'all', label: 'All Products' },
  { id: 'industrial', label: 'Industrial Products' },
  { id: 'weighbridges', label: 'Weighbridges' },
  { id: 'retail', label: 'Retail' },
  { id: 'instrumentation', label: 'Instrumentation' },
  { id: 'agric', label: 'Agric Scales' },
  { id: 'process', label: 'Process Weighing' },
];

export const FEATURED_EQUIPMENT_SLIDES = [
  {
    id: 'heavy-duty-platform',
    title: 'Heavy Duty Platform Scale',
    category: 'industrial',
    categoryLabel: 'Industrial Products',
    image: '/assets/img/heavy-duty-scale.png',
    icon: '/assets/img/icon-1.png',
    shortDesc:
      'Durable Construction – Made from reinforced stainless & mild steel for rugged, long-lasting industrial floor weighing.',
    capacity: '500 kg – 10,000 kg',
    accuracy: 'OIML Class III Certified',
    specs: [
      'Reinforced chequered or smooth deck plate (1.2m × 1.2m up to 2m × 3m)',
      '4 × IP67/IP68 hermetically sealed alloy or stainless steel shear-beam load cells',
      'Shock-resistant overload protection and heavy-duty adjustable leveling feet',
      'RS232 / USB / Ethernet connectivity for ERP & warehouse logging',
    ],
    applications: 'Manufacturing plants, logistics warehouses, mining supply yards, and freight terminals.',
  },
  {
    id: 'price-computing-scale',
    title: 'Price Computing Scale',
    category: 'retail',
    categoryLabel: 'Retail',
    image: '/assets/img/price-scale.jpg',
    icon: '/assets/img/icon-2.png',
    shortDesc:
      'Price Computing Scale – High-speed accuracy, dual customer/operator displays & thermal receipt/label printing for retail.',
    capacity: '15 kg / 30 kg Dual-Interval',
    accuracy: '2 g / 5 g Trade Approved',
    specs: [
      'Dual bright LCD/LED displays (Operator & Customer facing)',
      'Built-in rechargeable battery offering up to 100 hours continuous operation',
      'Stainless steel hygienic platter with splash-proof membrane keypad',
      'Direct PLU memory keys & POS barcode scanner/cash drawer integration',
    ],
    applications: 'Supermarkets, butcheries, fresh produce markets, bakeries, and delicatessens.',
  },
  {
    id: 'steel-concrete-weighbridge',
    title: 'Weighbridge Systems',
    category: 'weighbridges',
    categoryLabel: 'Weighbridges',
    image: '/assets/img/weigh-bridge.png',
    icon: '/assets/img/icon-3.png',
    shortDesc:
      'Weighbridge – Precision truck, mining & heavy vehicle axle and full-deck weighing systems up to 120 tons.',
    capacity: '30 Tons – 120 Tons',
    accuracy: 'ZABS & Legal-for-Trade Certified',
    specs: [
      'Pit-mounted or surface-mounted modular steel & composite concrete decks (9m to 24m)',
      'Digital IP68 compression canister load cells with anti-lightning surge protection',
      'Automated ANPR camera, boom barrier, traffic light & unmanned terminal options',
      'Comprehensive weighbridge ticket & fleet management software suite',
    ],
    applications: 'Mining haulage, cross-border logistics, grain depots, quarries, and toll stations.',
  },
  {
    id: 'agricultural-scales',
    title: 'Agricultural Scales',
    category: 'agric',
    categoryLabel: 'Agric Scales',
    image: '/assets/img/agric-3-point.jpg',
    icon: '/assets/img/icon-4.png',
    shortDesc:
      'Portable farm scales, 3-point linkage tractor scales, livestock crushes, and grain bagging scales for farm produce.',
    capacity: '300 kg – 5,000 kg',
    accuracy: 'Dynamic Animal-Hold Averaging',
    specs: [
      'Heavy-duty galvanized steel cages and weatherproof load bars for cattle & livestock',
      'Smart dynamic animal-weighing algorithm locks stable weight even with movement',
      'Solar and internal battery power options for remote off-grid farm operations',
      'RFID ear-tag reader compatibility and herd weight tracking export',
    ],
    applications: 'Commercial farms, livestock ranches, grain milling cooperatives, and tobacco/cotton depots.',
  },
  {
    id: 'hygienic-bench-scale',
    title: 'Hygienic Basic Bench Scale',
    category: 'industrial',
    categoryLabel: 'Industrial Products',
    image: '/assets/img/Hygienic-Basic-Bench-Scale.jpg',
    icon: '/assets/img/icon-4.png',
    shortDesc:
      'Stainless-steel washdown weighing scale – tough and adaptable for dry, wet, food-grade, and chemical environments.',
    capacity: '6 kg – 300 kg',
    accuracy: 'IP68 / IP69K Washdown Rated',
    specs: [
      'Full AISI 304 / 316 food-grade stainless steel frame and removable platter',
      'High-contrast backlit display with check-weighing (Under / OK / Over) LED annunciators',
      'Hygienic easy-clean open design preventing bacterial buildup',
      'Parts counting, percentage weighing, and check-weighing modes built in',
    ],
    applications: 'Food & beverage processing, pharmaceuticals, chemical batching, and dairy plants.',
  },
];

export const PRODUCTS_CATALOG = [
  {
    id: 'industrial-products',
    number: '01',
    title: 'Industrial Products',
    category: 'industrial',
    categoryLabel: 'Industrial Products',
    modelCode: 'GWE-IND-SERIES',
    image: '/assets/img/industrial-scales.png',
    gallery: [
      '/assets/img/industrial-scales.png',
      '/assets/img/heavy-duty-scale.png',
      '/assets/img/Hygienic-Basic-Bench-Scale.jpg',
      '/assets/img/counter-scale2-1.png',
      '/assets/img/web-4.jpg',
    ],
    icon: '/assets/img/icon-2.png',
    shortDesc: 'Heavy-Duty Weighing for Manufacturing & Warehousing Efficiency',
    description:
      'Engineered for demanding factories, mines, and distribution centers across Zambia. Our industrial line includes floor platform scales, pallet truck scales, crane hanging scales, and stainless-steel washdown bench scales.',
    longDescription:
      'Global Weighing Equipments Ltd supplies rugged, high-precision industrial scales engineered to survive harsh Zambian factory, warehouse, and mining environments. From compact 6 kg IP68 washdown bench scales for food processing to 10,000 kg low-profile chequered floor platforms and 20-ton overhead crane scales, every unit is calibrated with certified test weights and backed by local spare parts.',
    capacity: '6 kg – 20,000 kg',
    certification: 'ZABS & OIML Class III Certified',
    warranty: '24 Months Manufacturer & Local Service Warranty',
    features: [
      'Heavy-duty platform, bench, pallet beam, and overhead crane scales',
      'IP67 / IP68 dust and water protection for harsh industrial environments',
      'High-overload shock resistance for forklift and heavy pallet loading',
      'Seamless RS232, RS485, Ethernet & wireless data output to ERP systems',
      'AISI 304/316 food-grade stainless steel options for wet washdown areas',
      'Built-in rechargeable battery & AC mains dual power operation',
    ],
    technicalSpecs: [
      { label: 'Model Series', value: 'GWE-IND Floor / Bench / Crane Series' },
      { label: 'Rated Capacity Options', value: '6 kg, 30 kg, 150 kg, 600 kg, 1.5T, 3T, 5T, 10T, 20T' },
      { label: 'Readability (Division d)', value: '1 g – 5 kg (dependent on capacity)' },
      { label: 'Accuracy Class', value: 'OIML R76 Class III / ZABS Legal-for-Trade' },
      { label: 'Platform Dimensions', value: '300×400 mm (Bench) up to 2000×3000 mm (Floor Platform)' },
      { label: 'Construction Material', value: 'Powder-Coated Mild Steel or AISI 304/316 Stainless Steel' },
      { label: 'Load Cell Protection', value: '4 × IP67 / IP68 Shear-Beam or Single-Point Load Cells' },
      { label: 'Safe Overload Limit', value: '150% of Full Scale (Ultimate Overload 300%)' },
      { label: 'Display Indicator', value: '6-Digit High-Contrast Backlit LCD / Bright Red LED' },
      { label: 'Communication Ports', value: 'RS232, RS485, USB, Optional Wi-Fi / Ethernet TCP/IP' },
      { label: 'Power Supply', value: '110–240V AC Mains + 6V/4Ah Rechargeable Lead-Acid Battery (60+ hrs)' },
      { label: 'Operating Temperature', value: '-10°C to +45°C (85% RH Non-Condensing)' },
    ],
    applications: [
      'Manufacturing & Packaging Lines',
      'Freight, Courier & Logistics Warehouses',
      'Food, Beverage & Meat Processing Plants',
      'Mining Stores, Foundries & Scrap Metal Yards',
    ],
  },
  {
    id: 'weighbridges',
    number: '02',
    title: 'Weighbridges',
    category: 'weighbridges',
    categoryLabel: 'Weighbridges',
    modelCode: 'GWE-WB-30120T',
    image: '/assets/img/weighbridges.jpg',
    gallery: [
      '/assets/img/weighbridges.jpg',
      '/assets/img/weigh-bridge.png',
      '/assets/img/project1.jpg',
      '/assets/img/project2.jpg',
      '/assets/img/weighbridge-extension.jpg',
      '/assets/img/Gedge-Application-Axle-weighing.jpg',
    ],
    icon: '/assets/img/icon-3.png',
    shortDesc: 'Accurate Vehicle Weighing Solutions for Logistics & Transport',
    description:
      'Complete pit-mounted, surface-mounted, and portable axle weighbridge systems designed for high-volume truck fleets, mining operations, and logistics hubs.',
    longDescription:
      'Our heavy-duty steel and composite concrete weighbridges are built for continuous multi-axle truck and mining haulage traffic across Zambia and the SADC corridor. Available in pit-mounted (flush with road level), surface-mounted (with concrete approach ramps), and dynamic axle-weighing configurations. We handle the entire project turnkey: civil foundation engineering, bridge fabrication, digital load cell wiring, surge protection, software integration, and 20-ton certified test-weight ZABS verification.',
    capacity: '30 Tons – 120 Tons (9m – 24m)',
    certification: 'Legal-for-Trade & ZABS Verified',
    warranty: '5 Years Deck Structural Warranty / 2 Years Electronics',
    features: [
      'Modular heavy-duty I-beam / U-beam steel and concrete deck constructions',
      'Digital IP68/IP69K stainless-steel compression load cells with anti-rotation cups',
      'Multi-stage lightning and power surge protection for Zambian rainy seasons',
      'Turnkey civil foundation works, approach ramps, drainage, and operator kiosks',
      'Weighbridge management software with ANPR camera, boom barrier & ERP sync',
      'Weighbridge extensions and mechanical-to-electronic conversion support',
    ],
    technicalSpecs: [
      { label: 'Model Series', value: 'GWE-WB Modular Pit & Surface Weighbridge' },
      { label: 'Standard Capacities', value: '30T, 40T, 60T, 80T, 100T, 120T' },
      { label: 'Deck Lengths & Widths', value: '9m, 12m, 15m, 18m, 22m, 24m × 3.0m / 3.5m Width' },
      { label: 'Scale Division (d / e)', value: '10 kg / 20 kg / 50 kg (OIML Class III)' },
      { label: 'Mount Configurations', value: 'Surface-Mounted (Ramp), Pit-Mounted (Flush), Portable Axle Pad' },
      { label: 'Deck Structure', value: 'Sandblasted Structural Steel (10–12mm Deck Plate) or Composite Concrete' },
      { label: 'Load Cells', value: '6 to 10 × 30T/40T IP68 Stainless Steel Digital Canister Load Cells' },
      { label: 'Junction Box & Cabling', value: 'IP68 Surge-Protected Stainless Junction Box + Armored Anti-Rodent Cable' },
      { label: 'Indicator & Software', value: 'Touchscreen Weight Terminal + GWE TruckWeigh SQL Management Suite' },
      { label: 'Automation Peripherals', value: 'External Scoreboard Display, Traffic Lights, Boom Barriers, IP Cameras' },
      { label: 'Power & Backup', value: '230V AC with Online UPS & Solar Inverter Backup Compatibility' },
      { label: 'Calibration Standard', value: 'Verified on Site with GWE 20-Ton Certified Test Weights' },
    ],
    applications: [
      'Copperbelt & North-Western Mining Haulage',
      'Cross-Border Freight & Logistics Terminals',
      'FRA / Commercial Grain Silos & Agricultural Depots',
      'Quarries, Cement Plants & Construction Aggregates',
    ],
  },
  {
    id: 'retail-weighing',
    number: '03',
    title: 'Retail',
    category: 'retail',
    categoryLabel: 'Retail',
    modelCode: 'GWE-RTL-POS',
    image: '/assets/img/Ariva-S_3_632x632.jpg',
    gallery: [
      '/assets/img/Ariva-S_3_632x632.jpg',
      '/assets/img/price-scale.jpg',
      '/assets/img/checkout-scale.png',
      '/assets/img/cashier-using-weighing-machine-store.jpg',
      '/assets/img/equip2-removebg-preview.png',
    ],
    icon: '/assets/img/worldwide-shipping.png',
    shortDesc: 'Smart Weighing, Scanning & POS Integration for Retail Businesses',
    description:
      'Boost checkout speed and inventory accuracy with our commercial price computing scales, barcode label printing scales, and POS scanner-scale integrations.',
    longDescription:
      'Designed for supermarkets, butcheries, bakeries, and fresh produce retailers, our retail weighing range combines fast settling times with rock-solid trade accuracy. We supply standalone tabletop price-computing scales with long-lasting battery backup, networkable barcode label-printing scales for deli counters, and flush-mounted POS checkout scales (including Datalogic / Ariva-S compatible units) that integrate directly into retail point-of-sale software.',
    capacity: '6 kg / 15 kg / 30 kg',
    certification: 'Trade Approved Retail Class III',
    warranty: '12 Months Full Replacement & Calibration Warranty',
    features: [
      'Checkout POS scanner-scales and countertop price-computing scales',
      'Integrated thermal barcode label & receipt printers for butchery and produce',
      'Dual operator and customer high-visibility pole or flush LCD/LED displays',
      'Direct USB / RS232 / Ethernet connection to leading supermarket POS software',
      'Up to 100 hours rechargeable battery backup for uninterrupted trading',
      'Removable food-grade stainless steel platters for effortless daily cleaning',
    ],
    technicalSpecs: [
      { label: 'Model Series', value: 'GWE-RTL / Ariva-S POS & Price Computing Series' },
      { label: 'Capacity & Dual-Interval', value: '6/15 kg (e=2/5g) or 15/30 kg (e=5/10g)' },
      { label: 'Accuracy Certification', value: 'OIML R76 Class III / ZABS Legal-for-Trade Retail' },
      { label: 'Display Type', value: 'Dual-Sided 3-Window Backlit LCD or Bright LED (Weight, Unit Price, Total)' },
      { label: 'PLU Memory Keys', value: 'Up to 4,000 PLUs with 40–72 Direct Quick-Access Tactile Keys' },
      { label: 'Printer Options', value: 'High-Speed Thermal Label & Receipt Printer (58mm width, 90mm/s)' },
      { label: 'Platter Size', value: '330 × 240 mm Food-Grade Brushed AISI 304 Stainless Steel' },
      { label: 'POS Connectivity', value: 'USB HID/COM, RS232, RJ11 Cash Drawer, Ethernet TCP/IP, Wi-Fi' },
      { label: 'Supported POS Protocols', value: 'Datalogic, NCR, Magellan, CAS, Dibal & Standard ECR Protocols' },
      { label: 'Battery Autonomy', value: 'Internal 6V/4Ah Rechargeable Battery (70–100 Hours per Charge)' },
      { label: 'Operating Environment', value: '0°C to +40°C, Splash-Proof Membrane Keypad Cover' },
    ],
    applications: [
      'Supermarket Checkout Lanes & POS Counters',
      'Butcheries, Meat Counters & Fishmongers',
      'Fresh Fruit, Vegetable & Bulk Foods Markets',
      'Bakeries, Confectioneries & Delicatessens',
    ],
  },
  {
    id: 'instrumentation',
    number: '04',
    title: 'Instrumentation',
    category: 'instrumentation',
    categoryLabel: 'Instrumentation',
    modelCode: 'GWE-INST-PRO',
    image: '/assets/img/Magnetic-Flow-Meter-for-Slurry.png',
    gallery: [
      '/assets/img/Magnetic-Flow-Meter-for-Slurry.png',
      '/assets/img/digital.jpg',
      '/assets/img/dgt20.jpg',
      '/assets/img/project5.jpg',
    ],
    icon: '/assets/img/icon-4.png',
    shortDesc: 'Precision Digital Indicators, Load Cells, Transmitters & Flow Meters',
    description:
      'High-accuracy digital weight indicators, analog & digital load cells, junction boxes, slurry flow meters, and PLC transmitters for industrial process control and equipment upgrades.',
    longDescription:
      'Whether you are upgrading an existing weighbridge from analog to digital, replacing damaged load cells, or instrumenting a mining concentrator slurry pipeline, Global Weighing Equipments Ltd stocks certified industrial instrumentation. Our portfolio includes Dini Argeo / Laurel / GWE digital weight indicators, shear-beam and compression canister load cells, electromagnetic slurry flow meters, surge-protected junction boxes, and DIN-rail PLC weight transmitters.',
    capacity: 'Custom Multi-Channel & Process Ranges',
    certification: 'ISO / OIML R60 & IP68/IP69K Components',
    warranty: '24 Months Industrial Component Warranty',
    features: [
      'DGT / DFW digital weight indicators and multi-function batch controllers',
      'OIML C3/C4 compression, shear-beam, S-type, and single-point load cells',
      'Heavy-duty electromagnetic slurry flow meters with PTFE/polyurethane liners',
      'Modbus RTU/TCP, Profibus, Profinet, CANopen, and 4–20mA / 0–10V PLC outputs',
      'Surge-arrested stainless steel summing junction boxes and armored load cell cables',
      'Plug-and-play compatibility for mechanical-to-electronic scale retrofits',
    ],
    technicalSpecs: [
      { label: 'Product Scope', value: 'Digital Indicators, Load Cells, Slurry Flow Meters & Transmitters' },
      { label: 'A/D Conversion Rate', value: '24-Bit Sigma-Delta, up to 2,400 Conversions / Second' },
      { label: 'Load Cell Accuracy', value: 'OIML R60 Class C3 / C4 / C6 (3000 to 6000 Divisions)' },
      { label: 'Load Cell Capacities', value: '5 kg Single-Point up to 50,000 kg Compression Canisters' },
      { label: 'Ingress Protection', value: 'IP65 Panel Mount / IP68 & IP69K Hermetically Welded Stainless Steel' },
      { label: 'Flow Meter Pipe Sizes', value: 'DN15 to DN600 Flange-Mount Electromagnetic Slurry Flow Meters' },
      { label: 'Flow Meter Liner & Electrodes', value: 'Abrasion-Resistant Polyurethane / PTFE Liner; Hastelloy / Tungsten Carbide Electrodes' },
      { label: 'Fieldbus & PLC Interfaces', value: 'RS485 Modbus RTU, Ethernet TCP/IP, Profibus DP, Profinet, 4–20mA' },
      { label: 'Relay & Digital I/O', value: 'Up to 4 Opto-Isolated Inputs & 6 Programmable Setpoint Relay Outputs' },
      { label: 'Ex / Hazardous Area', value: 'ATEX / IECEx Intrinsic Safety Barrier Options Available' },
    ],
    applications: [
      'Mining Slurry Pipelines & Acid Dosing Plants',
      'Weighbridge Analog-to-Digital Load Cell Upgrades',
      'OEM Scale Manufacturing & Mechanical Scale Retrofits',
      'SCADA / PLC Control Cabinet Weight Integration',
    ],
  },
  {
    id: 'agric-scales',
    number: '05',
    title: 'Agric Scales',
    category: 'agric',
    categoryLabel: 'Agric Scales',
    modelCode: 'GWE-AGR-LIVESTOCK',
    image: '/assets/img/agric-scale.png',
    gallery: [
      '/assets/img/agric-scale.png',
      '/assets/img/agric-3-point.jpg',
      '/assets/img/equip1-removebg-preview.png',
    ],
    icon: '/assets/img/icon-3.png',
    shortDesc: 'Reliable Weighing Solutions for Livestock, Grains & Farm Produce',
    description:
      'Purpose-built agricultural scales built to withstand outdoor farm conditions—covering cattle crush scales, small-livestock cages, 3-point tractor linkage scales, and grain depot platform scales.',
    longDescription:
      'Zambia’s commercial farmers, ranchers, and agricultural cooperatives rely on accurate weight tracking to optimize livestock feed conversion, dose veterinary medicines accurately, and trade grain crops fairly. Our agricultural range features heavy-duty galvanized cattle crushes, portable load bars that slide under existing timber or steel chutes, 3-point tractor linkage scales for fertilizer spreaders, and high-speed grain bagging scales.',
    capacity: '150 kg – 5,000 kg',
    certification: 'Weatherproof IP67 & Field Calibrated',
    warranty: '24 Months Rugged Farm Warranty',
    features: [
      'Heavy-duty livestock weigh beams and hot-dip galvanized animal crushes',
      'Smart dynamic motion-filtering algorithm locks accurate weight on moving cattle',
      '3-point tractor linkage & spreader weighing frames for precision farming',
      'Portable rechargeable battery and solar-ready operation for remote bush kraals',
      'Bluetooth / RS232 EID RFID ear-tag reader integration and CSV herd export',
      'Non-slip rubberized or chequered deck flooring for animal safety',
    ],
    technicalSpecs: [
      { label: 'Model Series', value: 'GWE-AGR Livestock Crush, Load Bar & Tractor Series' },
      { label: 'Rated Capacities', value: '300 kg (Small Livestock), 1,500 kg / 2,000 kg / 3,000 kg (Cattle Crush), 5,000 kg (Load Bars)' },
      { label: 'Resolution (Division)', value: '0.1 kg / 0.2 kg / 0.5 kg / 1 kg Multi-Range' },
      { label: 'Animal Weighing Mode', value: '3-Stage Dynamic Motion Averaging with Auto-Hold & Auto-Zero' },
      { label: 'Crush / Cage Material', value: 'Heavy-Gauge Hot-Dip Galvanized Tubular Steel with Sliding Gates' },
      { label: 'Load Bar Cable', value: '6m polyurethane steel-braided chew-resistant cable with IP68 connectors' },
      { label: 'Indicator Enclosure', value: 'High-Impact ABS / Stainless IP67 Weatherproof Case with Sun Visor' },
      { label: 'Data & Herd Logging', value: 'Internal Memory for 10,000 Weighings + USB / Bluetooth Export to Excel' },
      { label: 'RFID / EID Compatibility', value: 'Supports ISO 11784/11785 HDX & FDX-B Electronic Ear Tag Wands' },
      { label: 'Power Options', value: '12V Tractor Battery, Internal Rechargeable Battery (80 hrs), or 20W Solar Kit' },
    ],
    applications: [
      'Beef & Dairy Cattle Ranches (Herd Weight Gain & Sale Yards)',
      'Pig, Goat & Sheep Commercial Livestock Farms',
      'Maize, Soya, Wheat & Tobacco Depot Bagging',
      'Precision Fertilizer Spreading & Tractor Implement Weighing',
    ],
  },
  {
    id: 'process-weighing',
    number: '06',
    title: 'Process Weighing',
    category: 'process',
    categoryLabel: 'Process Weighing',
    modelCode: 'GWE-PROC-AUTO',
    image: '/assets/img/dgt20.jpg',
    gallery: [
      '/assets/img/dgt20.jpg',
      '/assets/img/Magnetic-Flow-Meter-for-Slurry.png',
      '/assets/img/group-images-1.png',
      '/assets/img/engineer-consultancy.png',
    ],
    icon: '/assets/img/icon-2.png',
    shortDesc: 'Seamless Weight Monitoring & Control for Industrial Processes',
    description:
      'Automated tank, hopper, silo, and conveyor belt weighing systems engineered for real-time recipe batching, level monitoring, and continuous material throughput tracking.',
    longDescription:
      'Turn any storage silo, mixing reactor, hopper, or conveyor belt into an automated precision gravimetric metering system. Our process weighing solutions combine high-capacity vessel weigh modules (with built-in lift-off, seismic, and thermal expansion protection) with high-speed DGT20 / DIN-rail multi-channel weight controllers for automated recipe dosing, drum filling, bag check-weighing, and continuous belt tonnage totalization.',
    capacity: '100 kg – 500+ Tons per Silo',
    certification: 'Industrial Automation & SCADA Certified',
    warranty: '24 Months Process System Warranty',
    features: [
      'Silo, tank, and hopper weigh modules with anti-tip and thermal expansion mounts',
      'Automated multi-ingredient recipe batching, dosing, and drum/bag filling controllers',
      'High-speed DIN-rail and panel-mount weight transmitters for SCADA & PLC cabinets',
      'Conveyor belt scales and loss-in-weight feeder integrators for continuous flow',
      'Real-time batch reporting, SQL database logging, and cloud telemetry options',
      'On-site engineering design, mechanical installation, and loop commissioning',
    ],
    technicalSpecs: [
      { label: 'Controller Series', value: 'GWE-DGT20 / DGT4 / DFW Process & Batching Controllers' },
      { label: 'Vessel Capacity Range', value: '100 kg Hoppers up to 500,000 kg (500T) Multi-Leg Storage Silos' },
      { label: 'Weigh Module Types', value: 'Self-Centering Rocker Pin, Shear-Beam & Double-Ended Shear Beam Mounts' },
      { label: 'Structural Safety', value: 'Integrated Anti-Lift-Off Bolts, Horizontal Stay Rods & Jacking Bolts' },
      { label: 'Sampling & Update Speed', value: 'Up to 1,000 Hz Internal Sampling / 200 Hz Fieldbus PLC Update Rate' },
      { label: 'Batching Modes', value: 'Multi-Component Charge (Gain-in-Weight), Discharge (Loss-in-Weight), Fast/Slow Dribble' },
      { label: 'Control I/O', value: '6 Relay Outputs / 4 Digital Inputs for Pneumatic Valves, Augers & Vibrators' },
      { label: 'Industrial Protocols', value: 'Modbus RTU/TCP, Profinet, Profibus DP, EtherNet/IP, Analog 4–20mA / 0–10V' },
      { label: 'Enclosure Rating', value: 'IP65 Stainless Front Panel or IP67 Stainless Wall/Field Cabinet' },
      { label: 'Calibration Method', value: 'Dead-Weight, Material Substitution, or Theoretical mV/V Calibration without Emptying Silo' },
    ],
    applications: [
      'Stockfeed, Maize Milling & Grain Silo Inventory Monitoring',
      'Cement, Lime & Chemical Batch Mixing Plants',
      'Beverage, Dairy & Edible Oil Tank Level Gravimetrics',
      'Mining Conveyor Belt Tonnage & Crusher Throughput Tracking',
    ],
  },,
{
  "id": "jadever-jwi-700s-solar-energy-indicator",
  "title": "Jadever JWI-700S Solar Energy Weighing Indicator",
  "modelCode": "GWE-JWI-700S",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "Up to 4 x 350 Ohm Load Cells",
  "certification": "CE Certified",
  "warranty": "24 Months Warranty",
  "image": "/assets/img/products/jwi-700s-solar-indicator.png",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/jwi-700s-solar-indicator.png"
  ],
  "shortDesc": "Eco-friendly solar-powered weighing indicator with 4 high-efficiency solar panels, 30mm green LED-backlit LCD, and 300-hour Li-ion battery life.",
  "description": "The Jadever JWI-700S Solar Energy Indicator is engineered for outdoor markets, farms, warehouses, and remote weighing stations where grid power is unavailable or unreliable. Powered by 4 integrated solar panels (200mA charging), a 2000mA Li-ion battery, or 6V/300mA adapter, it delivers up to 300 hours of continuous operation on a single charge and supports zero, tare, simple counting, accumulation, net/gross weight, and checkweighing.",
  "features": [
    "Solar Powered",
    "300h Battery",
    "1/15000 Resolution",
    "Checkweighing",
    "4x350 Ohm Load Cells"
  ],
  "technicalSpecs": [
    {
      "label": "Model",
      "value": "JWI-700S"
    },
    {
      "label": "Resolution",
      "value": "1/15,000"
    },
    {
      "label": "Weighing Units",
      "value": "kg, g, lb.oz, pcs"
    },
    {
      "label": "Display",
      "value": "6 digits, 30mm digit height, LCD with green LED backlight"
    },
    {
      "label": "Dimensions",
      "value": "274 x 170 x 117 mm"
    },
    {
      "label": "Weight",
      "value": "Net: 0.8 kg | Gross: 1.9 kg"
    },
    {
      "label": "Power Supply",
      "value": "Solar energy (4 panels, 200mA) + 2000mA Li-ion battery + 6V/300mA adapter"
    },
    {
      "label": "Load Cell Excitation",
      "value": "DC 3.3V, up to 4 x 350 ohm load cells"
    },
    {
      "label": "Certification",
      "value": "CE"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "mechatronic-qa-qal-series-indicator",
  "title": "Mechatronic QA & QAL Series Weighing Indicator",
  "modelCode": "GWE-QA-QAL",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "Up to 8 x 710 Ohm Load Cells",
  "certification": "ZABS & OIML Class III Ready",
  "warranty": "24 Months Warranty",
  "image": "/assets/img/products/qa-qal-indicator.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/qa-qal-indicator.jpg"
  ],
  "shortDesc": "High-accuracy 1/40,000 A/D weighing indicator with animal weighing, parts counting, checkweighing, accumulation, RS232C interface, and rechargeable battery.",
  "description": "The Mechatronic QA & QAL Series Indicators feature high Sigma-Delta A/D conversion technology with 1/40,000 readability, selectable LED/LCD backlight modes, zero-tracking setup, and RS232C serial communication (1200–19200 bps). Supports animal weighing, parts counting, weight checking, accumulation, weight hold, and preset tare.",
  "features": [
    "1/40000 Readability",
    "RS232C",
    "Animal Weighing",
    "Parts Counting",
    "Rechargeable Battery"
  ],
  "technicalSpecs": [
    {
      "label": "Models",
      "value": "QA / QAL"
    },
    {
      "label": "A/D Conversion",
      "value": "Sigma-Delta A/D, readability 1/40,000"
    },
    {
      "label": "Functions",
      "value": "Animal weighing, Parts counting, Weight checking, Accumulating, Weight hold, Preset tare"
    },
    {
      "label": "Units",
      "value": "kg, lb, two customized units"
    },
    {
      "label": "Display",
      "value": "6-bit 1\" LCD (21 status indications) or 6-bit 1\" LED (9 lights)"
    },
    {
      "label": "Interface",
      "value": "RS232C (1200 / 2400 / 4800 / 9600 / 19200 bps)"
    },
    {
      "label": "Power Supply",
      "value": "AC 220~240V 50/60Hz + built-in 6V 1.3Ah / 4Ah rechargeable battery"
    },
    {
      "label": "Load Cell Excitation",
      "value": "5V / Max 150mA (up to 4 x 350 ohm or 8 x 710 ohm)"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "lps-heavy-duty-low-profile-platform-scale",
  "title": "LPS / Xudong & Mechatronic Heavy Duty Low Profile Platform Scale",
  "modelCode": "GWE-LPS-6000",
  "category": "industrial",
  "categoryLabel": "Industrial Products",
  "capacity": "600 kg – 6,000 kg",
  "certification": "ZABS Legal-for-Trade Ready",
  "warranty": "24 Months Warranty",
  "image": "/assets/img/products/lps-low-profile-platform.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/lps-low-profile-platform.jpg"
  ],
  "shortDesc": "Heavy-duty checker-plate low-profile floor platform scale (100–120mm height) in capacities from 600 kg to 6,000 kg with electroplated, painted, or powder-coated finish.",
  "description": "Built for warehouses, mines, and industrial dispatch bays, the Model LPS (Xudong & Mechatronic Series) Low Profile Platform Scale combines a 100mm–120mm deck height with rugged checker-plate steel construction. Available in four standard deck sizes (80x80cm, 100x100cm, 120x120cm, and 150x150cm) and capacities from 600 kg x 0.2 kg up to 6,000 kg x 2 kg, with optional access ramps.",
  "features": [
    "600kg-6000kg",
    "Low Profile 100-120mm",
    "Checker Plate",
    "Heavy Duty",
    "Optional Ramps"
  ],
  "technicalSpecs": [
    {
      "label": "Series",
      "value": "Model LPS (Xudong & Mechatronic Series)"
    },
    {
      "label": "Capacities",
      "value": "600kg x 0.2kg | 1500kg x 0.5kg | 3000kg x 1kg | 6000kg x 2kg"
    },
    {
      "label": "Max Deck Height",
      "value": "100mm – 120mm"
    },
    {
      "label": "Standard Platform Sizes",
      "value": "80x80cm, 100x100cm, 120x120cm, 150x150cm (x 10cm height)"
    },
    {
      "label": "Construction",
      "value": "Electroplated, Painted & Powder Coated Steel"
    },
    {
      "label": "Options",
      "value": "Heavy-duty access ramps available"
    }
  ],
  "applications": [
    "Industrial Products & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "ultra-slim-trolley-scale-40mm",
  "title": "Ultra Slim Trolley Scale (40mm Profile)",
  "modelCode": "GWE-US-1500",
  "category": "industrial",
  "categoryLabel": "Industrial Products",
  "capacity": "300 kg – 1,500 kg",
  "certification": "ZABS Legal-for-Trade Ready",
  "warranty": "24 Months Warranty",
  "image": "/assets/img/products/ultra-slim-trolley-scale.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/ultra-slim-trolley-scale.jpg"
  ],
  "shortDesc": "Ultra-low 40mm height drive-on trolley scale (1m x 1.2m) for effortless pallet truck, sack trolley, and roll-cage weighing.",
  "description": "Designed with an ultra-slim 40mm deck profile and integrated sloped edges, the Ultra Slim Trolley Scale eliminates heavy lifting and pit excavation. Ideal for roll cages, drum trolleys, and pallet jacks in capacities of 300 kg x 0.1 kg, 600 kg x 0.2 kg, and 1,500 kg x 0.5 kg.",
  "features": [
    "40mm Ultra Slim",
    "Trolley Scale",
    "300kg-1500kg",
    "1m x 1.2m",
    "Drive-On"
  ],
  "technicalSpecs": [
    {
      "label": "Model",
      "value": "ULTRA SLIM Trolley Scale"
    },
    {
      "label": "Max Height",
      "value": "40mm"
    },
    {
      "label": "Dimensions",
      "value": "1.0m x 1.2m"
    },
    {
      "label": "Capacities",
      "value": "300kg x 0.1kg | 600kg x 0.2kg | 1500kg x 0.5kg"
    }
  ],
  "applications": [
    "Industrial Products & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "sl-series-all-purpose-platform-scale",
  "title": "SL Series All-Purpose Heavy Duty Platform Scale",
  "modelCode": "GWE-SL-1500",
  "category": "industrial",
  "categoryLabel": "Industrial Products",
  "capacity": "300 kg – 1,500 kg (Custom up to 3m x 3m)",
  "certification": "ZABS Legal-for-Trade Ready",
  "warranty": "24 Months Warranty",
  "image": "/assets/img/products/sl-series-platform-scale.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/sl-series-platform-scale.jpg"
  ],
  "shortDesc": "All-purpose structural steel platform scale (200mm height) with custom platform sizes up to 3m x 3m and optional ramps.",
  "description": "The SL Series All-Purpose Platform Scale offers rugged structural I-beam framing and 200mm platform clearance for demanding industrial, mining, and agricultural bulk weighing. Available in standard 800x800mm and 1m x 1m sizes or custom-fabricated up to 3m x 3m to customer specifications.",
  "features": [
    "SL Series",
    "Custom Sizes up to 3m x 3m",
    "300kg-1500kg",
    "Structural Steel"
  ],
  "technicalSpecs": [
    {
      "label": "Model",
      "value": "SL Series All-Purpose Platform Scale"
    },
    {
      "label": "Max Height",
      "value": "200mm"
    },
    {
      "label": "Standard Dimensions",
      "value": "800mm x 800mm & 1m x 1m (Custom up to 3m x 3m)"
    },
    {
      "label": "Capacities",
      "value": "300kg x 0.1kg | 600kg x 0.2kg | 1500kg x 0.5kg"
    },
    {
      "label": "Options",
      "value": "Optional Ramps & Custom Dimensions"
    }
  ],
  "applications": [
    "Industrial Products & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "brecknell-s133-oiml-bench-scale",
  "title": "Brecknell S133 OIML Approved Bench Scale",
  "modelCode": "GWE-S133-300",
  "category": "industrial",
  "categoryLabel": "Industrial Products",
  "capacity": "60 kg / 150 kg / 300 kg",
  "certification": "OIML R76 & EC Type Approved (UK2863)",
  "warranty": "24 Months Warranty",
  "image": "/assets/img/products/s133-bench-scale.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/s133-bench-scale.jpg"
  ],
  "shortDesc": "OIML R76 trade-approved bench scale with 520x420mm stainless steel shroud, 52mm LCD display, checkweighing LEDs, totalizer, and 20-hour rechargeable battery.",
  "description": "The Brecknell S133 Bench Scale combines a heavy-duty 520x420mm die-cast aluminium base and stainless steel platter with a 150-degree tiltable ABS indicator on a 660mm stainless column. Features 52mm (2\") 7-segment backlit LCD, audible & visual Over/Under/Accept checkweighing, weight accumulation/totalizer, optional RS-232, and 20 hours of continuous rechargeable battery runtime.",
  "features": [
    "OIML R76 Approved",
    "Checkweighing",
    "RS-232 Option",
    "20h Battery",
    "60-300kg"
  ],
  "technicalSpecs": [
    {
      "label": "Model",
      "value": "S133 Bench Scale (AWT35-500556)"
    },
    {
      "label": "Capacities (Approved)",
      "value": "60kg x 0.02kg | 150kg x 0.05kg | 300kg x 0.1kg (3000d OIML)"
    },
    {
      "label": "Capacities (Unapproved)",
      "value": "60kg x 0.01kg | 150kg x 0.02kg | 300kg x 0.05kg (6000d)"
    },
    {
      "label": "Base & Platter",
      "value": "520 x 420 mm die-cast aluminium base with stainless steel shroud"
    },
    {
      "label": "Column & Indicator",
      "value": "660 mm stainless column, 150 deg tiltable ABS indicator"
    },
    {
      "label": "Display",
      "value": "52 mm / 2\" high 7-segment backlit LCD + Over/Under/Accept LEDs"
    },
    {
      "label": "Power & Battery",
      "value": "120/220VAC 9VDC 800mA adapter + 6VDC rechargeable battery (~20h runtime)"
    },
    {
      "label": "Approvals",
      "value": "EC Type UK2863 | OIML R76/1992-GB1-09.08"
    },
    {
      "label": "Shipping Weight",
      "value": "Net: 13.5 kg | Gross: 16.4 kg (820 x 590 x 250 mm)"
    }
  ],
  "applications": [
    "Industrial Products & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "removable-element-woltman-water-meter",
  "title": "Removable Element Woltman Water Meter",
  "modelCode": "GWE-PI-WLT",
  "category": "process",
  "categoryLabel": "Process Weighing",
  "capacity": "Sizes 50mm – 300mm (PN16)",
  "certification": "ISO4064 Approved (Class 2 R50/R20)",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-woltman-water-meter.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-woltman-water-meter.jpg"
  ],
  "shortDesc": "Bulk water flow totalizer (50mm–300mm) with reed switch pulse output, PN16 (16 Bar) pressure rating, and ISO4064 approval.",
  "description": "Designed for potable water, irrigation, and industrial bulk water monitoring. Features a removable measuring element for easy maintenance, reed switch pulse output, standard T16 (ISO7005-1) flange, R50 Turbine and R20 Paddle variants.",
  "features": [
    "Woltman Meter",
    "ISO4064",
    "PN16",
    "Pulse Output",
    "50-300mm"
  ],
  "technicalSpecs": [
    {
      "label": "Sizes",
      "value": "50mm to 300mm (others available)"
    },
    {
      "label": "Output",
      "value": "Reed switch Pulse"
    },
    {
      "label": "Standard Flange",
      "value": "T16 (ISO7005-1)"
    },
    {
      "label": "Pressure Rating",
      "value": "PN16 (16 Bar)"
    },
    {
      "label": "Accuracy & Class",
      "value": "Class 2 (R50 Turbine / R20 Paddle) | Qt-Qs 2%, Qmin 5%"
    },
    {
      "label": "Approval",
      "value": "ISO4064 Approved (Ex-Stock)"
    }
  ],
  "applications": [
    "Process Weighing & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "multi-jet-vane-wheel-water-meter",
  "title": "Multi-Jet Vane Wheel Water Meter",
  "modelCode": "GWE-PI-MJW",
  "category": "process",
  "categoryLabel": "Process Weighing",
  "capacity": "Sizes 15mm – 50mm (PN16)",
  "certification": "ISO4064 & Class 2 R80 Approved",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-multi-jet-water-meter.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-multi-jet-water-meter.jpg"
  ],
  "shortDesc": "R80 multi-jet vane wheel water meter (15mm–50mm) with threaded tail pieces, PN16 rating, and reed switch pulse output.",
  "description": "Ideal for potable water totalizing and commercial water monitoring, the Multi-Jet Vane Wheel Water Meter provides reliable R80 accuracy with threaded tail-piece connections and a reed switch pulse output.",
  "features": [
    "Multi-Jet",
    "ISO4064",
    "R80",
    "15-50mm",
    "Pulse Output"
  ],
  "technicalSpecs": [
    {
      "label": "Sizes",
      "value": "15mm to 50mm"
    },
    {
      "label": "Connection",
      "value": "Threaded connection with tail pieces"
    },
    {
      "label": "Output",
      "value": "Reed switch Pulse"
    },
    {
      "label": "Pressure Rating",
      "value": "PN16 (16 Bar)"
    },
    {
      "label": "Accuracy & Class",
      "value": "Class 2 R80 & ISO4064 Approved | Qt-Qs 2%, Qmin 5%"
    }
  ],
  "applications": [
    "Process Weighing & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "ultrasonic-battery-operated-water-meter",
  "title": "Ultrasonic Battery Operated Water Meter",
  "modelCode": "GWE-PI-UBW",
  "category": "process",
  "categoryLabel": "Process Weighing",
  "capacity": "Sizes 15mm – 300mm (R250)",
  "certification": "IP68 Submersible | Class 2 R250",
  "warranty": "24 Months Warranty",
  "image": "/assets/img/products/pi-ultrasonic-water-meter.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-ultrasonic-water-meter.jpg"
  ],
  "shortDesc": "No-moving-parts R250 ultrasonic water meter with >8-year battery life, IP68 enclosure, Hall-effect pulse, and optional RS485 Modbus.",
  "description": "Built for ultra-low flow measurement and bulk water totalizing without mechanical wear. Delivers >8 years of battery life, R250 high range ratio, IP68 protection, T16 (ISO7005-1) flange, and Hall-effect pulse with optional RS485 Modbus.",
  "features": [
    "Ultrasonic",
    "IP68",
    ">8yr Battery",
    "R250",
    "RS485 Modbus Optional"
  ],
  "technicalSpecs": [
    {
      "label": "Battery Life",
      "value": "> 8 years"
    },
    {
      "label": "Line Size",
      "value": "15mm to 300mm (others available)"
    },
    {
      "label": "Output",
      "value": "Hall effect Pulse (RS485 Modbus optional)"
    },
    {
      "label": "Flange & Pressure",
      "value": "T16 (ISO7005-1) | PN16 (16 Bar)"
    },
    {
      "label": "Class & Accuracy",
      "value": "Class 2 R250 | Qt-Qs 2%, Qmin 5%"
    },
    {
      "label": "Protection",
      "value": "IP68 enclosure, no moving parts"
    }
  ],
  "applications": [
    "Process Weighing & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "ultrasonic-clampon-flow-meter",
  "title": "Ultrasonic Clamp-On Flow Meter",
  "modelCode": "GWE-PI-UCF",
  "category": "process",
  "categoryLabel": "Process Weighing",
  "capacity": "Pipes 15mm – 6,000mm",
  "certification": "Industrial Non-Intrusive Flow",
  "warranty": "24 Months Warranty",
  "image": "/assets/img/products/pi-ultrasonic-clampon-flow.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-ultrasonic-clampon-flow.jpg"
  ],
  "shortDesc": "Non-intrusive clamp-on ultrasonic flow meter for 15mm–6000mm pipes (water, diesel, oils) with wall-mount AC/DC or handheld battery options.",
  "description": "Measures flow rate, total, reverse flow, and velocity without cutting pipes or interrupting production. Onsite programmable for 15mm to 6000mm pipelines with Pulse, RS485, and 4-20mA outputs.",
  "features": [
    "Clamp-On",
    "Non-Intrusive",
    "15-6000mm",
    "RS485",
    "4-20mA"
  ],
  "technicalSpecs": [
    {
      "label": "Line Sizes",
      "value": "15mm to 6,000mm"
    },
    {
      "label": "Accuracy",
      "value": "1–2%"
    },
    {
      "label": "Outputs (Wall Mount)",
      "value": "Pulse, RS485, 4-20mA"
    },
    {
      "label": "Versions",
      "value": "Wall mount AC/DC powered or Handheld battery version"
    },
    {
      "label": "Fluids",
      "value": "Water, diesel, oils, and other liquids"
    }
  ],
  "applications": [
    "Process Weighing & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "electronic-turbine-flow-meter",
  "title": "Electronic Turbine Flow Meter",
  "modelCode": "GWE-PI-ETF",
  "category": "process",
  "categoryLabel": "Process Weighing",
  "capacity": "Sizes 4mm – 200mm (-20°C to 150°C)",
  "certification": "304/316 Stainless Steel",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-turbine-flow-meter.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-turbine-flow-meter.jpg"
  ],
  "shortDesc": "High-accuracy (1% or 0.5%) inline stainless steel electronic turbine flow meter for water, diesel, and oil with 4-20mA, Pulse, and RS485.",
  "description": "Engineered from 304/316 stainless steel with 2Cr13 turbine rotor for accurate rate and total flow measurement of water, diesel, and industrial oils across -20°C to 150°C.",
  "features": [
    "Turbine Flow",
    "304/316 SS",
    "4-20mA",
    "RS485",
    "Diesel & Oil"
  ],
  "technicalSpecs": [
    {
      "label": "Accuracy",
      "value": "1% (0.5% Optional)"
    },
    {
      "label": "Temperature Range",
      "value": "-20°C to 150°C"
    },
    {
      "label": "Line Size",
      "value": "4mm to 200mm"
    },
    {
      "label": "Outputs",
      "value": "4-20mA, Pulse & RS485"
    },
    {
      "label": "Construction",
      "value": "304 / 316 stainless steel, Turbine 2Cr13"
    }
  ],
  "applications": [
    "Process Weighing & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "electronic-magnetic-flow-meter",
  "title": "Electronic Magnetic Flow Meter (Magmeter)",
  "modelCode": "GWE-PI-EMF",
  "category": "process",
  "categoryLabel": "Process Weighing",
  "capacity": "Sizes 10mm – 600mm (0.5% Accuracy)",
  "certification": "IP65/IP68 Industrial Magmeter",
  "warranty": "24 Months Warranty",
  "image": "/assets/img/products/pi-magnetic-flow-meter.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-magnetic-flow-meter.jpg"
  ],
  "shortDesc": "Inline electromagnetic flow meter (10mm–600mm) with no moving parts, 0.5% accuracy, compact or wall display, and 4-20mA/Pulse/RS485.",
  "description": "High-accuracy electromagnetic flow meter offering obstruction-free measurement of conductive liquids and slurries with various liner materials, compact or remote wall-mount display, and 4-20mA/Pulse/RS485 outputs.",
  "features": [
    "Magmeter",
    "0.5% Accuracy",
    "No Moving Parts",
    "10-600mm",
    "4-20mA"
  ],
  "technicalSpecs": [
    {
      "label": "Accuracy",
      "value": "0.5%"
    },
    {
      "label": "Line Size",
      "value": "10mm to 600mm"
    },
    {
      "label": "Mounting",
      "value": "Compact display or Wall mount available"
    },
    {
      "label": "Outputs",
      "value": "4-20mA, Pulse & RS485"
    },
    {
      "label": "Liner Options",
      "value": "Various liner materials available"
    }
  ],
  "applications": [
    "Process Weighing & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "battery-operated-inline-flow-meter",
  "title": "Battery Operated Inline Flow Meter",
  "modelCode": "GWE-PI-BFM",
  "category": "process",
  "categoryLabel": "Process Weighing",
  "capacity": "Sizes 15mm – 50mm",
  "certification": "Mobile & Remote Rated",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-battery-flow-meter.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-battery-flow-meter.jpg"
  ],
  "shortDesc": "Cost-effective battery-powered inline flow meter (15mm–50mm) with resettable totalizer for water, diesel, and oil.",
  "description": "Suitable for mobile fuel bowsers, remote tanks, and field transfer lines. Displays instantaneous flow rate and resettable total volume across multiple wetted part options.",
  "features": [
    "Battery Flow Meter",
    "Resettable Totalizer",
    "Diesel & Water",
    "15-50mm"
  ],
  "technicalSpecs": [
    {
      "label": "Line Size",
      "value": "15mm to 50mm"
    },
    {
      "label": "Features",
      "value": "Resettable totalizer, Rate & Total display"
    },
    {
      "label": "Applications",
      "value": "Water, diesel, and oil mobile/remote transfer"
    },
    {
      "label": "Wetted Parts",
      "value": "Various wetted parts available"
    }
  ],
  "applications": [
    "Process Weighing & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "mechanical-flow-totalizer-diesel-oil",
  "title": "Mechanical Flow Totalizer (Diesel & Oil)",
  "modelCode": "GWE-PI-MFT",
  "category": "process",
  "categoryLabel": "Process Weighing",
  "capacity": "Sizes 15mm – 150mm",
  "certification": "Heavy Duty Fuel & Oil",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-mechanical-flow-totalizer.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-mechanical-flow-totalizer.jpg"
  ],
  "shortDesc": "Rugged mechanical inline flow totalizer (15mm–150mm) with resettable register for diesel and oil dispensing.",
  "description": "No power required — built for fuel depots, mining bowsers, and lubricant dispensing systems with high accuracy, low cost, and resettable mechanical totalizer.",
  "features": [
    "Mechanical Totalizer",
    "Diesel & Oil",
    "No Power Needed",
    "15-150mm"
  ],
  "technicalSpecs": [
    {
      "label": "Line Size",
      "value": "15mm to 150mm"
    },
    {
      "label": "Totalizer",
      "value": "Resettable mechanical register"
    },
    {
      "label": "Applications",
      "value": "Diesel and oil flow total measurement"
    },
    {
      "label": "Wetted Parts",
      "value": "Various wetted parts available"
    }
  ],
  "applications": [
    "Process Weighing & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "industrial-pressure-sensors",
  "title": "Industrial Pressure Sensors (100 mbar – 2,200 bar)",
  "modelCode": "GWE-PI-PRS",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "100 mbar – 2,200 bar",
  "certification": "0.25% High Accuracy | All Stainless",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-pressure-sensor.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-pressure-sensor.jpg"
  ],
  "shortDesc": "All-stainless welded-diaphragm pressure transmitters (100 mbar to 2,200 bar) with 4-20mA / Voltage outputs and 0.25% accuracy.",
  "description": "Suitable for hydraulic systems, pumps, agriculture, food & beverage, HVAC, marine, and water/waste systems. Available ex-stock with multiple process and electrical connections.",
  "features": [
    "Pressure Sensor",
    "4-20mA",
    "0.25% Accuracy",
    "Stainless Diaphragm"
  ],
  "technicalSpecs": [
    {
      "label": "Available Ranges",
      "value": "100 millibar to 2,200 bar"
    },
    {
      "label": "Outputs",
      "value": "4-20mA and Voltage variants"
    },
    {
      "label": "Accuracy",
      "value": "0.25%"
    },
    {
      "label": "Wetted Parts",
      "value": "All stainless / welded diaphragm"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "industrial-pressure-switches",
  "title": "Industrial Pressure Switches (280 mbar – 344 bar)",
  "modelCode": "GWE-PI-PSW",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "280 mbar – 344 bar Adjustable",
  "certification": "High Proof Pressure Rated",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-pressure-switch.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-pressure-switch.jpg"
  ],
  "shortDesc": "Adjustable industrial pressure switches (280 mbar to 344 bar) with N/O, N/C, and SPDT contact options.",
  "description": "Engineered for high proof pressures and demanding hydraulic, pump, agricultural, and OHV machinery applications with excellent repeatability.",
  "features": [
    "Pressure Switch",
    "SPDT",
    "280mbar-344bar",
    "Ex-Stock"
  ],
  "technicalSpecs": [
    {
      "label": "Adjustable Ranges",
      "value": "280 millibar to 344 bar"
    },
    {
      "label": "Switch Contacts",
      "value": "N/O, N/C & SPDT available"
    },
    {
      "label": "Connections",
      "value": "Various process & electrical connections"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "hydrostatic-submersible-level-sensor",
  "title": "Hydrostatic Submersible Level Sensor (IP68)",
  "modelCode": "GWE-PI-HLS",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "1m – 250m Depth Range",
  "certification": "IP68 Fully Submersible | 0.25%",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-hydrostatic-level-sensor.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-hydrostatic-level-sensor.jpg"
  ],
  "shortDesc": "IP68 submersible hydrostatic level transmitter (1m–250m) with all-stainless diaphragm and 4-20mA / Voltage / Modbus output.",
  "description": "Ideal for borehole level, tank liquid level, dam & reservoir monitoring, flood warning, diesel/oil level, and VSD pump control with custom cable lengths.",
  "features": [
    "IP68 Submersible",
    "Borehole Level",
    "4-20mA / Modbus",
    "1m-250m"
  ],
  "technicalSpecs": [
    {
      "label": "Range",
      "value": "1 meter to 250 meters"
    },
    {
      "label": "Output",
      "value": "4-20mA / Voltage / Modbus"
    },
    {
      "label": "Accuracy",
      "value": "0.25%"
    },
    {
      "label": "Protection & Material",
      "value": "IP68 fully submersible, all stainless steel diaphragm"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "ultrasonic-non-contact-level-sensor",
  "title": "Ultrasonic Non-Contact Level Sensor",
  "modelCode": "GWE-PI-ULS",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "1m – 25m Range",
  "certification": "0.5% Accuracy | Non-Contact",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-ultrasonic-level-sensor.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-ultrasonic-level-sensor.jpg"
  ],
  "shortDesc": "Non-contact ultrasonic level sensor (1m–25m) with onsite programmable range, ABS wetted parts, and 4-20mA / Modbus / Relay output.",
  "description": "Designed for chemicals, contaminated liquids, sewage, tanks, dams, and diesel/oil level measurement where non-contact sensing is required.",
  "features": [
    "Ultrasonic Level",
    "Non-Contact",
    "1m-25m",
    "Modbus / Relay"
  ],
  "technicalSpecs": [
    {
      "label": "Range",
      "value": "1 meter to 25 meters"
    },
    {
      "label": "Output",
      "value": "4-20mA / Voltage / Modbus / Relay"
    },
    {
      "label": "Accuracy",
      "value": "0.5%"
    },
    {
      "label": "Display & Housing",
      "value": "Compact or Wall-mount display, ABS plastic wetted parts"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "top-entry-multi-level-switches",
  "title": "Top-Entry Multi-Level Float Switches",
  "modelCode": "GWE-PI-LST",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "Up to 150°C | Custom Multi-Point",
  "certification": "Stainless Steel / Plastic",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-level-switch-top.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-level-switch-top.jpg"
  ],
  "shortDesc": "Custom-made top-entry multi-level switches in stainless steel or plastic with SPST/SPDT contacts and high-temp options up to 150°C.",
  "description": "Reliable tank liquid level control and pump high/low setpoint switching with customizable stem lengths and electrical/process connections.",
  "features": [
    "Level Switch",
    "Top Entry",
    "SPST / SPDT",
    "Up to 150C"
  ],
  "technicalSpecs": [
    {
      "label": "Construction",
      "value": "All stainless steel or plastic options"
    },
    {
      "label": "Switch Type",
      "value": "SPST and SPDT"
    },
    {
      "label": "Max Temperature",
      "value": "High-temp options up to 150°C"
    },
    {
      "label": "Application",
      "value": "Tank liquid level & pump high/low setpoint control"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "side-entry-level-switches",
  "title": "Side-Entry Liquid Level Switches",
  "modelCode": "GWE-PI-LSS",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "SPST / SPDT | Side Mount",
  "certification": "Stainless Steel / Plastic",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-level-switch-side.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-level-switch-side.jpg"
  ],
  "shortDesc": "Compact side-entry float level switches in plastic or stainless steel with SPST/SPDT switching for tank and pump control.",
  "description": "Side-mounted tank level switches available in various process connection sizes for high/low pump and reservoir level control.",
  "features": [
    "Side Entry",
    "Level Switch",
    "SPST / SPDT",
    "Ex-Stock"
  ],
  "technicalSpecs": [
    {
      "label": "Mounting",
      "value": "Side entry, various process connection sizes"
    },
    {
      "label": "Switch Type",
      "value": "SPST and SPDT"
    },
    {
      "label": "Materials",
      "value": "Plastic and stainless steel options"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "industrial-flow-switches",
  "title": "Industrial Flow Switches (Brass & Stainless)",
  "modelCode": "GWE-PI-FSW",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "Various Pipe Sizes | High Pressure",
  "certification": "SPST / SPDT / PNP / NPN",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-flow-switch.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-flow-switch.jpg"
  ],
  "shortDesc": "High-pressure brass and stainless steel flow switches with SPST, SPDT, PNP, and NPN outputs for pump no-flow protection.",
  "description": "Protects industrial pumps, chillers, and lubrication systems against dry-run or no-flow conditions across a wide range of pipe diameters.",
  "features": [
    "Flow Switch",
    "Pump Protection",
    "Brass / SS",
    "PNP / NPN"
  ],
  "technicalSpecs": [
    {
      "label": "Materials",
      "value": "Brass & stainless steel options"
    },
    {
      "label": "Outputs",
      "value": "SPST, SPDT, and PNP / NPN"
    },
    {
      "label": "Application",
      "value": "Pump no-flow protection & lubrication systems"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "electronic-level-switches",
  "title": "Electronic Capacitive & Optical Level Switches",
  "modelCode": "GWE-PI-ELS",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "Solid-State NPN | No Moving Parts",
  "certification": "High-Cycle Industrial Rated",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-electronic-level-switch.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-electronic-level-switch.jpg"
  ],
  "shortDesc": "Solid-state electronic level switch (NPN output) with capacitive & optical technology, coating tolerance, and zero moving parts.",
  "description": "Built for coolant reservoirs, hydraulic tanks, lubricant systems, and water-in-diesel/oil detection on OHV vehicles and heavy machinery.",
  "features": [
    "Electronic Level",
    "NPN Output",
    "No Moving Parts",
    "Coolant & Oil"
  ],
  "technicalSpecs": [
    {
      "label": "Output",
      "value": "Electronic NPN output"
    },
    {
      "label": "Technology",
      "value": "Capacitive & optical (tolerates coating, no moving parts)"
    },
    {
      "label": "Applications",
      "value": "Coolant, lubricant, hydraulic reservoirs & water-in-oil"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "custom-rtd-thermocouple-temperature-sensors",
  "title": "Custom RTD (PT100/PT1000) & Thermocouple Temperature Sensors",
  "modelCode": "GWE-PI-TMP",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "RTD PT100/PT1000 & Type K/J",
  "certification": "Custom Industrial Probes",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-temperature-sensor.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-temperature-sensor.jpg"
  ],
  "shortDesc": "Custom-made RTD (PT100, PT1000) and Thermocouple (Type K, Type J) temperature probes for industrial, lubricant, and hydraulic systems.",
  "description": "Manufactured to suit your exact process and electrical connection requirements for temperature monitoring and control across plant machinery, OHV vehicles, and hydraulics.",
  "features": [
    "PT100",
    "PT1000",
    "Thermocouple Type K/J",
    "Ex-Stock"
  ],
  "technicalSpecs": [
    {
      "label": "RTD Elements",
      "value": "PT100 and PT1000"
    },
    {
      "label": "Thermocouples",
      "value": "Type K, Type J (others available)"
    },
    {
      "label": "Connections",
      "value": "Various electrical & process connections"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "industrial-vibration-sensor-ip67",
  "title": "Industrial Vibration Sensor (IP67 Loop Powered)",
  "modelCode": "GWE-PI-VIB",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "20mm/s & 50mm/s (4-20mA)",
  "certification": "IP67 Industrial Enclosure",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-vibration-sensor.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-vibration-sensor.jpg"
  ],
  "shortDesc": "4-20mA loop-powered industrial vibration transmitter (20mm/s & 50mm/s) with IP67 electrical connection for motors, bearings, and pumps.",
  "description": "Continuous predictive maintenance vibration monitoring for electric motors, bearing housings, fans, and pump systems.",
  "features": [
    "Vibration Sensor",
    "4-20mA Loop Powered",
    "IP67",
    "Predictive Maintenance"
  ],
  "technicalSpecs": [
    {
      "label": "Ranges",
      "value": "20mm/s & 50mm/s (others available)"
    },
    {
      "label": "Output",
      "value": "4-20mA Loop powered"
    },
    {
      "label": "Protection",
      "value": "IP67 electrical connection"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "universal-digital-process-indicators",
  "title": "Universal Digital Process Indicators",
  "modelCode": "GWE-PI-DPI",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "90-250VAC / 12-24VDC",
  "certification": "Universal Multi-Input Display",
  "warranty": "24 Months Warranty",
  "image": "/assets/img/products/pi-digital-process-indicator.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-digital-process-indicator.jpg"
  ],
  "shortDesc": "Universal-input panel digital process displays accepting 4-20mA, voltage, mV, thermocouple, RTD, and pulse with relays & 4-20mA retransmission.",
  "description": "Versatile panel-mount process meters supporting 4-20mA, voltage, millivolts, thermocouple, RTD, and pulse inputs, with optional control relays and scalable 4-20mA retransmission.",
  "features": [
    "Process Indicator",
    "4-20mA / RTD / Pulse",
    "Relays",
    "Panel Mount"
  ],
  "technicalSpecs": [
    {
      "label": "Inputs",
      "value": "4-20mA, Voltage, Millivolts, Thermocouple, RTD, Pulse"
    },
    {
      "label": "Power Supply",
      "value": "90-250 VAC, 12VDC, and 24VDC"
    },
    {
      "label": "Outputs",
      "value": "Relays + Scalable 4-20mA retransmission output"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "magnetostrictive-displacement-sensors",
  "title": "Magnetostrictive Displacement Sensors",
  "modelCode": "GWE-PI-MDS",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "25mm – 7,600mm Stroke",
  "certification": "0.01% Non-Linearity",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-magnetostrictive-sensor.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-magnetostrictive-sensor.jpg"
  ],
  "shortDesc": "Non-contacting magnetostrictive linear displacement sensor (25mm–7600mm) with 4-20mA / SSI output and 0.01% non-linearity.",
  "description": "Engineered for hydraulic cylinder position feedback, precision level measurement, and heavy industrial automation with 0.02% repeatability.",
  "features": [
    "Magnetostrictive",
    "25-7600mm",
    "4-20mA / SSI",
    "Hydraulic Feedback"
  ],
  "technicalSpecs": [
    {
      "label": "Stroke Range",
      "value": "25mm to 7,600mm"
    },
    {
      "label": "Output",
      "value": "4-20mA / SSI"
    },
    {
      "label": "Non-Linearity / Repeatability",
      "value": "0.01% / 0.02% of stroke"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "lvdt-linear-displacement-sensors",
  "title": "LVDT Linear Displacement Sensors",
  "modelCode": "GWE-PI-LVD",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "1mm – 940mm Stroke",
  "certification": "Stainless Steel Construction",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-lvdt-displacement-sensor.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-lvdt-displacement-sensor.jpg"
  ],
  "shortDesc": "Stainless steel LVDT displacement transducers (1mm–940mm) with 4-20mA / Voltage output, high accuracy, and long cycle life.",
  "description": "Precision stainless steel LVDT sensors for industrial gauging, valve position, and structural displacement monitoring.",
  "features": [
    "LVDT",
    "1-940mm",
    "Stainless Steel",
    "4-20mA / Voltage"
  ],
  "technicalSpecs": [
    {
      "label": "Range",
      "value": "1mm to 940mm"
    },
    {
      "label": "Output",
      "value": "4-20mA / Voltage"
    },
    {
      "label": "Construction",
      "value": "Stainless steel, high cycle life & resolution"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "draw-wire-potentiometer-encoder",
  "title": "Draw Wire Potentiometer / String Encoder",
  "modelCode": "GWE-PI-DWP",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "100mm – 50m Range",
  "certification": "High-Accuracy Linear Encoder",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-draw-wire-encoder.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-draw-wire-encoder.jpg"
  ],
  "shortDesc": "Cost-effective draw-wire position sensor (100mm–50m) with 4-20mA, Voltage, Resistance, or Pulse output.",
  "description": "Suitable for long sensing distances on cranes, hoists, sluice gates, and industrial linear position feedback.",
  "features": [
    "Draw Wire",
    "100mm-50m",
    "Position Feedback",
    "4-20mA / Pulse"
  ],
  "technicalSpecs": [
    {
      "label": "Range",
      "value": "100mm to 50m"
    },
    {
      "label": "Outputs",
      "value": "4-20mA / Voltage / Resistance / Pulse"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "dual-axis-inclinometer-angle-sensor",
  "title": "Dual-Axis Inclinometer / Angle Sensor",
  "modelCode": "GWE-PI-INC",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "Dual X & Y Axis Tilt",
  "certification": "OHV & Solar Tracking Rated",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-inclinometer-angle-sensor.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-inclinometer-angle-sensor.jpg"
  ],
  "shortDesc": "High-accuracy dual-axis (X & Y) inclinometer / tilt angle sensor with 4-20mA, Voltage, Modbus, or Switch outputs.",
  "description": "Built for OHV machinery, cranes, solar tracking systems, and civil/mechanical engineering tilt monitoring.",
  "features": [
    "Inclinometer",
    "X & Y Axis",
    "Modbus / 4-20mA",
    "OHV & Solar"
  ],
  "technicalSpecs": [
    {
      "label": "Measurement",
      "value": "Dual Output for X and Y axis"
    },
    {
      "label": "Outputs",
      "value": "4-20mA / Voltage / Modbus / Switch"
    },
    {
      "label": "Applications",
      "value": "OHV machinery, solar energy, mechanical & civil engineering"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
},
{
  "id": "programmable-signal-conditioning-equipment",
  "title": "Programmable Signal Conditioning Equipment",
  "modelCode": "GWE-PI-SCE",
  "category": "instrumentation",
  "categoryLabel": "Instrumentation",
  "capacity": "Universal Signal Input -> 4-20mA/V",
  "certification": "Programmable DIN / Head Mount",
  "warranty": "12 Months Warranty",
  "image": "/assets/img/products/pi-signal-conditioning.jpg",
  "icon": "/assets/img/icon-1.png",
  "gallery": [
    "/assets/img/products/pi-signal-conditioning.jpg"
  ],
  "shortDesc": "Programmable signal conditioners and head/DIN-rail transmitters converting sensor inputs to isolated 4-20mA or Voltage.",
  "description": "Universal signal conditioning equipment for RTD, thermocouple, load cell, and process sensor integration into PLCs and SCADA.",
  "features": [
    "Signal Conditioner",
    "4-20mA",
    "Programmable",
    "PLC / SCADA"
  ],
  "technicalSpecs": [
    {
      "label": "Input Types",
      "value": "Various sensor input types (RTD, TC, mV, mA, V)"
    },
    {
      "label": "Outputs",
      "value": "Isolated 4-20mA / Voltage"
    },
    {
      "label": "Configuration",
      "value": "Programmable, high accuracy"
    }
  ],
  "applications": [
    "Instrumentation & Process Control Across Zambia",
    "Mining, Agriculture, Logistics & Manufacturing Facilities"
  ]
}
];

export const PROJECTS_GALLERY = [
  {
    id: 'project-1',
    category: 'Weighbridge Installation',
    title: '80-Ton Heavy-Duty Steel Weighbridge & Civil Foundation',
    location: 'Lusaka Industrial Area, Zambia',
    clientIndustry: 'Heavy Haulage & Cross-Border Logistics',
    capacityInstalled: '80 Tons (18m × 3m Surface-Mounted Steel Deck)',
    completionYear: '2025',
    image: '/assets/img/project1.jpg',
    summary:
      'Complete turnkey delivery including reinforced concrete foundation slab, approach ramps, 8 × digital compression load cells, surge protection, and automated ticket dispatch software.',
  },
  {
    id: 'project-2',
    category: 'Turnkey Mining & Logistics',
    title: 'Surface-Mounted Truck Scale & Automated Dispatch Terminal',
    location: 'Copperbelt Province, Zambia',
    clientIndustry: 'Mining & Mineral Transport',
    capacityInstalled: '100 Tons (22m Heavy-Duty Modular Bridge)',
    completionYear: '2025',
    image: '/assets/img/project2.jpg',
    summary:
      'High-throughput mining truck weighbridge engineered for multi-axle concentrate haulers, complete with external LED driver scoreboard and ERP database synchronization.',
  },
  {
    id: 'project-3',
    category: 'Calibration & Compliance',
    title: '20-Ton Certified Test Weight Verification & ZABS Calibration',
    location: 'Northmead & Regional Depots, Zambia',
    clientIndustry: 'Commercial Trade & Industrial Compliance',
    capacityInstalled: '20,000 kg OIML Class M1 Certified Test Masses',
    completionYear: '2025',
    image: '/assets/img/project5.jpg',
    summary:
      'On-site legal-for-trade verification, corner eccentricity testing, digital indicator linear calibration, and statutory ZABS certification across client sites.',
  },
];

export const GALLERY_SHOWCASE = [
  {
    id: 'gal-1',
    title: '80-Ton Steel Weighbridge Civil & Deck Installation',
    category: 'Weighbridges',
    location: 'Lusaka, Zambia',
    image: '/assets/img/project1.jpg',
    caption: 'Precision alignment of modular steel weighbridge deck sections on reinforced concrete piers.',
  },
  {
    id: 'gal-2',
    title: 'Turnkey Surface-Mounted Weighbridge Foundation',
    category: 'Civil Works',
    location: 'Copperbelt Province, Zambia',
    image: '/assets/img/project2.jpg',
    caption: 'Heavy-duty approach ramps and steel bridge frame installation prior to load cell commissioning.',
  },
  {
    id: 'gal-3',
    title: '20-Ton Certified Test Weights & Digital Indicator Calibration',
    category: 'Calibration Services',
    location: 'Northmead, Lusaka',
    image: '/assets/img/project5.jpg',
    caption: 'Traceable calibration verification at 18,000 kg using our fleet of certified cast-iron test weights.',
  },
  {
    id: 'gal-4',
    title: 'Retail POS Checkout Scale & Scanner System',
    category: 'Retail Weighing',
    location: 'Lusaka Supermarket Chain',
    image: '/assets/img/checkout-scale.png',
    caption: 'Stainless-steel retail checkout scale with high-contrast pole display for fast supermarket throughput.',
  },
  {
    id: 'gal-5',
    title: 'Weighbridge Platform Extension & Capacity Upgrade',
    category: 'Upgrades & Extensions',
    location: 'Ndola Industrial Area',
    image: '/assets/img/weighbridge-extension.jpg',
    caption: 'Extending an existing truck scale deck to accommodate longer interlink haulage vehicles.',
  },
  {
    id: 'gal-6',
    title: 'ISO 17025 Precision Balance & Industrial Scale Servicing',
    category: 'Repairs & Calibration',
    location: ' Lusaka Service Center',
    image: '/assets/img/calibration_weighing_scale_balance_mass_ISO_17025_accreditedrepair_service_maintenance.jpg',
    caption: 'Internal load cell diagnostics, calibration mass testing, and preventive maintenance.',
  },
];

export const WORKFLOW_STEPS = [
  {
    id: '01',
    title: 'Consultation & Needs Assessment',
    description: 'Understanding your business requirements, site conditions, and industry weighing challenges.',
    icon: 'fa-solid fa-clipboard-check',
  },
  {
    id: '02',
    title: 'Solution Design & Customization',
    description: 'Recommending and engineering the best weighing systems tailored to your operational throughput.',
    icon: 'fa-solid fa-compass-drafting',
  },
  {
    id: '03',
    title: 'Installation & Integration',
    description: 'Expert mechanical setup, certified calibration, and seamless POS/ERP software integration.',
    icon: 'fa-solid fa-gears',
  },
  {
    id: '04',
    title: 'Training & Support',
    description: 'Ensuring your team is equipped to operate and maintain the equipment with 24/7 after-sales support.',
    icon: 'fa-solid fa-headset',
  },
];

export const FAQ_ITEMS = [
  {
    id: 'faq0',
    question: 'What types of weighing solutions do you offer?',
    answer:
      'We specialize in industrial, retail, and agricultural weighing solutions, providing high-precision weighbridges for trucks and heavy-duty vehicles, retail price computing scales for grocery stores and supermarkets, industrial platform scales for warehouses and factories, and agricultural scales for livestock and crop weighing. Additionally, we offer advanced instrumentation solutions, including load cells, digital indicators, and weighing software, ensuring accuracy and efficiency across various industries.',
  },
  {
    id: 'faq1',
    question: 'Do you provide installation and calibration services?',
    answer:
      'Yes! Our team offers professional installation, certified calibration using our own 20-ton test weights, and preventive maintenance services to ensure your weighing equipment operates with maximum accuracy and complies with ZABS legal-for-trade standards.',
  },
  {
    id: 'faq2',
    question: 'Can your weighing systems integrate with our existing software?',
    answer:
      'Absolutely! We offer custom integration solutions, allowing our weighing systems to connect seamlessly with POS systems, ERP platforms, SCADA/PLC controllers, and automated fleet data management tools.',
  },
  {
    id: 'faq3',
    question: 'How do I choose the right weighing scale for my business?',
    answer:
      'Our engineering specialists assess your load capacity, environment (dry, wet, hazardous, or outdoor), throughput requirements, and legal compliance needs to recommend the ideal system. Contact us for a free site and needs consultation!',
  },
  {
    id: 'faq4',
    question: 'Do you offer after-sales support and maintenance?',
    answer:
      'Yes! We provide comprehensive ongoing support across Zambia, including preventive maintenance contracts to eliminate downtime, rapid emergency repairs, genuine spare parts (load cells, indicators, junction boxes), and system upgrades.',
  },
  {
    id: 'faq5',
    question: 'How can I request a quote or place an order?',
    answer:
      'You can request a personalized quote directly through our online quote form, call our Lusaka headquarters at +260 972 483 006 / +260-211-241930, email info@globalweighing.co.zm, or visit us at Plot 17, Chitemene Road, Northmead.',
  },
  {
    id: 'faq6',
    question: 'Do you provide customized weighing solutions?',
    answer:
      'Yes! Every operation has unique requirements. Whether you need custom-dimension weighbridge decks, mechanical-to-electronic scale conversions, silo batching automation, or bespoke ticket software, our team designs and implements tailored solutions.',
  },
];

export const SERVICES_LIST = [
  {
    number: 1,
    title: '1. Civil Works for Weighbridges',
    description:
      'We provide complete civil engineering services for both pit-mounted and surface-mounted weighbridges. This includes foundation construction, approach ramps, drainage, and structural base works that meet industry standards and manufacturer specifications. Our civil works ensure long-term stability, precise alignment, and a strong foundation for your investment.',
    image: '/assets/img/project2-1.jpg',
    badge: 'Civil Engineering',
  },
  {
    number: 2,
    title: '2. Turnkey Weighbridge Projects',
    description:
      'Let us handle everything—from site planning and construction to final commissioning and training. Our turnkey solutions mean you get a fully installed, tested, and operational weighbridge system, with all the supporting infrastructure, electricals, and documentation. One team, one contract, total peace of mind.',
    image: '/assets/img/project2-1.jpg',
    badge: 'End-to-End Delivery',
  },
  {
    number: 3,
    title: '3. Installation & Commissioning',
    description:
      'Our skilled technicians carry out professional installation and system commissioning for all types of weighing equipment. This includes mechanical assembly, load cell wiring, terminal configuration, calibration, and performance testing. We ensure your system is accurate, compliant, and ready for operation from day one.',
    image: '/assets/img/group-images-1.png',
    badge: 'Certified Setup',
  },
  {
    number: 4,
    title: '4. Consultancy & System Design',
    description:
      'We offer expert guidance in the planning and selection of optimal weighing solutions for your operations. This includes support with site layout, system design, hardware selection, and software integration, ensuring your system is both cost-effective and fully aligned with your operational needs.',
    image: '/assets/img/engineer-consultancy.png',
    badge: 'Technical Advisory',
  },
  {
    number: 5,
    title: '5. Calibration Services',
    description:
      'We conduct traceable, certified calibration for a wide range of weighing systems using our own 20-ton certified test weights. Calibration services include testing, adjustment, and issuance of calibration certificates to ensure your equipment remains compliant with legal-for-trade and ZABS standards.',
    image: '/assets/img/cashier-using-weighing-machine-store.jpg',
    badge: '20-Ton Certified Weights',
  },
  {
    number: 6,
    title: '6. Repairs & Refurbishment',
    description:
      'Whether your system has electrical faults, load cell failures, or display issues—we provide efficient troubleshooting and repairs for all types of scales and weighbridges. We also offer refurbishment services to upgrade or restore old weighing systems, extending their service life and improving performance.',
    image: '/assets/img/calibration_weighing_scale_balance_mass_ISO_17025_accreditedrepair_service_maintenance.jpg',
    badge: 'Rapid Response',
  },
  {
    number: 7,
    title: '7. Mechanical to Electronic Conversions',
    description:
      'Still using an old mechanical weighbridge? We can upgrade it to a modern electronic system, replacing outdated levers and dials with digital load cells and smart indicators. This not only enhances accuracy and user-friendliness but also enables data logging and software integration.',
    image: '/assets/img/mechanical.jpg',
    badge: 'Digital Modernization',
  },
  {
    number: 8,
    title: '8. Weighbridge Extensions',
    description:
      'As your operations grow, your weighbridge may need to handle larger or longer vehicles. We offer professional extension services to modify and expand your existing bridge structure, increasing its capacity and platform length without the need for a full replacement.',
    image: '/assets/img/weighbridge-extension.jpg',
    badge: 'Capacity Expansion',
  },
  {
    number: 9,
    title: '9. Load Cell Upgrades (Analog to Digital)',
    description:
      'Improve your system’s performance with a load cell upgrade. We replace analog load cells with digital ones, offering better signal clarity, response time, and integration capabilities with advanced weighing software and automation platforms.',
    image: '/assets/img/digital.jpg',
    badge: 'Precision Upgrade',
  },
];
