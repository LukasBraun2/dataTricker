// Decoy identities. Deliberately excludes health, politics, religion, sexuality,
// crime, weapons and money trouble: a false signal there could hurt you.
// Edit freely. `topics` are things to read about, `products` are things to shop for.
export const PERSONAS = {
  gardener:   { topics: ["raised bed soil mix", "when to prune hydrangeas", "companion planting tomatoes", "composting leaves"], products: ["garden hose", "pruning shears", "seed starting tray", "watering can"], sites: ["https://www.gardenersworld.com/", "https://www.thespruce.com/"] },
  woodworker: { topics: ["dovetail joint tutorial", "sharpening chisels", "workbench plans", "best wood for cutting boards"], products: ["bar clamps", "chisel set", "wood glue", "block plane"], sites: ["https://www.finewoodworking.com/", "https://www.instructables.com/"] },
  birder:     { topics: ["identify backyard birds", "warbler migration map", "how to attract finches", "owl calls"], products: ["binoculars", "bird feeder", "bird field guide", "suet cakes"], sites: ["https://www.allaboutbirds.org/", "https://www.audubon.org/"] },
  astronomer: { topics: ["meteor shower calendar", "how to find saturn", "dobsonian vs refractor", "star hopping guide"], products: ["beginner telescope", "red flashlight", "telescope eyepiece", "star chart"], sites: ["https://skyandtelescope.org/", "https://www.space.com/"] },
  knitter:    { topics: ["cable knit tutorial", "how to block a sweater", "sock heel types", "yarn weight chart"], products: ["circular knitting needles", "wool yarn", "stitch markers", "yarn bowl"], sites: ["https://www.knitty.com/", "https://www.allfreeknitting.com/"] },
  baker:      { topics: ["sourdough starter schedule", "laminated dough tips", "why bread is dense", "focaccia recipe"], products: ["dutch oven", "banneton basket", "kitchen scale", "bench scraper"], sites: ["https://www.kingarthurbaking.com/", "https://www.seriouseats.com/"] },
  railfan:    { topics: ["n scale layout ideas", "ballasting model track", "steam locomotive history", "dcc wiring basics"], products: ["ho scale track", "model train set", "miniature trees", "hobby airbrush"], sites: ["https://www.trains.com/", "https://www.railway-technology.com/"] },
  camper:     { topics: ["ultralight packing list", "how to hang a bear bag", "best knots for tarps", "campfire recipes"], products: ["sleeping pad", "camp stove", "headlamp", "dry bags"], sites: ["https://www.outdoorgearlab.com/", "https://www.backpacker.com/"] },
  guitarist:  { topics: ["pentatonic scale positions", "how to change guitar strings", "fingerpicking patterns", "tube vs solid state amp"], products: ["guitar strings", "guitar capo", "clip on tuner", "guitar stand"], sites: ["https://www.guitarworld.com/", "https://www.musicradar.com/"] },
  retrogamer: { topics: ["crt vs lcd retro games", "snes hidden gems", "game boy screen mod", "history of arcade cabinets"], products: ["retro game controller", "handheld game console", "cartridge cleaning kit", "game storage case"], sites: ["https://www.timeextension.com/", "https://www.racketboy.com/"] },
  aquarist:   { topics: ["nitrogen cycle aquarium", "low light aquarium plants", "betta tank mates", "aquascaping styles"], products: ["aquarium filter", "aquarium gravel", "fish tank heater", "aquarium test kit"], sites: ["https://www.aquariumcoop.com/", "https://www.practicalfishkeeping.co.uk/"] },
  runner:     { topics: ["couch to 5k plan", "how to pace a half marathon", "running cadence", "trail running for beginners"], products: ["running socks", "running belt", "foam roller", "reflective vest"], sites: ["https://www.runnersworld.com/", "https://www.irunfar.com/"] },
};

