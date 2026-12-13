// src/domain/items/starterItems.js — a starter list of generic things people buy, grouped by category and subcategory NAME.
// Generic only: no brands ("Milk", not a dairy's name). They are suggestions: nothing is stored until you add one, and they are matched to your own
// categories and subcategories by name (domain/items/categoryItems.js), so a subcategory you do not have simply gets no suggestions.
// Written from general knowledge of Indian households, not from a verified source: check names and groupings against what you actually buy.
// Format per section: [category, subcategory, default unit, "Item|Item:unit|..."].  Units: kg g ltr ml nos pkt dozen box.
const SECTIONS = [
  ["Groceries", "Dairy", "pkt", "Milk:ltr|Curd:kg|Paneer:kg|Butter:kg|Cheese:kg|Cream:ml|Buttermilk:ltr|Khoya:kg|Condensed milk:nos|Milk powder:kg|Flavoured milk:nos|Yogurt cups:nos"],
  ["Groceries", "Eggs", "dozen", "Eggs:dozen|Quail eggs:box"],
  ["Groceries", "Meat", "kg", "Chicken|Mutton|Chicken sausages:pkt|Chicken keema|Chicken liver|Lamb|Pork|Bacon:pkt|Ham:pkt"],
  ["Groceries", "Fish", "kg", "Rohu|Pomfret|Surmai|Prawns|Bombil|Tuna|Salmon|Basa fillet|Crab|Dry fish|Canned tuna:nos"],
  ["Groceries", "Vegetables", "kg", "Onion|Potato|Tomato|Green chilli|Ginger|Garlic|Coriander:pkt|Curry leaves:pkt|Mint:pkt|Lemon:nos|Carrot|Cabbage|Cauliflower|Brinjal|Lady finger|Capsicum|Cucumber|Spinach:pkt|Methi:pkt|Peas|Beans|Beetroot|Radish|Bottle gourd|Ridge gourd|Bitter gourd|Pumpkin|Raw banana|Drumstick|Sweet potato|Spring onion:pkt|Mushroom:pkt|Corn:nos|Broccoli|Zucchini|Raw mango|Cluster beans|Green peas frozen:pkt|Sweet corn frozen:pkt"],
  ["Groceries", "Fruits", "kg", "Banana:dozen|Apple|Orange|Mosambi|Grapes|Pomegranate|Papaya|Watermelon|Muskmelon|Mango|Guava|Pineapple|Pear|Kiwi:nos|Strawberry:box|Chikoo|Custard apple|Litchi|Coconut:nos|Tender coconut:nos|Dragon fruit|Plum|Cherries:box|Blueberries:box|Avocado:nos"],
  ["Groceries", "Staples", "kg", "Salt|Sugar|Jaggery|Poha|Sooji|Vermicelli:pkt|Sabudana|Oats|Cornflakes:pkt|Muesli:pkt|Baking soda:pkt|Baking powder:pkt|Yeast:pkt|Tamarind|Papad:pkt|Pasta:pkt|Noodles:pkt|Idli rava|Dosa batter:pkt|Pickle:nos|Honey:nos|Jam:nos|Peanut butter:nos|Tomato ketchup:nos|Soy sauce:nos|Vinegar:ltr|Mayonnaise:nos"],
  ["Groceries", "Rice & Grains", "kg", "Basmati rice|Ukda rice|Sona masoori rice|Kolam rice|Surti kolam rice|Indrayani rice|Ambemohar rice|Idli rice|Matta rice|Brown rice|Red rice|Black rice|Jeera rice|Parboiled rice|Raw rice|Sticky rice|Broken rice|Short grain rice|Poha thick|Wheat grain|Barley|Quinoa|Millets|Ragi|Jowar|Bajra|Foxtail millet|Little millet|Kodo millet|Barnyard millet|Pearl millet|Buckwheat|Amaranth|Broken wheat|Dalia|Corn grits"],
  ["Groceries", "Atta", "kg", "Wheat atta|Chakki atta|Sharbati atta|MP wheat atta|Multigrain atta|Brown atta|Gluten free atta|Poori atta|Whole wheat flour|Besan|Maida|Rice flour|Ragi flour|Jowar flour|Bajra flour|Makki atta|Corn flour|Soya atta|Chana atta|Sattu|Kuttu atta|Singhara atta|Rajgira atta|Oat flour|Barley flour|Almond flour|Coconut flour|Tapioca flour|Arrowroot|Idiyappam flour|Appam flour|Puttu flour|Ready dosa mix|Roasted besan|Pav bhaji flour"],
  ["Groceries", "Pulses & Dals", "kg", "Toor dal|Moong dal|Masoor dal|Chana dal|Urad dal|Rajma|Chhole|Green moong|Black chana|Lobia|Matki|Soya chunks:pkt|Dal mix"],
  ["Groceries", "Oil", "ltr", "Sunflower oil|Mustard oil|Groundnut oil|Coconut oil|Olive oil|Rice bran oil|Sesame oil|Refined oil|Cooking spray:nos"],
  ["Groceries", "Ghee", "kg", "Cow ghee|Buffalo ghee|Vanaspati"],
  ["Groceries", "Spices", "g", "Turmeric powder|Red chilli powder|Coriander powder|Cumin seeds|Mustard seeds|Garam masala|Black pepper|Cardamom|Cloves|Cinnamon|Bay leaf|Hing|Kasuri methi|Fennel seeds|Ajwain|Chaat masala|Sambar masala|Biryani masala|Pav bhaji masala|Chole masala|Meat masala|Tea masala|Saffron|Star anise|Nutmeg|Dry mango powder|Kashmiri chilli|Fenugreek seeds|Poppy seeds|Sesame seeds|Whole red chilli|Black salt|Rock salt"],
  ["Groceries", "Dry Fruits", "g", "Almonds|Cashews|Raisins|Walnuts|Pistachios|Dates|Figs|Apricots|Peanuts|Makhana|Chia seeds|Flax seeds|Pumpkin seeds|Sunflower seeds|Cranberries|Prunes|Mixed dry fruits"],
  ["Groceries", "Tea Powder", "g", "Tea powder|Green tea:box|Masala tea|Tea bags:box|Herbal tea:box"],
  ["Groceries", "Coffee Powder", "g", "Coffee powder|Instant coffee:nos|Filter coffee|Cold coffee mix:nos"],
  ["Groceries", "Biscuits", "pkt", "Glucose biscuits|Cream biscuits|Marie biscuits|Digestive biscuits|Cookies|Rusk|Khari|Wafers|Cake rusk"],
  ["Groceries", "Snacks & Packaged Food", "pkt", "Chips|Namkeen|Bhujia|Popcorn|Instant noodles|Instant soup|Ready to eat meal|Chocolate|Ice cream:box|Frozen parathas|Frozen peas|Frozen snacks|Papad ready|Energy bar|Mixture|Khakhra|Murukku|Chikki|Sweets box:box|Gulab jamun tin:nos|Bread spread:nos|Cake:nos|Instant mix:pkt|Custard powder|Jelly mix"],
  ["Groceries", "Bakery & Bread", "pkt", "Bread|Pav|Bun|Brown bread|Burger buns|Pizza base|Cake slice|Rolls|Tortilla|Naan|Rotis ready"],
  ["Groceries", "Beverages", "ltr", "Packaged water|Soft drink|Fruit juice|Coconut water|Energy drink|Soda|Sparkling water|Lassi|Cold drink 2L|Health drink powder:kg|Squash:nos|Iced tea:nos|Tonic water|Mocktail mix"],

  ["Home Essentials", "Cleaning", "nos", "Floor cleaner:ltr|Toilet cleaner|Bathroom cleaner|Glass cleaner|Kitchen cleaner|Dishwash liquid|Dishwash bar|Dishwash gel|Scrub pad|Sponge|Mop|Broom|Wiper|Duster|Phenyl:ltr|Bleach|Harpic|Drain cleaner|Air freshener|Naphthalene balls:pkt|Cockroach spray|Insect killer|Mosquito coil:box|Mosquito liquid refill|Brush|Dustpan|Cleaning gloves|Microfibre cloth|Steel wool|Descaler|Disinfectant liquid"],
  ["Home Essentials", "Laundry", "kg", "Detergent powder|Detergent liquid:ltr|Detergent bar:nos|Fabric softener:ltr|Stain remover:nos|Starch:nos|Fabric whitener:nos|Laundry bag:nos|Clothes pegs:pkt|Hangers:nos|Clothes rope:nos|Iron press:nos|Washing machine cleaner:nos"],
  ["Home Essentials", "Bags & Bins", "nos", "Garbage bags:pkt|Dustbin|Pedal bin|Bin liners:pkt|Compost bag:pkt|Zip lock bags:pkt|Carry bags:pkt|Shopping bag|Wet waste bin|Dry waste bin|Sanitary disposal bags:pkt"],
  ["Home Essentials", "Kitchen & Storage", "nos", "Aluminium foil|Cling wrap|Butter paper|Tiffin box|Lunch box|Containers set|Plastic containers|Glass jars|Spice rack|Steel dabba|Water jug|Cooking spatula|Ladle|Chopping board|Kitchen knife|Peeler|Grater|Tongs|Rolling pin|Tawa|Kadhai|Cooking pan|Idli stand|Gas lighter|Kitchen towel roll|Cling film|Storage bags:pkt|Cake tin|Measuring cups|Sieve|Casserole|Thermos flask|Water bottle|Oil dispenser"],
  ["Home Essentials", "Paper & Disposables", "pkt", "Tissue paper|Toilet paper|Paper napkins|Kitchen tissue|Paper cups|Paper plates|Disposable glasses|Disposable spoons|Wet wipes|Face tissues box:box|Straws|Party plates|Aluminium trays|Toothpicks:box|Disposable gloves:box"],
  ["Home Essentials", "Personal Care", "nos", "Soap|Handwash|Body wash|Shampoo|Conditioner|Toothpaste|Toothbrush|Mouthwash|Dental floss|Hair oil|Face wash|Shaving cream|Razor|Deodorant|Talcum powder|Sanitary pads:pkt|Tampons:pkt|Cotton:pkt|Ear buds:pkt|Hand sanitiser|Body lotion|Lip balm|Sunscreen|Comb|Nail cutter|Hair colour|Hair gel|Perfume|Bath sponge|Loofah|Tongue cleaner|Cotton pads:pkt|Intimate wash|Adult diapers:pkt"],
  ["Home Essentials", "Stationery & Misc", "nos", "Batteries:pkt|Bulb|Matchbox:pkt|Candles:pkt|Agarbatti:pkt|Camphor:box|Cello tape|Glue|Pen|Notebook|Envelope:pkt|Marker|Scissors|Extension cord|Door mat|Light tube|Torch|Needle thread:box|Safety pins:box|Rubber bands:pkt|Duct tape|Fevicol|Screw driver set|Pooja items|Diya:pkt|Flowers:kg|Rakhi|Gift wrap:pkt"],
  ["Home Essentials", "Towels", "nos", "Bath towel|Hand towel|Face towel|Beach towel|Kitchen towel"],
  ["Home Essentials", "Bed Sheets", "nos", "Bed sheet|Fitted sheet|Double bed sheet|Single bed sheet|Mattress protector"],
  ["Home Essentials", "Pillow covers", "nos", "Pillow cover|Cushion cover|Pillow|Cushion|Bolster cover"],
  ["Home Essentials", "Blankets", "nos", "Blanket|Quilt|Comforter|Dohar|Shawl"],
  ["Home Essentials", "Mosquito Repellent", "nos", "Mosquito net|Mosquito racket|Repellent cream|Repellent patch:pkt|Vaporiser refill"],
  ["Home Essentials", "Crockery", "nos", "Dinner set|Plates|Bowls|Cups|Mugs|Glasses|Tea set|Serving bowls|Spoons set|Cutlery set|Water glasses|Wine glasses"],
  ["Home Essentials", "Water Bottles", "nos", "Steel bottle|Copper bottle|Plastic bottle|Sipper|Kids bottle|Flask"],
  ["Home Essentials", "Pressure Cooker", "nos", "Pressure cooker 3L|Pressure cooker 5L|Pressure cooker gasket|Cooker whistle|Induction cooker"],
  ["Home Essentials", "Sanitary Ware", "nos", "Tap|Shower head|Mug|Bucket|Soap dish|Toilet brush|Jet spray|Towel rod|Bathroom shelf"],

  ["Baby Essentials", "Diapers", "pkt", "Baby diapers|Diaper pants|Newborn diapers|Diaper pads|Swim diapers|Reusable diapers:nos|Diaper rash cream:nos|Diaper bag:nos"],
  ["Baby Essentials", "Wipes", "pkt", "Baby wipes|Water wipes|Sensitive wipes"],
  ["Baby Essentials", "Baby Toiletries", "nos", "Baby soap|Baby shampoo|Baby oil|Baby lotion|Baby powder|Baby toothbrush|Baby nail clipper|Baby comb|Baby bath tub|Baby towel|Baby sunscreen|Baby massage oil|Baby cream|Baby bath wash|Cotton buds baby:pkt|Baby hair brush"],
  ["Baby Essentials", "Baby Food", "pkt", "Infant formula:box|Cerelac|Baby cereal|Baby biscuits|Baby puree:nos|Baby snacks|Follow-up formula:box|Rice cereal|Wheat cereal|Fruit puree pouch|Baby juice|Baby rusk"],
  ["Baby Essentials", "Feeding & Bottles", "nos", "Feeding bottle|Nipple|Sippy cup|Bottle brush|Sterilizer|Bottle warmer|Breast pump|Breast pads:pkt|Bibs:pkt|High chair|Baby spoon set|Baby plate|Burp cloth:pkt|Nursing pillow|Bottle cleaner liquid|Formula dispenser"],
  ["Baby Essentials", "Baby Medical", "nos", "Gripe water|Baby thermometer|Nasal aspirator|Baby paracetamol|Baby vitamin drops|Teething gel|Baby rash cream|Saline drops|Baby cough syrup|ORS sachets:pkt|Baby ointment|First aid kit|Baby nail file|Baby cold balm"],
  ["Baby Essentials", "Toys & Activities", "nos", "Soft toy|Rattle|Teether|Building blocks|Puzzle|Play mat|Picture book|Doll|Toy car|Musical toy|Bath toys|Crayons:box|Colouring book|Play dough:box|Ball|Activity gym|Mobile for crib|Stacking rings|Bubble solution|Story books:pkt"],
  ["Baby Essentials", "Clothing & Gear", "nos", "Baby clothes|Onesie|Baby socks:pkt|Baby cap|Baby mittens|Swaddle|Baby blanket|Stroller|Car seat|Baby carrier|Crib|Baby mattress|Baby bedding set|Baby shoes|Baby jacket|Baby bodysuit:pkt|Baby hat|Baby walker|Baby monitor|Mosquito net crib"],

  ["Electricals & Electronics", "Batteries", "pkt", "AA batteries|AAA batteries|Button cell|9V battery|Rechargeable batteries|Inverter battery:nos"],
  ["Electricals & Electronics", "Light", "nos", "LED bulb|Tube light|Night lamp|Table lamp|Strip light|Emergency light|Fairy lights|Ceiling light|Bulb holder|Wall light|Smart bulb|Garden light"],
  ["Electricals & Electronics", "Chargers", "nos", "Phone charger|Laptop charger|Power bank|Wireless charger|Car charger|Fast charger"],
  ["Electricals & Electronics", "Cables", "nos", "USB cable|Type C cable|HDMI cable|Aux cable|Ethernet cable|Lightning cable|Charging cable|Cable organiser"],
  ["Electricals & Electronics", "Extension Box", "nos", "Extension board|Plug adapter|Surge protector|Multi plug|Switch board|Wire:box|Insulation tape"],
  ["Electricals & Electronics", "Fan", "nos", "Ceiling fan|Table fan|Exhaust fan|Pedestal fan|Fan regulator|Fan capacitor|Tower fan"],
  ["Electricals & Electronics", "TV Remote", "nos", "TV remote|AC remote|Set top box remote|Universal remote"],
  ["Electricals & Electronics", "Home Appliances", "nos", "Mixer grinder|Iron|Toaster|Kettle|Induction cooktop|Water heater|Heater|Air fryer|Microwave|Vacuum cleaner|Water purifier filter|Hair dryer|Sandwich maker|Rice cooker|Juicer|Blender|Chimney filter|Room heater|Trimmer|Air cooler|Electric kettle|Gas stove|Gas regulator"],

  ["Health", "Medicines", "pkt", "Paracetamol|Cough syrup:nos|Antacid|Pain relief spray:nos|Pain balm:nos|ORS|Antiseptic cream:nos|Cold tablets|Eye drops:nos|Bandage|Cotton roll|Dettol:nos|Digene|Vicks:nos|Band aid|Thermometer:nos|Glucose D|Electral|Crocin|Cetirizine|Betadine|Volini spray"],
  ["Health", "Supplements", "nos", "Multivitamin|Vitamin D|Vitamin C|Omega 3|Calcium|Protein powder:kg|Iron tablets|B12|Zinc|Probiotics|Whey protein:kg|Creatine|Isabgol|Chyawanprash:nos"],

  ["Health", "Eye care", "nos", "Spectacles|Spectacle frame|Spectacle lenses|Progressive lenses|Reading glasses|Computer glasses|Contact lenses:box|Lens solution|Lens case|Spectacle case|Eye test"],
  ["Lifestyle", "Accessories / Gadgets", "nos", "Sunglasses"],
  ["Lifestyle", "Grooming / Salon", "nos", "Haircut|Hair spa|Facial|Waxing|Threading|Manicure|Pedicure|Shaving kit|Beard oil|Beard trimmer"],
  ["Lifestyle", "Skincare / Cosmetics", "nos", "Moisturiser|Face serum|Face mask|Kajal|Lipstick|Foundation|Compact powder|Nail polish|Makeup remover|Toner|Eyeliner|Mascara|Sunscreen SPF|Face scrub"],
];

const UNITS = new Set(["kg", "g", "ltr", "ml", "nos", "pkt", "dozen", "box"]);
export const STARTER_ITEMS = SECTIONS.flatMap(([cat, sub, unit, names]) => names.split("|").map(raw => {
  const [name, u] = raw.split(":");
  return { cat, sub, unit: u && UNITS.has(u) ? u : unit, name: name.trim() };
}));
