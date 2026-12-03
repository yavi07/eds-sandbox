/* eslint-disable */
/* global WebImporter */
// Meaningful alt text for source images that have none (the source site ships them with alt="").
// Keyed by the image file name (last path segment, without query); applied only when the image
// has no alt text of its own, so authored or source alt text always wins.

const ALT_TEXT = {
  // About Us: contributor and guide portraits
  'stacey-roswells.jpeg': 'Stacey Roswells holding a camera up to her eye',
  'alex-iby-343837.jpeg': 'Jake Hammer in sunglasses in front of a glowing neon sign',
  'ian-provo.jpeg': 'Ian Provo in a beanie and ski goggles on a snowy mountain',
  'jacob-wester.jpeg': 'Portrait of Jacob Wester in a grey hoodie',
  'ayo-ogunseinde-237739.jpeg': 'Sofia Sjöberg in a red jacket and sunglasses looking over her shoulder',
  'justin-barr.jpeg': 'Justin Barr with a full beard, knit beanie and wool scarf',
  'kumar-selvaraj.jpeg': 'Kumar Selveraj smiling in front of a turquoise lake and green hills',
  // Adventures
  'adam-wilson-642203-unsplash.jpeg': 'Hands pouring craft beer from taps with skateboard-deck tap handles',
  'equipment-4.jpeg': 'Climbing gear laid out on rock: helmet, rope, climbing shoes and carabiners',
  'adobe-waadobe-wa-mg-2466.jpeg': 'Still riverside water at dusk with silhouetted trees on the bank',
  'equipment-6.jpeg': 'Backpack, rolled sleeping mat and sun hat on rocks beside a forest river',
  'hiking-campaign.jpeg': 'Hiker with trekking poles below a snow-capped peak',
  'surfing-5.jpeg': 'Surfer riding inside a curling turquoise wave',
  'surfing-2.jpeg': 'Surfboard lying on the sand under palm trees',
  'sequoiaside.jpeg': 'Blue mountain bike helmet',
  'blast.jpeg': 'Compact black mini bike pump',
  'mx121.jpeg': 'Pair of flat bike pedals with orange reflectors',
  // Magazine: Arctic Surfing
  'surfer-back-from-the-ocean.jpeg': 'Surfer in a hooded wetsuit carrying his board along a rocky Arctic shore',
  'surfer-wave-02.jpeg': 'Surfer carving a breaking wave under dark storm clouds',
  'majestic-rainbow.jpeg': 'Rainbow over rugged sunlit mountains in Lofoten',
  'northern-lights.jpeg': 'Green northern lights over dark mountains and a starry sky',
  // Magazine: LA skateparks
  'robson-hatsukami-morgan-280159.jpeg': 'Skateboarder airborne above a concrete bowl at sunset as onlookers watch',
  // Magazine: Ski Touring
  'skitouring1sjoeberg.jpeg': 'Two ski tourers climbing a snowy slope above a fjord',
  'skitouring5sjoeberg.jpeg': 'Lone ski tourer climbing a vast snow-covered mountain face',
  'skitouring3sjoeberg.jpeg': 'Golden evening light on a steep snowy ridge',
  'skitouring6sjoeberg.jpeg': 'Ski tourers carrying skis along a rocky lakeshore',
  'skitouring8sjoeberg.jpeg': 'Person with arms raised on a beach at dusk facing snowy mountains',
  // Magazine: Western Australia
  'adobe-waadobe-wa-b6a7083.jpeg': 'Person jumping into a deep green pool in a red rock gorge',
  'adobe-waadobe-wa-mg-3094.jpeg': 'Camper van parked beside a campfire under a starry night sky',
  'adobe-waadobe-wa-mg-3851.jpeg': 'Surfer riding a barreling wave off a rocky Western Australian point',
};

const fileName = (src) => {
  try { return decodeURIComponent(new URL(src, 'https://wknd.site').pathname.split('/').pop()); }
  catch { return ''; }
};

// eslint-disable-next-line no-unused-vars
export default function transform(hookName, element, payload) {
  if (hookName !== 'afterTransform' || !element) return;
  element.querySelectorAll('img').forEach((img) => {
    if ((img.getAttribute('alt') || '').trim()) return;
    const alt = ALT_TEXT[fileName(img.getAttribute('src') || '')];
    if (alt) img.setAttribute('alt', alt);
  });
}
