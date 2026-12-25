// Game content: places, items, recipes, shops, vehicles, NPCs and missions.
// Edit this file to add content; the systems read everything from here.

export const WORLD = 1200;            // metres, centred on 0,0
export const HALF = WORLD / 2;

export const PLACES = {
  village:   { name: 'Willowbrook Village', x: 0, z: 40, r: 85 },
  city:      { name: 'Port Sterling City', x: 320, z: -40, r: 130 },
  farm:      { name: 'Sunny Acre Farm', x: -105, z: 150, r: 45 },
  forest:    { name: 'Whisperwood Forest', x: -265, z: -30, r: 130 },
  jungle:    { name: 'Emerald Jungle', x: -300, z: 265, r: 130 },
  temple:    { name: 'Temple of the Four Suns', x: -320, z: 290, r: 40 },
  ruins:     { name: 'Abandoned Ironworks', x: -390, z: -240, r: 55 },
  cave:      { name: 'Hollow Echo Cave', x: -60, z: -400, r: 55 },
  falls:     { name: 'Silverveil Falls', x: 122, z: -318, r: 35 },
  eagle:     { name: "Eagle's Rest", x: -205, z: -300, r: 28 },
  bridge:    { name: 'Old River Bridge', x: 148, z: 36, r: 25 },
  beach:     { name: 'Coral Beach', x: 30, z: 408, r: 80 },
  isle:      { name: 'The Secret Isle', x: -40, z: 548, r: 45 },
};

// Where fast travel sets you down in each place (open, dry ground).
export const TRAVEL = {
  village: [-4, 56], city: [320, 24], farm: [-104, 156], forest: [-265, -30], jungle: [-300, 265], temple: [-320, 303],
  ruins: [-398, -236], cave: [-60, -350], falls: [110, -306], eagle: [-205, -300], bridge: [105, 36], beach: [16, 395], isle: [-40, 546],
};

// Paid shifts: visit each spot and press E. One shift of each job per game day.
export const JOBS = {
  courier: { name: 'Village Courier', boss: 'Courier Finn', pay: 60, task: 'Drop letters at the three green markers around the village.', spots: [[-4, 30], [9, -20], [30, 46]] },
  farmhand: { name: 'Farm Hand', boss: 'Farmer Odo', pay: 80, task: 'Tend the three green markers on Sunny Acre Farm.', spots: [[-100, 146], [-108, 140], [-100, 134]] },
  cleaner: { name: 'City Cleaner', boss: 'Ms. Ortega', pay: 120, task: 'Clean the three green markers in Port Sterling.', spots: [[300, -40], [320, -10], [340, -40]] },
};

export const BUSINESSES = {
  stall: { name: 'Market Stall', price: 200, income: 30 },
  farmstand: { name: 'Farm Stand', price: 450, income: 75 },
  cafe: { name: 'City Café', price: 900, income: 160 },
};

// Landmarks counted by the "Discover landmarks" side mission.
export const LANDMARKS = ['city', 'farm', 'forest', 'temple', 'ruins', 'falls', 'eagle', 'beach'];

