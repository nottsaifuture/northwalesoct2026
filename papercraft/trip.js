// The trip: five days, each its own pop-up page. kind = which landmark scene.js builds. q = map search (same as the main site).
const SWIM = { kind: 'pool', sign: 'Splashaway Bay', zh: '朝早游水', en: 'Splashaway Bay', text: '09:30 喺度假村泳池開始新一日。', q: 'Splashaway Bay Hafan y Môr Holiday Park' };
export const DAYS = [
  { d: 19, wd: '一', zh: '出發！抵達北威爾斯', world: 'meadow', stops: [
    { kind: 'home', sign: 'Nottingham', zh: '出發', en: 'Nottingham', text: '行李上車，五日北威爾斯之旅開始。', q: 'Nottingham' },
    { kind: 'timber', sign: 'Shrewsbury', zh: '中途小休', en: 'Shrewsbury', text: '黑白木屋老街：High St、Wyle Cop、Grope Ln、St Alkmund’s Church。（另一選擇：Abergele）', q: 'Shrewsbury town centre' },
    { kind: 'caravan', sign: 'No. 150', zh: '我哋嘅 caravan', en: 'No. 150 Mountain View', text: '15:30 喺 Haven Hafan y Môr 集合，check-in。', q: '52.9026201,-4.3365556' },
    { kind: 'shop', sign: 'Tesco Porthmadog', zh: '買餸', en: 'Tesco Superstore', text: 'Porthmadog 入貨，LL49 9NU。', q: 'Tesco Superstore Stryd Fawr Porthmadog LL49 9NU' },
    { kind: 'train', sign: 'Heritage Railway', zh: '買火車飛', en: 'Welsh Highland Heritage Railway', text: '蒸汽火車噴住煙等我哋，LL49 9DY。', q: 'Welsh Highland Heritage Railway Porthmadog LL49 9DY' } ] },
  { d: 20, wd: '二', zh: '海邊、雪糕同小鎮', world: 'coast', stops: [
    SWIM,
    { kind: 'castle', sign: 'Criccieth', zh: '海邊午餐', en: 'Dylan’s Criccieth', text: '城堡腳下、海旁食午餐，LL52 0HU。', q: 'Dylan’s Criccieth LL52 0HU' },
    { kind: 'icecream', sign: 'Cadwaladers', zh: '雪糕時間', en: 'Cadwaladers', text: 'Castle St, Criccieth LL52 0DP。', q: 'Cadwaladers Criccieth Castle St LL52 0DP' },
    { kind: 'museum', sign: 'Lloyd George Museum', zh: '博物館', en: 'Lloyd George Museum', text: 'Llanystumdwy LL52 0SH。', q: 'Lloyd George Museum Llanystumdwy Criccieth LL52 0SH' },
    { kind: 'books', sign: 'Browsers Bookshop', zh: '行書店', en: 'Browsers Bookshop', text: '73 High St, Porthmadog LL49 9EU。', q: 'Browsers Bookshop 73 High St Porthmadog LL49 9EU' },
    { kind: 'harbour', sign: 'Porthmadog Harbour', zh: '碼頭', en: 'Maritime Museum', text: 'Porthmadog 碼頭睇船，LL49 9LU。', q: 'Porthmadog Maritime Museum The Harbour LL49 9LU' } ] },
  { d: 21, wd: '三', zh: '入山探銅礦', world: 'mountain', stops: [
    SWIM,
    { kind: 'mine', sign: 'Sygun Copper Mine', zh: '地底探險', en: 'Sygun Copper Mine', text: '自助遊礦洞，毋須預約，LL55 4NE。', q: 'Sygun Copper Mine Beddgelert' },
    { kind: 'bridge', sign: 'Beddgelert', zh: '石橋小村', en: 'Beddgelert', text: '行村仔、沿河散步。', q: 'Beddgelert' },
    { kind: 'prom', sign: 'Pwllheli', zh: '海港同長廊', en: 'Pwllheli', text: '返 caravan 途中行市鎮、海港、海濱長廊。', q: 'Pwllheli' },
    { kind: 'caravan', sign: 'No. 150', zh: '返 caravan 休息', en: 'No. 150 Mountain View', text: '一日完滿，早啲瞓。', q: '52.9026201,-4.3365556' } ] },
  { d: 22, wd: '四', zh: '湖、瀑布同大壩', world: 'forest', stops: [
    SWIM,
    { kind: 'mound', sign: 'Tomen y Bala', zh: '古堡土丘', en: 'Tomen y Bala', text: '行上土丘睇 Bala 全景，LL23 7RS。', q: 'Tomen y Bala LL23 7RS' },
    { kind: 'waterfall', sign: 'Rhiwargor', zh: '瀑布', en: 'Rhiwargor Waterfall', text: '上山行約 20–25 分鐘，濕滑要小心。', q: '52.805063,-3.536063' },
    { kind: 'dam', sign: 'Lake Vyrnwy Dam', zh: '石砌大壩', en: 'Lake Vyrnwy Dam', text: '湖上塔樓好似童話城堡，SY10 0LR。', q: 'Lake Vyrnwy Dam SY10 0LR' },
    { kind: 'town', sign: 'Dolgellau', zh: '回程小休', en: 'Dolgellau', text: '深灰石屋小鎮，落車伸展吓。', q: 'Dolgellau' } ] },
  { d: 23, wd: '五', zh: '最後一游，返屋企', world: 'golden', stops: [
    { ...SWIM, zh: '最後一次游水', text: '09:30 再游一次，執好行李先。' },
    { kind: 'shop', sign: 'Tesco Abergele', zh: '中途補給', en: 'Tesco Abergele', text: 'Market Street LL22 7AA，免費泊 3 小時。', q: 'Tesco Abergele Superstore Market Street LL22 7AA' },
    { kind: 'outlet', sign: 'Cheshire Oaks', zh: '行 Outlet', en: 'Designer Outlet Cheshire Oaks', text: '140 幾間舖，CH65 9JJ。', q: 'Designer Outlet Cheshire Oaks Kinsey Rd CH65 9JJ' },
    { kind: 'home', sign: 'Home', zh: '返到屋企', en: 'Nottingham', text: '旅程完滿結束，下次再嚟！', q: 'Nottingham' } ] },
];