export const FRUGAL = {
  products: ["laptop", "wireless headphones", "running shoes", "coffee maker", "winter jacket", "vacuum cleaner", "office chair", "phone case", "bed sheets", "blender", "backpack", "monitor", "microwave", "jeans", "desk lamp"],
  // Used on search engines.
  templates: ["cheapest {p}", "{p} coupon code", "{p} clearance sale", "refurbished {p}", "used {p} under $20", "{p} price match", "is it worth paying more for {p}", "{p} cheaper alternative", "when does {p} go on sale", "free shipping {p} promo code"],
  // Used on shops, where results are also sorted by lowest price.
  shopTemplates: ["cheap {p}", "{p} clearance", "refurbished {p}", "budget {p}", "used {p}"],
  sites: ["https://slickdeals.net/", "https://www.dealnews.com/", "https://www.retailmenot.com/", "https://camelcamelcamel.com/", "https://www.backmarket.com/", "https://www.dollartree.com/"],
};

// Added to YouTube decoy searches when "positive videos" is on.
export const UPLIFTING = ["wholesome", "uplifting", "relaxing", "heartwarming", "feel good", "inspiring"];

// What the background video tab watches. Positive, educational, and clear of the
// sensitive areas listed at the top of this file.
export const EDU_VIDEOS = [
  "how stars are born documentary", "history of the printing press", "how bridges are built", "deep sea creatures documentary",
  "history of mathematics lecture", "how the moon landing worked", "secret life of bees documentary", "how airplanes fly explained",
  "ancient rome daily life", "how glaciers shaped the earth", "history of writing systems", "coral reef documentary",
  "how computers work from scratch", "great inventions that changed the world", "the physics of music", "migration of monarch butterflies",
  "how volcanoes form", "history of the bicycle", "how cities grow documentary", "life cycle of a forest",
  "how the james webb telescope works", "history of chess", "wildlife of the arctic documentary", "how languages evolve",
  "engineering of ancient pyramids", "how electricity was discovered", "the art of japanese woodworking", "story of the periodic table",
];

export const REGIONS =["com", "co.uk", "de", "ca", "com.au", "fr", "it", "es"];

const q = encodeURIComponent;
export const ENGINES = {
  google:  { label: "Google",  kind: "search", host: () => "www.google.com", url: (s) => `https://www.google.com/search?q=${q(s)}` },
  bing:    { label: "Bing",    kind: "search", host: () => "www.bing.com", url: (s) => `https://www.bing.com/search?q=${q(s)}` },
  youtube: { label: "YouTube", kind: "search", host: () => "www.youtube.com", url: (s, r, cheap, long) => `https://www.youtube.com/results?search_query=${q(s)}${long ? "&sp=EgIYAg%253D%253D" : ""}` },
  amazon:  { label: "Amazon",  kind: "shop", item: /\/dp\/[A-Z0-9]{10}/, host: (r) => `www.amazon.${r}`, url: (s, r, cheap) => `https://www.amazon.${r}/s?k=${q(s)}${cheap ? "&s=price-asc-rank" : ""}` },
  ebay:    { label: "eBay",    kind: "shop", item: /\/itm\/(.*\/)?\d{9,}/, host: (r) => `www.ebay.${r}`, url: (s, r, cheap) => `https://www.ebay.${r}/sch/i.html?_nkw=${q(s)}${cheap ? "&_sop=15" : ""}` },
  walmart: { label: "Walmart (US)", kind: "shop", item: /\/ip\//, host: () => "www.walmart.com", url: (s, r, cheap) => `https://www.walmart.com/search?q=${q(s)}${cheap ? "&sort=price_low" : ""}` },
};

// YouTube starts off because decoys would visibly wreck your recommendations.
export const DEFAULTS = {
  enabled: false,
  sessionsPerDay: 20,
  frugalPercent: 50,
  startHour: 8,
  endHour: 23,
  region: "com",
  cleanHistory: true,
  videoLong: true,
  videoPositive: true,
  videoWatcher: false,
  engines: { google: true, bing: true, youtube: false, amazon: true, ebay: true, walmart: false },
};