export const ITEMS = {
  apple:      { name: 'Apple', cat: 'Food', icon: '🍎', food: 18 },
  bread:      { name: 'Bread', cat: 'Food', icon: '🍞', food: 35, price: 8 },
  trailmix:   { name: 'Trail Mix', cat: 'Food', icon: '🥜', food: 30, stamina: 50 },
  water:      { name: 'Water Bottle', cat: 'Water', icon: '💧', water: 40, price: 5 },
  bandage:    { name: 'Bandage', cat: 'Food', icon: '🩹', health: 35, price: 15 },
  shovel:     { name: 'Shovel', cat: 'Tools', icon: '⛏️', tool: true, price: 30 },
  axe:        { name: 'Axe', cat: 'Tools', icon: '🪓', tool: true, price: 40 },
  sword:      { name: 'Sword', cat: 'Tools', icon: '🗡️', tool: true, price: 90 },
  torch:      { name: 'Torch', cat: 'Tools', icon: '🔥', tool: true },
  rod:        { name: 'Fishing Rod', cat: 'Tools', icon: '🎣', tool: true, price: 20 },
  sardine:    { name: 'Sardine', cat: 'Food', icon: '🐟', food: 15, sell: 4 },
  trout:      { name: 'River Trout', cat: 'Food', icon: '🐠', food: 30, sell: 9 },
  carp:       { name: 'Golden Carp', cat: 'Food', icon: '🐡', food: 50, health: 20, sell: 40 },
  campfire:   { name: 'Campfire Kit', cat: 'Tools', icon: '🏕️' },
  rustykey:   { name: 'Rusty Key', cat: 'Keys', icon: '🗝️' },
  wood:       { name: 'Wood', cat: 'Materials', icon: '🪵' },
  stone:      { name: 'Stone', cat: 'Materials', icon: '🪨' },
  herb:       { name: 'Healing Herb', cat: 'Materials', icon: '🌿' },
  cloth:      { name: 'Cloth', cat: 'Materials', icon: '🧵', price: 6 },
  ore:        { name: 'Iron Ore', cat: 'Mission Objects', icon: '⚙️' },
  package:    { name: 'Parcel', cat: 'Mission Objects', icon: '📦' },
  mapscrap:   { name: 'Treasure Map', cat: 'Mission Objects', icon: '🗺️' },
  treasure:   { name: 'Golden Chalice', cat: 'Treasure', icon: '🏆' },
  crown:      { name: 'Crown of the Isle', cat: 'Treasure', icon: '👑' },
  gem:        { name: 'Ruby', cat: 'Treasure', icon: '♦️' },
  crystal:    { name: 'Star Crystal', cat: 'Collectibles', icon: '🔮' },
  statuette:  { name: 'Golden Statuette', cat: 'Collectibles', icon: '🗿' },
};

export const RECIPES = [
  { out: 'torch', need: { wood: 2, cloth: 1 } },
  { out: 'bandage', need: { herb: 2, cloth: 1 } },
  { out: 'trailmix', need: { apple: 2, herb: 1 } },
  { out: 'campfire', need: { wood: 3, stone: 3 } },
  { out: 'sword', need: { wood: 2, stone: 5 } },
];

export const VEHICLES = {
  bike:   { name: 'Bicycle', type: 'bicycle', at: [14, 58, 1.6], free: true, max: 12, acc: 7, turn: 2.2 },
  car:    { name: 'Roadster', type: 'car', at: [24, 26, 1.57], unlock: 'm2', price: 150, max: 27, acc: 12, turn: 1.8, color: 0xd63a2f },
  moto:   { name: 'Trail Motorcycle', type: 'moto', at: [-22, 18, -1.57], unlock: 'm4', price: 200, max: 31, acc: 16, turn: 2.2, color: 0x2255cc },
  tractor:{ name: 'Farm Tractor', type: 'tractor', at: [-92, 140, 0], unlock: 'm3', price: 120, max: 10, acc: 6, turn: 1.5, color: 0x2f8f3a },
  boat:   { name: 'Skiff', type: 'boat', at: [34, 466, 0], unlock: 'm2', price: 180, max: 17, acc: 7, turn: 1.4, color: 0xf2f2f2 },
  sports: { name: 'Falcon GT', type: 'car', at: [276, 16, 0], price: 600, max: 40, acc: 19, turn: 2.0, color: 0xf2b01e },
};

export const OUTFITS = {
  default: { name: 'Classic', color: 0xffffff, price: 0 },
  crimson: { name: 'Crimson', color: 0xff9a8a, price: 80 },
  forest:  { name: 'Ranger Green', color: 0xa6e59a, price: 80 },
  ocean:   { name: 'Deep Ocean', color: 0x8fbcff, price: 120 },
  gold:    { name: 'Golden Legend', color: 0xffd766, price: 400 },
};

export const CHARACTERS = [
  { id: 'rogue', name: 'Ari', role: 'Scout', perk: '+10% speed' },
  { id: 'knight', name: 'Bren', role: 'Guardian', perk: '+20 max health' },
  { id: 'mage', name: 'Selin', role: 'Scholar', perk: '+15% XP' },
  { id: 'barbarian', name: 'Toru', role: 'Trailblazer', perk: '+20 max stamina' },
];

export const NPCS = [
  { id: 'elder', name: 'Elder Mira', role: 'Mission giver', model: 'mage', at: [6, 34], roam: 4, tint: 0xd8c8ff,
    lines: ['Willowbrook has stood here for three hundred years. Older secrets sleep around it.'] },
  { id: 'shop', name: 'Nila', role: 'Shopkeeper', model: 'rogue', at: [-17, 45], roam: 1, tint: 0xffd0a0, shop: ['bread', 'water', 'cloth', 'bandage', 'shovel', 'axe', 'rod'],
    lines: ['Fresh bread, clean water, sturdy tools. What will it be?'] },
  { id: 'smith', name: 'Bram the Smith', role: 'Villager', model: 'barbarian', at: [30, 54], roam: 3,
    lines: ['A forge is only as good as its iron.'] },
  { id: 'healer', name: 'Healer Ysa', role: 'Villager', model: 'mage', at: [-28, 72], roam: 3, tint: 0xa8ffb8, offers: 'herbs',
    lines: ['Green herbs grow in the meadows and at the forest edge.'] },
  { id: 'post', name: 'Courier Finn', role: 'Mission giver', model: 'knight', at: [12, 78], roam: 3, tint: 0xffb0b0, offers: 'deliver',
    lines: ['My legs are tired and the post never stops.'] },
  { id: 'kid', name: 'Little Tam', role: 'Friend', model: 'rogue_hooded', at: [-6, 66], roam: 8, scale: 0.65, offers: 'statues',
    lines: ['I bet you cannot find ALL the golden statuettes!'] },
  { id: 'racer', name: 'Zed', role: 'Racer', model: 'rogue', at: [30, 20], roam: 2, tint: 0x99ddff, offers: 'race',
    lines: ['The road to the city and back. Think you are quick?'] },
  { id: 'fisher', name: 'Old Koa', role: 'Fisherman', model: 'barbarian', at: [16, 400], roam: 3, tint: 0xbfe0ff, shop: ['rod', 'water', 'bread', 'shovel'],
    lines: ['The sea keeps what it takes. The sand, not always.'] },
  { id: 'traveller', name: 'Wanderer Oss', role: 'Traveller', model: 'rogue_hooded', at: [-150, -18], roam: 14, tint: 0xd0b090,
    lines: ['I found a rusty key near the old stump north of here. Too nervous to try it at the Ironworks.'] },
  { id: 'pip', name: 'Pip', role: 'Lost child', model: 'rogue', at: [-318, -72], roam: 1, scale: 0.62, tint: 0xffff99,
    lines: ['The wolves... I could not find the path home.'] },
  { id: 'clerk', name: 'Ms. Ortega', role: 'City clerk', model: 'mage', at: [268, -52], roam: 6, tint: 0xffc0e0, shop: ['water', 'bread', 'bandage', 'axe', 'sword', 'cloth'],
    lines: ['Port Sterling welcomes you. The garage on Harbor Street sells a very fast car.'] },
  { id: 'farmer', name: 'Farmer Odo', role: 'Villager', model: 'barbarian', at: [-104, 160], roam: 8, tint: 0xd8ffc0,
    lines: ['Best apples in the valley. Help yourself.'] },
  { id: 'v1', name: 'Lena', role: 'Villager', model: 'mage', at: [-12, 20], roam: 16, lines: ['Lovely day, is it not?', 'The bridge east leads to the city.'] },
  { id: 'v2', name: 'Jory', role: 'Villager', model: 'knight', at: [18, 44], roam: 18, lines: ['Press M if you lose your way. Even I do.'] },
  { id: 'c1', name: 'Marco', role: 'Citizen', model: 'rogue', at: [300, -10], roam: 25, lines: ['Traffic is light today.'] },
  { id: 'c2', name: 'Priya', role: 'Citizen', model: 'mage', at: [345, -75], roam: 25, tint: 0x90e0d0, lines: ['I hear the old Ironworks is haunted.'] },
  { id: 'c3', name: 'Theo', role: 'Citizen', model: 'knight', at: [360, 10], roam: 22, tint: 0xc0c0ff, lines: ['The waterfall north of the bridge is worth the walk.'] },
];

// ---------------------------------------------------------------- missions
// Step types: visit, talk, collect, dig, escort, puzzle, chest, deliver, race, discover.
export const MISSIONS = [
  { id: 'm1', main: true, title: 'Explore the Village', location: 'village',
    desc: 'Get to know Willowbrook before the adventure begins.',
    reward: { xp: 100, coins: 30, items: { shovel: 1 } },
    steps: [
      { t: 'visit', at: [0, 48], r: 6, text: 'Visit the village well' },
      { t: 'talk', npc: 'shop', text: 'Say hello to Nila at the shop', lines: ['New face! Take care of yourself out there. Food and water matter.'] },
      { t: 'talk', npc: 'elder', text: 'Speak with Elder Mira', lines: ['You have good eyes. I have a task for them.', 'Take this shovel. Old Koa at the beach has heard of a lost treasure.'] },
    ] },
  { id: 'm2', main: true, title: 'The Missing Treasure', location: 'beach',
    desc: 'A golden chalice vanished from the village long ago. Find it.',
    reward: { xp: 180, coins: 80 }, unlockText: 'Roadster and Skiff unlocked',
    steps: [
      { t: 'talk', npc: 'fisher', text: 'Ask Old Koa on Coral Beach about the treasure', give: { mapscrap: 1 }, lines: ['The chalice? My grandfather drew this scrap. The X is by the leaning palm, west of here.'] },
      { t: 'dig', at: [-52, 402], text: 'Equip the shovel and left-click on the X to dig', item: 'treasure' },
      { t: 'talk', npc: 'elder', text: 'Bring the chalice to Elder Mira', lines: ['After all these years! Keys to the roadster are yours, and Koa says take his skiff.'] },
    ] },
  { id: 'm3', main: true, title: 'A Helping Hand', location: 'village',
    desc: 'Bram the Smith cannot work without iron.',
    reward: { xp: 180, coins: 70, items: { axe: 1 } }, unlockText: 'Farm Tractor unlocked',
    steps: [
      { t: 'talk', npc: 'smith', text: 'Talk to Bram the Smith', lines: ['Three chunks of iron ore lie along the river banks. Fetch them and I will pay well.'] },
      { t: 'collect', item: 'ore', n: 3, text: 'Collect iron ore along the river' },
      { t: 'talk', npc: 'smith', text: 'Return the ore to Bram', take: { ore: 3 }, lines: ['Fine iron. Here, a proper axe. Odo says you may borrow his tractor too.'] },
    ] },
  { id: 'm4', main: true, title: 'Rescue the Lost Child', location: 'forest',
    desc: 'Pip went into Whisperwood and never came home. Wolves roam there.',
    reward: { xp: 260, coins: 100, items: { torch: 1 } }, unlockText: 'Motorcycle and Hollow Echo Cave unlocked', unlock: 'cave',
    steps: [
      { t: 'talk', npc: 'elder', text: 'Speak with Elder Mira', lines: ['Little Pip is missing in the western forest. Please hurry — and mind the wolves.'] },
      { t: 'talk', npc: 'pip', text: 'Search Whisperwood Forest for Pip', lines: ['You came! Please walk me home. Do not leave me behind.'] },
      { t: 'escort', npc: 'pip', to: [0, 40], text: 'Lead Pip back to Willowbrook' },
    ] },
  { id: 'm5', main: true, title: 'Discover the Hidden Cave', location: 'cave',
    desc: 'The rockfall on the mountain path has given way. Something glows beyond it.',
    reward: { xp: 240, coins: 100 },
    steps: [
      { t: 'visit', at: [-60, -350], r: 9, text: 'Follow the north road to the cave mouth' },
      { t: 'visit', at: [-60, -445], r: 12, text: 'Explore to the deepest chamber (press T for torch)' },
    ] },
  { id: 'm6', main: true, title: 'The Ancient Puzzle', location: 'temple',
    desc: 'The cave mural reads: “Dawn, then Noon, then Dusk, and last the Night.”',
    reward: { xp: 320, coins: 150, items: { gem: 1 } },
    steps: [
      { t: 'visit', at: [-320, 290], r: 18, text: 'Travel to the temple in the Emerald Jungle' },
      { t: 'puzzle', text: 'Light the four stones in order: Dawn, Noon, Dusk, Night' },
    ] },
  { id: 'm7', main: true, title: 'Rare Relics', location: 'falls',
    desc: 'Three Star Crystals power the old sea ward. One in the cave, one behind the falls, one in the Ironworks (locked).',
    reward: { xp: 350, coins: 180 }, unlockText: 'The sea mist lifts: the Secret Isle is open', unlock: 'isle',
    steps: [
      { t: 'collect', item: 'crystal', n: 3, text: 'Find the three Star Crystals' },
      { t: 'talk', npc: 'elder', text: 'Take the crystals to Elder Mira', lines: ['The ward answers to these. Look south — the mist is lifting from an island.'] },
    ] },
  { id: 'm8', main: true, title: 'The Secret Isle', location: 'isle',
    desc: 'No one has set foot on the isle in a century.',
    reward: { xp: 600, coins: 400 },
    steps: [
      { t: 'visit', at: [-40, 548], r: 34, text: 'Take the skiff south to the Secret Isle' },
      { t: 'chest', chest: 'isle', text: 'Open the royal chest' },
    ] },
  // side missions
  { id: 'coins', title: 'Coin Hunter', location: 'village', auto: true,
    desc: 'Gold coins are scattered all over the land.', reward: { xp: 150, coins: 100 },
    steps: [{ t: 'collect', stat: 'coinsFound', n: 40, text: 'Pick up 40 coins' }] },
  { id: 'deliver', title: 'Special Delivery', location: 'village', giver: 'post',
    desc: 'Three parcels, three doorsteps.', reward: { xp: 180, coins: 120 },
    steps: [{ t: 'deliver', to: ['farmer', 'clerk', 'fisher'], text: 'Deliver parcels (farm, city, beach)' }] },
  { id: 'statues', title: 'Hidden Treasures', location: 'village', giver: 'kid',
    desc: 'Five golden statuettes hide in the wild.', reward: { xp: 300, coins: 250 },
    steps: [{ t: 'collect', item: 'statuette', n: 5, text: 'Find the golden statuettes' }] },
  { id: 'race', title: 'River Road Rally', location: 'village', giver: 'racer', repeatable: true,
    desc: 'Drive any land vehicle through every checkpoint before time runs out.', reward: { xp: 150, coins: 90 },
    steps: [{ t: 'race', time: 110, text: 'Drive a land vehicle through the start ring, then every checkpoint',
      points: [[60, 36], [148, 36], [220, 30], [262, -40], [320, -100], [380, -40], [320, 24], [220, 30], [60, 36]] }] },
  { id: 'herbs', title: 'Remedies for the Village', location: 'village', giver: 'healer',
    desc: 'Ysa needs herbs for the winter.', reward: { xp: 140, coins: 70, items: { bandage: 3 } },
    steps: [
      { t: 'collect', item: 'herb', n: 5, text: 'Gather 5 healing herbs' },
      { t: 'talk', npc: 'healer', text: 'Bring the herbs to Ysa', take: { herb: 5 }, lines: ['Wonderful. No cough will survive this winter.'] },
    ] },
  { id: 'landmarks', title: 'Cartographer', location: 'village', auto: true,
    desc: 'Visit the great landmarks of the region.', reward: { xp: 250, coins: 150 },
    steps: [{ t: 'discover', n: 8, text: 'Discover landmarks' }] },
];

export const ACHIEVEMENTS = {
  first: ['First Steps', 'Complete your first mission'],
  wheels: ['On the Road', 'Drive a vehicle'],
  sailor: ['Sea Legs', 'Pilot the skiff'],
  swim: ['Taking the Plunge', 'Go for a swim'],
  climb: ['Head for Heights', 'Climb a ladder or cliff'],
  craft: ['Handmade', 'Craft an item'],
  angler: ['Gone Fishing', 'Catch 10 fish'],
  worker: ['First Payday', 'Finish a work shift'],
  owner: ['In Business', 'Buy a business'],
  friend: ['Best Friend', 'Adopt the puppy in Willowbrook'],
  rich: ['Full Pockets', 'Hold 500 coins'],
  lvl5: ['Seasoned Adventurer', 'Reach level 5'],
  explorer: ['Cartographer', 'Discover all landmarks'],
  legend: ['Legend of Willowbrook', 'Finish every main mission'],
};
