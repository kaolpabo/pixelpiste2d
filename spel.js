'use strict';
// =====================================================================
// pixelpiste2d – startversion
// Scenen är BRED x HOJD bildpixlar (liggande format). Spelets mått räknas
// i "logiska pixlar" där en bildpixel är LCELL x LCELL. När canvasen ritas
// väljer vi en heltalsstorlek i riktiga skärmpixlar per bildpixel, så att
// alla pixlar blir lika stora och skarpa oavsett skärm (se anpassa()).
// =====================================================================

// ---------- Inställningar ----------
const LCELL = 6;                      // logiska pixlar per bildpixel
// Scenens storlek i bildpixlar (liggande). Telefon: 128x60, figuren (17 px hög)
// är då ca 28 % av höjden. Dator (mus och stor skärm): 1,5 gånger större scen,
// alltså mer utzoomat, figuren ca 19 % av höjden. Figur, hinder, hopp och fart är
// lika många pixlar på båda; datorn ser bara mer av backen.
const DATOR = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const SKALA = DATOR ? 1.5 : 1;
const sk = v => Math.round(v * SKALA);
const BRED = sk(128), HOJD = sk(60);
const W = BRED * LCELL, H = HOJD * LCELL;
// På telefon och surfplatta ligger scenen inom den säkra ytan (inte under kameran eller hemstrecket), och
// himmel, berg och snö ritas vidare ut till skärmens kanter i samma pixlar. KANT = så många extra bildpixlar åt
// vänster, höger, uppåt och neråt (anpassa). Alla lägen räknas i scenen, så extra pixlar har minus eller > BRED.
const KANT = { v: 0, h: 0, o: 0, n: 0 };

const params = new URLSearchParams(location.search);
// Alla dukar ritar i sRGB, bildernas färgrymd, så att färgerna inte sträcks ut på iPhones breda skärm (ägaren)
const SRGB = { colorSpace: 'srgb' };
// Skidljudet medan gubben åker (ägarens tre slingor 2026-12-24, 4 sekunder var). Ett eget
// ljudspår som hörs när musiken är avstängd och aldrig blandas med den (ägaren); medMusik: true spelar det även ihop med
// musiken. volym: hur starkt det låter (0-1), ska ligga under effekterna. fran: från hur stor del av fartökningen lagret tar över (0 = startfarten, 1 = högsta
// farten). byte: övertoning mellan lagren, ut: tonas bort (hopp, krasch, paus), in: tonas in, landa: väntan efter landning.
const SKIDLJUD = {
  volym: 0.25,
  medMusik: false,
  lager: [
    { namn: 'bromsa', fil: 'fx_skidor_bromsa.wav', fran: 0 },
    { namn: 'glid', fil: 'fx_skidor_glid.wav', fran: 0.35 },
    { namn: 'fart', fil: 'fx_skidor_fart.wav', fran: 0.8 },
  ],
  byte: 0.5, ut: 0.15, in: 0.08, landa: 0.05,
};
// iPhone och iPad visar färgerna starkare än de flesta datorskärmar, så att de ser ut som neon (ägaren). Där dämpas
// mättnaden till FARG procent med ett CSS-filter; bilderna ändras inte. ?farg=70 provar ett annat värde (100 = som bilderna).
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
// Bara mindre mättnad gjorde himlen lilagrå (ägaren), så TON vrider färgerna några grader från lila mot blått och LJUS
// (procent) håller dem klara. ?ton=8 och ?ljus=102 provar andra värden.
const fargval = (namn, ios, annars, minst, storst) => {
  const v = parseFloat(params.get(namn));
  return Number.isFinite(v) ? Math.max(minst, Math.min(storst, v)) : IOS ? ios : annars;
};
const FARG = fargval('farg', 88, 100, 0, 100), TON = fargval('ton', 8, 0, -30, 30), LJUS = fargval('ljus', 102, 100, 80, 120);
if (FARG !== 100 || TON || LJUS !== 100) {
  const rot = document.documentElement;
  rot.classList.add('dampad');
  rot.style.setProperty('--fargfilter', `saturate(${FARG / 100}) hue-rotate(${-TON}deg) brightness(${LJUS / 100})`);
}

// Kläder som låses upp av hur långt man kommer i backen (ägaren 2026-12-22).
// poang: så många poäng i ett och samma åk (flingor: N i stället för poang går också, räknat
// sammanlagt). val: plaggen som öppnas. LASTEXT visas vid varje upplåsning (ägarens text)
// och får bara innehålla tecken som finns i TECKEN.
// figur: en hel figur som öppnas (FIGURTEXT visas då).
const LASTEXT = 'Nytt plagg upplåst!', FIGURTEXT = 'Ny figur upplåst!';
const LASTA = [
  { id: 'glittermossor', plagg: 'mossa', val: ['bla_monster', 'mint_monster', 'rosa_monster'], poang: 200 },
  { id: 'militarbyxor', plagg: 'byxor', val: ['militar'], poang: 250 },
  { id: 'silverbyxor', plagg: 'byxor', val: ['disco_silver'], poang: 350 },
  { id: 'hatt', plagg: 'mossa', val: ['hatt'], poang: 400 },
  { id: 'guldbyxor', plagg: 'byxor', val: ['disco_guld'], poang: 500 },
  { id: 'klanning', plagg: 'troja', val: ['klanning'], poang: 700 },
  { id: 'krona', plagg: 'mossa', val: ['krona'], poang: 700 },
  { id: 'frack', plagg: 'troja', val: ['frack'], poang: 800 },
  { id: 'caesar', figur: 'caesar', poang: DATOR ? 550 : 500 },
  { id: 'tycho', figur: 'tycho', poang: 650 },
];
// Citat som gubben säger i en pratbubbla efter kraschen (ägarens texter). Ett slumpas fram,
// aldrig samma två gånger i rad. inte: figurer som aldrig säger citatet, bara: de enda som gör det. Skriv som vanligt;
// spelet gör om till stora bokstäver, och alla tecken måste finnas i TECKEN.
const CITAT = {
  // figurer som bara säger sina egna citat (ägaren): efter ett rekord och efter en krasch
  egna: {
    katt: { rekord: 'Mjau!', krasch: 'Mjau!' },
    caesar: { rekord: 'Veni, vidi, vici!', krasch: 'Veni, vidi, defeci.' },
    tycho: { rekord: 'Rekord! Detta är större än supernovan 1572.', krasch: 'Samma sak hände älgen...' },
  },
  rekord: [
    { text: 'Nytt rekord! Snabbare än en sjuåring utan stavar!' },
    { text: 'Rekordtid i backen. Nu ska jag bara försöka komma ikapp knattegruppen.' },
    { text: 'Rekordtid i pisten! 90 % nyvallade skidor, 10 % ren panik och 0 % bromsteknik.' },
    { text: 'Toppfart noterad! Kanske var det medvind, kanske var det lukten av varm choklad med vispgrädde vid dalstationen.' },
    { text: 'Rekord! Noll vindmotstånd, full våffelvittring.' },
  ],
  krasch: [
    { text: 'Risken jag tog var beräknad, men hjälp vad jag är dålig på matte.', inte: ['brun_gron'] },   // aldrig M ...
    { text: 'Det var inte en krasch. Det var en oplanerad energiomvandling.', bara: ['brun_gron'] },    // ... som säger det här i stället
    { text: 'Tappade staven, skidan och värdigheten.' },
    { text: 'Stod längre i liftkön än på skidorna.' },
    { text: 'Aj! Det måste ha varit det näst sista åket!' },
  ],
};
// Repliker som figuren ibland ropar när den hoppar (ägarens texter): bara text, ingen ruta.
// Wihoo (flera: true) kan komma när som helst: chans = hur ofta ett hopp ger det, vila = minsta
// tid mellan två repliker (sekunder). De andra kommer precis efter starten, men bara i vissa åk
// (ägaren): när åket startar lottas om det blir en alls (ibland) och vilken. Den syns nar sekunder
// in i åket, i startTid sekunder. Högst en per åk, aldrig samma två gånger i rad. tid: hur länge Wihoo syns. bara/inte som i CITAT.
const HOPPREPLIK = { chans: 0.04, vila: 20, ibland: 0.4, nar: 0.4, startTid: 2.4, tid: 1.6, storlek: 0.7,
  // de här säger alltid samma sak när åket startar, i varje åk, och aldrig något annat i backen (ägaren)
  egna: { caesar: 'Tärningen är kastad!', tycho: 'Här kommer en ny stjärna på himlen: jag!' }, perTecken: 0.08, repliker: [
  { text: 'Wihoo!', inte: ['katt'], flera: true },
  { text: 'Gulaschen kallar!', inte: ['katt'] },
  { text: 'Är det doften av våfflor?', inte: ['katt'] },
  { text: 'Se upp för sessan!', bara: ['ljus_rosa'] },   // A-S
  { text: 'Ôj!', bara: ['blond_bla'] },                  // Ph
  { text: 'Mjau!', bara: ['katt'] },                     // katten säger bara det här
] };
// Easter egg (ägarens texter): trycker man på gubben på figurskärmen säger den något i en
// pratbubbla över egenskaperna. Flera citat: slumpas, aldrig samma två gånger i rad.
// tid: sekunder den syns, plus perTecken så att långa citat hinner läsas.
const FIGURCITAT = { tid: 2, perTecken: 0.036, storlek: [1, 0.5], citat: {
  ljus_rosa: ['Offpist är bara pist som inte har träffat mig än.', 'Det spelar ingen roll hur fort man åker. Alla får lika varm choklad.'],   // A-S
  brun_lila: ['Jag är sjuk på det sätt som kräver ett åk eller två.'],   // Pa
  blond_rosa: ['Varje fall är bara ett lyckat hopp utan landning.'],   // B
  brun_gron: ['Oavsett hur mörkt livet är så är det alltid ljust i kylskåpet.', 'De som tror att de vet bäst är en plåga för oss som vet bäst.'],   // M
  blond_orange: ['Bromsa är för fegisar.', 'Jag är en storslalom. Du är bara en liten sväng.'],   // m. M
  blond_bla: ['Sponsor: Pappa AB.', 'Det var puder i backen så jag sjukanmälde mig!'],   // Ph
  caesar: ['Jag är ingen kejsare, bara en man med stil.', 'Även du, snödrivan?'],
  tycho: ['Esse quam videri', 'Jag saknar min älg.'],
  katt: ['Jag ber om mys men allt jag får är "Pys!"'],   // Z
} };
// Flingmätaren uppe till vänster: en rad med fem små flingor. De första fem fångsterna
// fyller dem, de nästa fem lägger en intensivare färg ovanpå, en i taget. Vid tio står den
// full en stund (toms) och börjar sedan om.
const MATARE = {
  x: 3, y: 3, steg: 6, antal: 5,      // bildpixlar
  tom: 0.38,                          // tom flinga: så stor del av flingans färg, resten är bakgrunden
  blink: { tid: 0.48, takt: 0.08 },   // den nyss fyllda blinkar i vitt (sekunder)
  toms: 2,                            // sekunder som den fulla mätaren står kvar efter tio
};

// Snöflingor att fånga. mellan: hur många steg på sträckan (se POANGTAKT) det går mellan två flingor. Talet slumpas
// varje gång (minst, högst), så att man aldrig kan räkna ut när nästa kommer; i snitt ca 65.
// Flingorna ligger alltid mellan två hinder, aldrig ovanför ett (ägaren).
// ?flingor=manga ger en flinga efter varje hinder (för att testa).
const FLINGA = {
  mellan: params.get('flingor') === 'manga' ? [0, 0] : [40, 90],
  hojd: [28, 33],                     // flingans mitt över backen, bildpixlar (minst, högst)
  gung: { px: 2, tid: 2.4 },          // svävar så många bildpixlar upp och ner, sekunder per varv
  kontur: { ggr: 2, pa: 0.15, av: 0.1, farg: '#ebf0ff' },     // vit kontur runt gubben: blinkar ggr gånger (sekunder)
  gnistor: { antal: 12, fran: 4, till: 15, tid: 0.45 },       // ringen: antal, radie i bildpixlar, sekunder
};

// Spår efter skidorna (ägarens bilder, avlästa pixel för pixel): glitter vid 5, 15, 25 ... flingor
// i åket, en flamma vid 10, 20, 30 ... Glittret lämnas efter skidorna i tid sekunder.
// monster: sista kolumnen ligger precis bakom skidorna, nedersta raden under rader under skidornas
// höjd. Mönstret upprepas ända ut till bildens vänstra kant. fart: hur fort spåret glider bakåt
// jämfört med backen (1 = ligger stilla i snön). glim: varje pixel går igenom de här lägena, ett per
// takt sekunder: '' = sin egen färg, '.' = släckt, annars färgens bokstav
const SPAR_EFTER = { var: 5, tid: 4, takt: 0.12 };
const SKIDGLITTER = { under: 0, fart: 1, farger: { V: '#ffffff', R: '#f67eff', L: '#f8c9ff' }, glim: ['', '', '', { V: 'R', R: 'L', L: 'R' }], monster: [
  '.......R..................',
  '..R...........L...........',
  '.RVR..R..L................',
  '..R..........R............',
  '............RVR....R......',
  'R...R....L...R.L.....R....',
  '...RVR..............RVR...',
  '....R........R....L..R.L..',
] };
// Flamman bak på skidorna (ägarens bild 2026-12-23, avläst pixel för pixel: läge 0). Lägena visas
// efter varandra, takt sekunder var: gnistorna flyger bakåt och kanten fladdrar. Sista kolumnen
// ligger precis bakom skidorna och rad mitt (räknat från 0) i höjd med dem.
// monster: glöden. Den lossnar inne i flamman (start bildpixlar bakom skidorna), glider bakåt i
// fart gånger backens fart och svalnar på langd bildpixlar: gul, orange och till sist genomskinlig.
// De sista slut sekunderna blir spåret kortare, så att glöden tar slut samtidigt som flamman.
// kropp: från den kolumnen ritas flamman själv; gnistorna till vänster i lägena ritas bara när
// allt står stilla (minska rörelse), annars är det glöden som är gnistorna.
const SKIDFLAMMA = { under: 3, start: 7, langd: 22, slut: 0.7, kropp: 8, fart: 0.8, monster: [
  '....O............',
  '............O....',
  '.O......O........',
  '......O........O.',
  '..........OO.....',
  '...O.............',
  '.............O...',
], takt: 0.1, mitt: 3, farger: { V: '#fff4c9', G: '#fca800', O: '#ed6300' }, lagen: [[
  '......O.....OO....',
  '..O.......OOOGGG..',
  '.....O..OOOOGGGVG.',
  '.........OOGGVVVVV',
  '.......OO.OOGGVVG.',
  '...........OOGGG..',
  '......O......O....',
], [
  '.....O.....OO.....',
  '.O........OOGGGG..',
  '....O..O.OOOGGVVG.',
  '........OOOGGVVVVV',
  '......OO.OOOGGVVG.',
  '............OGGG..',
  '.....O......O.....',
], [
  '....O.............',
  'O.........OOOGGG..',
  '...O..O.OOOGGGVVG.',
  '.......OOOGGVVVVVV',
  '.....OO..OOOGGVVG.',
  '.......O...OOGGG..',
  '....O......O......',
], [
  '........O....O....',
  '.........O.OOGGG..',
  '...O...OOOOOGGGVG.',
  '........O.OGGVVVVV',
  '.......O..OOGGVVG.',
  '..........O.OGGG..',
  '.......O.....O....',
]] };

// Backens utseende: ?backe=plan | trappa | mjuk
const BACKE = ['plan', 'trappa', 'mjuk'].includes(params.get('backe')) ? params.get('backe') : 'mjuk';

// ---------- Figurer och kläder ----------
// Varje figur har sina egna bilder och sina egna plagg. Plaggen ritas ovanpå
// kroppen i den ordning de står här. Ett plaggs bild heter
// <mapp><plagg>_<val>_<pose>.png och har samma rutnät som kroppen i samma pose.
// pose: vilken bild ett plagg använder för en pose (sidhopp har samma huvud som sida).
// Lägga till ett plagg: rita filerna för alla poser och skriv in valet under 'val'.
// Lägga till en figur: fråga ägaren om storleken först (se CLAUDE.md).
// Menyn visar bara figurer och plagg som finns, så den växer av sig själv.
// De tre figurerna är ägarens nya gubbar utan mössa. Mössor, pannband och glasögon är
// lager ovanpå. Bilderna i bilder/figurer/<figur>/ är framtagna ur ägarens bilder
// (ägarens filer är oförändrade):
//   stand = stående framifrån, sida = stående från sidan + skidorna från den gamla åkbilden,
//   hopp/sidhopp/bak = ägarens hoppbilder; under glasögonen tas ansiktet från stående bilden.
//   Mössorna är det som skiljer ägarens bilder med och utan mössa, flyttade till varje pose
//   (hoppens huvud sitter en pixel åt höger, sidobilderna en åt vänster).
// En nästan genomskinlig pixel (alfa < 128) i ett lager suddar ut det som ligger under,
// t.ex. hårtestar som mössan trycker ner.
// Kroppens mittlinje i logiska pixlar från bildens vänsterkant (bildpixel x LCELL).
// sida 16x17 och sidhopp 15x17: mitt mellan benen (6,5). stand 16x16, hopp och bak 18x17: bildens mitt.
const NY_MITT = { sida: 39, stand: 48, hopp: 54, sidhopp: 39, bak: 54, duck: 39 };
// Tröja, byxor och vantar har inga egna bilder: gubbens egna plagg färgas om i kroppen
// (fargaKropp), så att formen är ägarens i alla poser. Färgerna är gubbarnas egna plus svart
// och grått (ägaren 2026-12-22). Tröjan har två färger, bålen och ärmarna, som ägaren ritat.
// Svart: ärmar och byxor är helt svarta och bålen en aning ljusare, så att armarna anas.
// morkStand: M:s mörkgröna är en annan nyans i stand-bilden än i de andra poserna.
const TYGER = {
  troja: {
    gron:   { namn: 'Grön',   farg: '#53a173', mork: '#184400', morkStand: '#003b19' },
    rosa:   { namn: 'Rosa',   farg: '#ef72ff', mork: '#791c80' },
    bla:    { namn: 'Blå',    farg: '#4b5aff', mork: '#000966' },
    lila:   { namn: 'Lila',   farg: '#b300ff', mork: '#791c80' },
    cerise: { namn: 'Cerise', farg: '#ff00b7', mork: '#4e0009' },
    orange: { namn: 'Orange', farg: '#ff8000', mork: '#4e0009' },
    svart:  { namn: 'Svart',  farg: '#1f1f24', mork: '#000000' },
    // hela dräkter (se DRAKT): byter både tröja, byxor och vantar
    klanning: { namn: 'Klänning', farg: '#ffc7fb', mork: '#e495df' },
    frack:    { namn: 'Frack',    farg: '#000000', mork: '#000000' },
  },
  byxor: {
    gron:   { namn: 'Mörkgröna', mork: '#184400', morkStand: '#003b19' },
    lila:   { namn: 'Lila',      mork: '#791c80' },
    bla:    { namn: 'Mörkblå',   mork: '#000966' },
    vinrod: { namn: 'Vinröda',   mork: '#4e0009' },
    svart:  { namn: 'Svarta',    mork: '#000000' },
  },
  vantar: {
    brun:    { namn: 'Ljusbruna', farg: '#dd8c3c' },
    magenta: { namn: 'Magenta',   farg: '#a3006f' },
    rosa:    { namn: 'Rosa',      farg: '#ff9afc' },
    rod:     { namn: 'Röda',      farg: '#ff0004' },
    gra:     { namn: 'Grå',       farg: '#8a8a8a' },
  },
};
// Mönstrade byxor (ägarens bild 2026-12-22, framifrån, avläst pixel för pixel). Rutnätet är
// 10 kolumner och 3 rader (bildens rad 13-15), punkt = tomt. Bokstäverna står i farger.
// glitter: byxorna glittrar live som glittermössorna (andel = hur många pixlar som blixtrar).
Object.assign(TYGER.byxor, {
  militar: { namn: 'Militärmönstrade', farger: { m: '#2c5530', g: '#53a173', a: '#96a49c', b: '#7ca58c' },
    monster: ['.aamgmgam.', '.mga..mga.', 'gbgm..gbmg'] },
  disco_silver: { namn: 'Silverdisco', glitter: 0.5, farger: { m: '#898989', l: '#afafaf', v: '#ffffff' },
    monster: ['.lmmlmvml.', '.mvm..lmm.', 'vmlm..mlmv'] },
  disco_guld: { namn: 'Gulddisco', glitter: 0.5, farger: { m: '#ad9f25', l: '#d7cc6d', k: '#f4eb9d', v: '#ffffff' },
    monster: ['.vmlmmmlm.', '.mkm..vmm.', 'mlmm..mkml'] },
});
// Mönstrets kolumn för bildens kolumn x i varje pose. Hoppet är stand en pixel åt höger, bak
// är spegelvänt (man ser byxorna bakifrån), och från sidan syns det högra benet.
const MONSTERKOLUMN = { stand: x => x - 3, hopp: x => x - 4, bak: x => 13 - x, sida: x => x + 1, sidhopp: x => x + 1, duck: x => x + 1 };
function monsterFarg(t, p, px, rad) {
  const r = t.monster[rad - byxRad(p)], b = r && r[MONSTERKOLUMN[p](px)];
  return t.farger[b] || Object.values(t.farger)[0];
}
// Ett omfärgat plagg: egen = gubbens egen färg, som gäller när inget är valt (null)
const tyg = (pid, namn, egen) => ({ namn, egen, farga: true,
  val: Object.fromEntries(Object.entries(TYGER[pid]).map(([id, t]) => [id, t.namn])) });
const NYA_PLAGG = ([troja, byxor, vantar]) => ({
  troja: tyg('troja', 'Tröja', troja), byxor: tyg('byxor', 'Byxor', byxor), vantar: tyg('vantar', 'Vantar', vantar),
  mossa: {
    namn: 'Mössa', inget: 'Ingen',
    val: { bla: 'Blå', gron: 'Grön', lila: 'Lila', bla_monster: 'Blå glitter', mint_monster: 'Mint glitter',
           rosa_monster: 'Rosa glitter', pannband_rod: 'Rött pannband', pannband_svart: 'Svart pannband', hatt: 'Hög hatt', krona: 'Prinsesskrona' },
    glitter: ['bla_monster', 'mint_monster', 'rosa_monster'],   // glittrar live, se GLITTER
  },
  glasogon: {
    namn: 'Glasögon',
    val: { mag: 'Magenta', bla: 'Blå', rod: 'Röd', gron: 'Grön', sol: 'Solglasögon', tunna: 'Tunna röda',
           smal_gron: 'Smala gröna', smal_gra: 'Smala grå', tonad_rod: 'Tonade röda' },   // ägarens färger på de tunnas form
  },
});
// Glittermössorna (ägarens: grundfärg, ljus färg och vita prickar) glittrar: figuren byggs
// i GLITTER.bilder lägen som visas efter varandra, GLITTER.fps per sekund. I varje läge
// blixtrar några av mössans pixlar till vitt och bleknar sedan via den ljusa färgen, och
// ägarens vita prickar slocknar ibland kort. Ägarens bild är läge 0. Vid "minska rörelse"
// står glittret still.
const GLITTER = { bilder: 8, fps: 8, andel: 0.3 };
// klader: gubbens egna färger på tröja, byxor och vantar (se TYGER)
// forsta: eget ord och värde i stället för FIKA. sist: samma sak i stället för SNACKS (ägarens)
const ny = (namn, id, staplar, klader, forsta, sist) => ({ namn, mapp: 'bilder/figurer/' + id + '/', mitt: NY_MITT, plagg: NYA_PLAGG(klader), staplar, forsta, sist });
// En egenskap är [ord, värde, antal rutor] eller [ord, text], t.ex. romerska siffror
function special(namn, id, egenskaper) {
  return { namn, mapp: 'bilder/figurer/' + id + '/', mitt: NY_MITT, plagg: {}, egenskaper };
}
// Den gamla skidåkaren (bilder/figur/) finns kvar som filer men visas inte längre.
// Ordningen är ordningen när man bläddrar med pilarna på figurskärmen. Namnen skrivs med
// ägarens pixelbokstäver (TECKEN) och får bara innehålla bokstäver som finns där.
// staplar: FIKA, FART, STYRKA, BALANS, SNACKS, 0–8 var. Bara för skojs skull,
// påverkar inte spelet. M:s värden är från ägarens skiss. A-S och PH har PLATSHÅLLARE
// tills ägaren ger sina värden.
const FIGURER = {
  brun_gron: ny('M', 'brun_gron', [6, 5, 8, 2, 4], ['gron', 'gron', 'brun'], ['IQ', 8], ['GRAVITAS', 7]),
  ljus_rosa: ny('A-S', 'ljus_rosa', [5, 6, 4, 3, 7], ['rosa', 'lila', 'magenta'], ['PIZZAZZ', 7], ['FIKA', 8]),
  blond_bla: ny('PH', 'blond_bla', [4, 7, 6, 5, 3], ['bla', 'bla', 'brun'], ['GRISCH', 1], ['HYPE', 8]),
  // ägarens tre nya 2026-12-22, staplarna är PLATSHÅLLARE. Hopp, volt och bak har ägarens huvud
  // på samma kropp som A-S (PA, B) och M (m. M), i gubbens egna färger.
  brun_lila: { ...ny('PA', 'brun_lila', [7, 4, 5, 6, 5], ['lila', 'lila', 'rosa']),
    egenskaper: [['SANGUIN', 4, 8], ['CHOLERIC', 2, 8], ['MELANCHOL', 7, 8], ['PHLEGMA', 5, 8], ['LAKTOS', 0, 8]] },   // ägarens fem egna
  blond_rosa: ny('B', 'blond_rosa', [5, 5, 7, 4, 6], ['cerise', 'vinrod', 'rosa'], ['R', 0], ['STIL', 8]),
  blond_orange: ny('m. M', 'blond_orange', [6, 6, 5, 7, 4], ['orange', 'vinrod', 'rod'], ['STEK', 6], ['SOLENERGI', 7]),
  // Katten Z (ägaren 2026-12-22): sitter på figurskärmen, står på fyra ben när den åker och
  // på bakbenen när den hoppar. Inga mössor eller glasögon: ägaren ritar egna tillbehör, som
  // läggs i plagg. Skidorna är som gubbarnas: 15 pixlar i backen, 18 i hoppet. blinkOgon: ögonens pixlar i stand.
  // bak är ritad av Claude efter den stående bilden.
  katt: { namn: 'Z', mapp: 'bilder/figurer/katt/', mitt: { sida: 45, stand: 48, hopp: 54, sidhopp: 54, bak: 54, duck: 75 },
    plagg: {}, blinkOgon: { punkter: [[7, 9], [10, 9]], farg: '#674c37' },
    // egna egenskaper (ägarens värden): ord, värde, antal rutor. Katten har nio liv.
    egenskaper: [['MJAU', 8, 8], ['GOS', 7, 8], ['LIV', 9, 9], ['VATTEN', 0, 8], ['BLÖTMAT', 8, 8]], stapelX: 96,
    extraLivChans: 0.5,   // så ofta har katten ett extra liv i ett åk (0 = aldrig, 1 = alltid), se KRASCHBLINK
    kameraExtra: 5 },   // katten är längre framåt än gubbarna: lite mer åt vänster på telefonen (KAMERA)
  // Specialgubbarna (ägarens bild 2026-12-23), låses upp på poäng (LASTA). stand och sida är ägarens
  // pixel för pixel, i bak är huvudet och ryggen ägarens. Hopp, volt och duckning är gjorda av de
  // delarna av Claude. De går inte att styla (ägaren).
  caesar: special('CAESAR', 'caesar', [['RIKEN', 'V'], ['SALLAD', 'NIHIL'], ['FRUAR', 'II'], ['KNIVAR', '¤ ¤ ¤ ¤ |||'], ['KALENDER', 'I']]),
  tycho: special('TYCHO', 'tycho', [['ÄLG', 1, 8], ['NÄSA', 2, 8], ['TELESKOP', 0, 8], ['ÖL', 8, 8], ['SUPERNOVA', 1, 8]]),
};
const POSER = ['sida', 'stand', 'hopp', 'sidhopp', 'bak', 'duck'];
// duck har sidobildens huvud på samma rader, så mössor och glasögon är sidobildens
const plaggPose = (plagg, p) => (plagg.pose && plagg.pose[p]) || (p === 'duck' ? 'sida' : p);

// Förval för varje person, som väljs med ?for=namn i adressen. Det som saknas tas
// från 'standard'. Ändrar personen något i menyn sparas det på telefonen och gäller
// sedan i stället. Använd bara förnamn eller smeknamn: repot och adressen är offentliga.
const KARAKTARER = {
  standard: { figur: 'brun_gron', mossa: null, glasogon: null },   // ägarens önskan: utan mössa och glasögon
  exempel: { glasogon: 'bla' },
};
const har = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
// Varje figur har dessutom en egen länk, för att dela spelet med olika startfigurer (ägaren): namnet med
// små bokstäver och bara bokstäver, t.ex. ?for=m, ?for=as, ?for=mm. Figurer som låses upp på poäng får
// ingen länk (ägaren), inte ens för den som har låst upp dem.
const lankNamn = namn => String(namn).toLowerCase().replace(/[^a-z0-9]/g, '');
Object.entries(FIGURER).forEach(([id, f]) => {
  const n = lankNamn(f.namn);
  if (n && !har(KARAKTARER, n) && !LASTA.some(l => l.figur === id)) KARAKTARER[n] = { figur: id };
});
const onskad = lankNamn(params.get('for') || '');
const FOR_NAMN = (onskad && har(KARAKTARER, onskad)) ? onskad : 'standard';
// ---------- Sparande ----------
// Allt sparas i localStorage under en nyckel med versionsnummer, per enhet och webbläsare.
// Går det inte att läsa eller skriva (t.ex. privat läge) fungerar spelet ändå, utan sparande.
// spar.val har ett klädval per länk (?for=namn). De äldre nycklarna (pixelpiste2d_rekord och
// pixelpiste2d_val_<namn>) läses en gång, om den nya saknar värdet.
const SPARPLATS = 'pixelpiste_v1';
function lasLagring(nyckel) { try { return localStorage.getItem(nyckel); } catch (e) { return null; } }
function lasObjekt(nyckel) {
  try { const o = JSON.parse(lasLagring(nyckel) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; }
}
const heltal = v => Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : 0;
function lasSparat() {
  const s = lasObjekt(SPARPLATS);
  return {
    flingor_totalt: heltal(s.flingor_totalt),
    rekord: heltal(s.rekord === undefined ? lasLagring('pixelpiste2d_rekord') : s.rekord),
    upplasta: LASTA.map(l => l.id).filter(id => Array.isArray(s.upplasta) && s.upplasta.includes(id)),
    musik: s.musik !== false,          // musiken är på tills man stänger av den med notknappen
    duckat: s.duckat === true,         // ducktipset har visats (visas bara en gång)
    val: s.val && typeof s.val === 'object' && !Array.isArray(s.val) ? s.val : {},
  };
}
const spar = lasSparat();
function spara() { try { localStorage.setItem(SPARPLATS, JSON.stringify(spar)); } catch (e) { /* kan vara avstängt eller fullt */ } }
// ?nollstall=rekord sätter rekordet till 0 på den här enheten, ?nollstall=allt även flingorna och
// upplåsningen. Parametern tas sedan bort ur adressen, så att en omladdning inte nollställer igen.
if (['rekord', 'allt'].includes(params.get('nollstall'))) {
  spar.rekord = 0;
  if (params.get('nollstall') === 'allt') { spar.flingor_totalt = 0; spar.upplasta = []; spar.duckat = false; }
  spara();
  const u = new URL(location.href); u.searchParams.delete('nollstall'); history.replaceState(null, '', u);
}
// ---------- Tipset om hemskärmen ----------
// I webbläsaren på telefon och surfplatta står det alltid på startskärmen, och under ROTERA TELEFONEN, att man kan
// spara spelet på hemskärmen för fullskärm (ägaren). Inte när spelet är öppnat från hemskärmen, och inte inne i
// andra appar, där det inte går att spara. ?hemtips=ja visar den alltid (för att testa).
const HEMTIPS = { rader: ['SPARA PÅ', 'HEMSKÄRMEN', 'FÖR FULLSKÄRM'], x: 3, y: 48, storlek: 0.45 };
const HEMTIPS_TEST = params.get('hemtips') === 'ja';
const FRAN_HEMSKARMEN = navigator.standalone === true || ['standalone', 'fullscreen'].some(l => window.matchMedia('(display-mode: ' + l + ')').matches);
const hemtips = HEMTIPS_TEST || (!DATOR && !FRAN_HEMSKARMEN && !/GSA|FBAN|FBAV|Instagram/.test(navigator.userAgent));
// ---------- Upplåsning (se LASTA) ----------
const lasFor = (pid, vid) => LASTA.find(l => l.plagg === pid && l.val.includes(vid) && !spar.upplasta.includes(l.id)) || null;
const figurLas = id => LASTA.find(l => l.figur === id && !spar.upplasta.includes(l.id)) || null;
// Kollar om något nytt har låsts upp. Det som en gång är upplåst förblir det.
function kollaUpplasning(poangNu) {
  const nya = LASTA.filter(l => !spar.upplasta.includes(l.id) && (l.flingor ? spar.flingor_totalt >= l.flingor : poangNu >= l.poang));
  if (nya.length) { nya.forEach(l => spar.upplasta.push(l.id)); spara(); }
  return nya;
}
kollaUpplasning(spar.rekord);          // t.ex. ett rekord från innan upplåsningen fanns
// Det som är kvar: "3 FLINGOR KVAR" eller "NÅ 500 POÄNG"
function kvarText(l) {
  if (l.poang) return 'NÅ ' + l.poang + ' POÄNG';
  const kvar = Math.max(1, l.flingor - spar.flingor_totalt);
  return kvar + (kvar === 1 ? ' FLINGA KVAR' : ' FLINGOR KVAR');
}
// Bara giltiga val: figuren måste finnas, och varje plagg ett upplåst val som finns eller null (inget)
function stada(v) {
  const ut = { figur: har(FIGURER, v.figur) && !figurLas(v.figur) ? v.figur : Object.keys(FIGURER)[0] };
  const plagg = FIGURER[ut.figur].plagg;
  Object.keys(plagg).forEach(pid => { ut[pid] = (v[pid] && har(plagg[pid].val, v[pid]) && !lasFor(pid, v[pid])) ? v[pid] : null; });
  return ut;
}
// ADRESSVAL: på iPhone har ikonen på hemskärmen ett eget minne, skilt från Safari, så gubben man valt i menyn kom inte med
// (ägaren). I webbläsaren på telefon och surfplatta skrivs valet därför i adressen: ?val=z,mossa.bla (figurens
// länknamn och sedan plaggen). Adressen följer med till ikonen. Det som sparats på enheten går före.
const linkval = () => Object.assign({}, KARAKTARER.standard, KARAKTARER[FOR_NAMN]);
function valUrAdressen() {
  const [namn, ...plagg] = (params.get('val') || '').split(','), n = lankNamn(namn);
  if (!n || !har(KARAKTARER, n) || !KARAKTARER[n].figur) return {};
  const v = { figur: KARAKTARER[n].figur };
  plagg.forEach(p => { const [pid, vid] = p.split('.'); if (pid !== 'figur' && har(FIGURER[v.figur].plagg, pid)) v[pid] = vid; });
  return v;
}
function valTillAdressen() {
  if (DATOR || FRAN_HEMSKARMEN) return;
  const n = lankNamn(FIGURER[val.figur].namn), egen = stada(linkval());
  const samma = val.figur === egen.figur && Object.keys(FIGURER[val.figur].plagg).every(p => (val[p] || null) === (egen[p] || null));
  const u = new URL(location.href);
  u.searchParams.delete('val');
  // specialgubbarna har ingen länk (ägaren) och följer inte med
  let s = u.search;
  if (!samma && har(KARAKTARER, n)) s += (s ? '&' : '?') + 'val=' + [n, ...Object.keys(FIGURER[val.figur].plagg).filter(p => val[p]).map(p => p + '.' + val[p])].join(',');
  if (s !== location.search) try { history.replaceState(null, '', u.pathname + s + u.hash); } catch (e) { /* för många byten på kort tid */ }
}
function startval() {
  const v = Object.assign(linkval(), valUrAdressen());
  Object.assign(v, har(spar.val, FOR_NAMN) ? spar.val[FOR_NAMN] : lasObjekt('pixelpiste2d_val_' + FOR_NAMN));
  // ?glasogon=bla i adressen går före allt, för att snabbt kunna testa en färg
  if (params.get('glasogon')) v.glasogon = params.get('glasogon');
  return stada(v);
}
let val = startval();
function sparaVal() { spar.val[FOR_NAMN] = Object.assign({}, val); spara(); valTillAdressen(); }
valTillAdressen();                     // även ett val från förra gången

// Fysik i skärmpixlar och sekunder
// Figurens vågräta mittpunkt, lika långt från vänsterkanten på båda storlekarna.
// 221 (var 173): 8 bildpixlar längre till höger, alltså lite längre ner i backen.
const XC = 221;
// På telefonen skjuts gubben och hindren åt vänster (bildpixlar) på start- och slutskärmen,
// så att underrubriken inte hamnar över ansiktet. De glider tillbaka när banan börjar.
// Bara det som ritas flyttas, inte krockarna.
const KAMERA = DATOR ? { fart: 30 } : { meny: 10, slut: 17, fart: 30 };   // fart: bildpixlar per sekund
let kamera = null, kameraSenast = 0;
function kameraX() {
  const mal = KAMERA[tillstand] ? KAMERA[tillstand] + (FIGURER[val.figur].kameraExtra || 0) : 0, nu = performance.now() / 1000, steg = KAMERA.fart * Math.min(0.05, nu - kameraSenast);
  kameraSenast = nu;
  if (kamera === null || lugnt) kamera = mal;
  else kamera += Math.max(-steg, Math.min(steg, mal - kamera));
  return Math.round(kamera * LCELL);
}
// Hoppets längd: 1,15 s (var 1,4). Ägaren tyckte att hoppet var för långt (2026-12-23). Höjden är
// densamma, så figuren far upp och landar kvickare.
const TID_HOPP = 1.15;                // hur länge ett hopp varar på startfarten
// Ju fortare det går, desto kortare hopp (ägaren 2026-12-23: man hann inte landa utan att dra ner gubben),
// ner till SVARIGHET.hopptid på högsta farten. Höjden är densamma. Allt i hoppet (jt, 360, volt) räknas i
// startfartens tid, och klockan jt går fortare i stället: hoppSkala = det här hoppets längd / TID_HOPP.
let hoppSkala = 1;
const hoppSkalan = (fart = farten()) => 1 - (1 - SVARIGHET.hopptid / TID_HOPP) * Math.max(0, Math.min(1, (fart - FART_START) / (SLUTSTEG.max - FART_START)));
// 360: ett andra tryck medan figuren är i luften ger ett varv på TID_SNURR
// sekunder. Trycket räknas fram till SISTA_SNURR, så att varvet alltid hinner
// klart före landningen, även om man trycker sent, till exempel över ett hinder.
const TID_SNURR = 0.5, SISTA_SNURR = TID_HOPP - TID_SNURR;
// Volt: den hoppande sidoprofilen (sidhopp) gör ett helt varv på TID_VOLT sekunder,
// i VOLT_STEG fasta lägen (4 = 90° åt gången, exakt ägarens pixlar; 8 = 45° med RotSprite). Först hoppar man,
// sedan i luften: höger pil eller svep åt höger = volt framåt, vänster = volt bakåt.
// Volten kan börja fram till SISTA_VOLT, så att den alltid hinner klart före landningen.
const TID_VOLT = 0.65, SISTA_VOLT = TID_HOPP - TID_VOLT, VOLT_STEG = 4;
// Hopphöjd: 24 bildpixlar. Figuren är då högre än snögubben i ca 1 s av hoppets 1,15 s.
const HOPPHOJD = 24 * LCELL;
const G = 8 * HOPPHOJD / (TID_HOPP * TID_HOPP); // tyngdkraft som ger rätt höjd
const VY = G * TID_HOPP / 2;          // starthastighet uppåt
// Poängen går i jämnt tempo hela åket, oberoende av farten (ägaren 2026-12-23): så många per sekund.
const POANGTAKT = 5;
// Banan (fart, luckor, par, flingor) styrs i stället av stracka: hur långt man åkt, i steg om 48 logiska
// pixlar. Där det står "poäng" om fart och hinder här nedanför menas steg på sträckan (förut samma sak).
// Fart i logiska pixlar per sekund. Start 185 (ca 31 bildpixlar/s). Ökar snabbt till
// 355 de första 100 poängen (ca 18 s), sedan långsammare men utan att stanna, upp till
// taket 400 (vid ca 175 poäng, en halv minut; brantare 2026-12-24, ägaren). Höjt 2026-12-23, ägaren: för lätt eller långsamt. Ägaren tyckte att farten stannade (förut 200
// efter 175 poäng). Hindren kommer tätare ju fortare det går (se LUCKA).
// Svårigheten är olika på telefon och dator (ägaren 2026-12-23): datorns scen är bredare, så hindren
// syns nästan dubbelt så länge där. start, okning (per poäng till 100), sedan (per poäng därefter) och
// max är farten; lucka: se LUCKA; par och paus: se BANA; flinga: minsta luckan runt en snöflinga. Datorn höjd en gång till
// samma dag (ägaren: svårare även före 600 poäng). Talen i texten ovan och nedanför är telefonens.
const SVARIGHET = DATOR
  ? { hopptid: 0.7, efterhopp: 0.04, start: 250, okning: 1.25, sedan: 0.7, max: 600, lucka: { start: [0.9, 0.4], max: [0.55, 0.28], slut: [0.42, 0.15] }, par: 0.55, paus: 0.12, flinga: 2.1,
      slut: { fran: 450, full: 650, fart: 780, sedan: 0.2, max: 860, par: 0.7, parlucka: [0.42, 0.1], paus: 0, hopphopp: 0.75, flinga: 1.8, marginal: 0.1 } }
  : { hopptid: 0.65, efterhopp: 0.25, start: 185, okning: 1.7, sedan: 0.6, max: 400, lucka: { start: [1.15, 0.7], max: [0.75, 0.45], slut: [0.55, 0.25] }, par: 0.4, paus: 0.25, flinga: 2.3,
      slut: { fran: 300, full: 500, fart: 430, sedan: 0, max: 430, par: 0.65, parlucka: [0.5, 0.1], paus: 0.05, hopphopp: 0.85, flinga: 2.0, marginal: 0.25 } };
// Slutsteget (ägaren 2026-12-23: måste bli ännu svårare efter 600 poäng, på datorn redan från ca 500).
// Från poängen fran till full glider allt mot sina slutvärden: farten (fart, därefter sedan per poäng upp
// till max), luckorna (slut i LUCKA, parlucka i BANA.par), fler par (par), mindre paus efter dem (paus),
// kortare lucka mellan två hopp (hopphopp) och runt flingorna (flinga). marginal: se DUCK.marginal; aldrig
// under noll, för då måste man störta ner ur hoppet för att hinna ducka (ägaren vill inte det).
const SLUTSTEG = SVARIGHET.slut;
const slutsteg = (p = stracka) => FART_TEST ? 1 : Math.max(0, Math.min(1, (p - SLUTSTEG.fran) / (SLUTSTEG.full - SLUTSTEG.fran)));
const motSlut = (a, b) => a + (b - a) * slutsteg();     // värdet just nu, mellan a (före) och b (fullt slutsteg)
// Efter 800 poäng blir det lite svårare (ägaren 2026-12-26): luckorna krymper upp till tatare och paren
// blir fler, mjukt fram till full. Farten ändras inte, och spärrarna för hopp och landning gäller fortfarande.
const EXTRA = { fran: 800, full: 950, tatare: 0.18, par: 0.1 };
const extraSvart = () => Math.max(0, Math.min(1, (poang - EXTRA.fran) / (EXTRA.full - EXTRA.fran)));
const FART_START = SVARIGHET.start, FART_STEG1 = { poang: 100, okning: SVARIGHET.okning }, FART_OKNING = SVARIGHET.sedan, FART_MAX = SVARIGHET.max;
// ?fart=max i adressen: hela åket går på högsta farten (för att testa). Rekordet sparas då inte.
const FART_TEST = params.get('fart') === 'max';
function farten(p = stracka) {
  if (FART_TEST) return SLUTSTEG.max;
  const p1 = Math.min(p, FART_STEG1.poang), p2 = Math.max(0, p - FART_STEG1.poang);
  return Math.min(FART_MAX, FART_START + p1 * FART_STEG1.okning + p2 * FART_OKNING) + (SLUTSTEG.fart - FART_MAX) * slutsteg(p)
    + Math.min(SLUTSTEG.max - SLUTSTEG.fart, Math.max(0, p - SLUTSTEG.full) * SLUTSTEG.sedan);
}
// Sekunder det tar att åka från ett avstånd till ett annat, med farten som ökar på vägen. Ett poäng är 48.
function restid(fran, till) {
  let s = 0;
  for (let a = fran; a < till;) { const p = Math.floor(a / 48), b = Math.min(till, (p + 1) * 48); s += (b - a) / farten(p); a = b > a ? b : till; }
  return s;
}
// Avstånd mellan hinder räknas i tid, så att det alltid går att landa och hoppa igen
// Luckan krymper med farten (ägaren: för lätt på högsta farten). I början 1,15–1,85 s, på
// högsta farten 0,75–1,2 s. Inställt efter ägaren, som lätt nådde 800 poäng (2026-12-23).
// Hindren syns ca 1,4 s i förväg på högsta farten; ett hopp varar 1,15 s, så gå inte mycket högre.
// Uträknat ur hoppfysiken och hindrens träffytor: med perfekt
// tajming räcker ca 0,3 s mellan två hinder, med två hopp mitt i sina tidsfönster ca 1,15 s.
// Under 1,15 s måste man alltså hoppa tidigt eller sent, men det går alltid.
const LUCKA = SVARIGHET.lucka;   // [minst, extra slump] i sekunder
// Ordning och rytm (ägaren 2026-12-23: för lätt, ska mer handla om reaktion). duck/hopp: chansen att
// nästa hinder är av andra sorten efter ett hopp- respektive duckhinder; efter två likadana i rad
// gäller tva. par: från poängen fran kommer ibland (chans) två olika hinder tätt efter varandra
// (lucka i sekunder [minst, extra], krymper med farten), så att man måste hoppa och dyka eller ducka
// och hoppa direkt. Efter ett par kommer paus sekunder extra, så att man hinner andas.
// hopphopp: minsta lucka mellan två hinder att hoppa över, så att man hinner landa och hoppa igen
// även om man inte hoppade extra tidigt över det första. Aldrig kortare än ett helt hopp plus SVARIGHET.efterhopp sekunder
// på marken (ägaren 2026-12-24: man ska hinna hoppa igen utan att dra ner gubben, även i hög fart).
// landa: efter ett hopphinder är luckan minst ett halvt hopp plus så här många sekunder, så att man hinner
// landa och ducka även om man hoppade mitt över hindret, utan att störta ner (ägaren 2026-12-23).
const BANA = { hopphopp: 0.9, landa: 0.18, duck: 0.5, hopp: 0.6, tva: 0.85, par: { fran: 30, chans: SVARIGHET.par, start: [0.8, 0.15], max: [0.6, 0.12], slut: SLUTSTEG.parlucka, paus: SVARIGHET.paus } };
// Spärr mot omöjliga följder: flera korta luckor i rad kan bli omöjliga. Spelet håller
// reda på vilka hoppstarter (i sekunder) som kan klara alla hinder hittills (planS, en
// lista med intervall) och förlänger nästa lucka tills nästa hinder (nastaTyp, redan lottat)
// går att klara efter den. Ett hopp kan klara flera hinder; ett nytt hopp först efter landning.
let planS = [[-99, -99]];
// Ducka: ett kort tryck eller svep varar tid. Är ett hinder att ducka för då rakt över figuren, eller
// framme inom vantar, stannar den nere tills det har passerat. Håller man kvar duckar man tills man släpper.
// svep = så många skärmpunkter nedåt, fall = så lång tid tar det att störta ner från hoppets topp,
// marginal = så lång tid har man minst på sig mellan landning och ett hinder att ducka för,
// fran = poängen då hindren att ducka för börjar komma. (sekunder)
const DUCK = { tid: 0.35, vantar: 0.1, svep: 24, fall: 0.18, marginal: 0.25, fran: 12 };
// Trycker man strax före landningen hoppar figuren direkt när den landar, så att trycket inte går förlorat
const FORTRYCK = 0.2;
function hoppFonster(H, skala = 1) { const r = Math.sqrt(Math.max(0, VY * VY - 2 * G * H)); return [(VY - r) / G * skala, (VY + r) / G * skala]; }
function planSteg(S, typ, T, fart) {
  const skala = hoppSkalan(fart), tid = TID_HOPP * skala;
  if (typ.ducka) {
    // måste ha landat och hunnit ducka innan hindret kommer, och får hoppa igen när det passerat.
    // Det skrivs som ett hopp som landar precis när hindret är förbi.
    const halv = (typ.traffB + FIGUR_TRAFFB) / 2 / fart, forbi = T + halv - tid;
    return S.some(([p]) => p + tid + motSlut(DUCK.marginal, SLUTSTEG.marginal) <= T - halv) ? [[forbi, forbi]] : [];
  }
  const d = (typ.traffB + FIGUR_TRAFFB) / fart, f = hoppFonster(typ.traffH, skala), marg = 0.02;
  const a = T + d / 2 - f[1] + marg, b = T - d / 2 - f[0] - marg, ny = [];
  S.forEach(([p, q]) => { const l = Math.max(p, a), h = Math.min(q, b); if (l <= h) ny.push([l, h]); });
  const l2 = Math.max(a, Math.min(...S.map(s => s[0])) + tid + 0.03);
  if (l2 <= b) ny.push([l2, b]);
  return ny;
}
function lucka(L = LUCKA) {
  const k = Math.max(0, Math.min(1, (farten() - FART_START) / (FART_MAX - FART_START)));
  const min = L.start[0] + (L.max[0] - L.start[0]) * k, extra = L.start[1] + (L.max[1] - L.start[1]) * k;
  return (motSlut(min, L.slut[0]) + Math.random() * motSlut(extra, L.slut[1])) * (1 - EXTRA.tatare * extraSvart());
}

// Hinder: bild, och en mindre träffyta än själva bilden
// vikt: hur ofta hindret dyker upp jämfört med de andra av samma sort (hoppa eller ducka, se BANA).
// ducka: hänger i huvudhöjd (under: luft i bildpixlar över den duckande figurens huvud) och
// går inte att hoppa över. stang: färgen på liftens stång, som ritas ända upp ur bilden.
// Katten och trafikkonen är borttagna som hinder (ägaren 2026-12-23).
const TYPER = {
  trad: { bild: 'trad', traffB: 20, traffH: 30, vikt: 1 },
  sten: { bild: 'sten', traffB: 36, traffH: 18, vikt: 1 },
  pingvin: { bild: 'pingvin', traffB: 24, traffH: 34, vikt: 1 },     // 8x9, lika hög som snögubben var
  snogubbe: { bild: 'snogubbe', traffB: 28, traffH: 38, vikt: 1 },   // 8x10, ägarens
  ankarlift: { bild: 'ankarlift', traffB: 56, traffH: Infinity, vikt: 1, ducka: true, stang: { x: 6, farg: '#ffaa00' } },
  // propeller: 3x3-rutornas hörn i bilden, som växlar mellan ägarens kryss och ett plus.
  // lampa: den röda pixeln, som blinkar. takt: sekunder per läge
  dronare: { bild: 'dronare', traffB: 46, traffH: Infinity, vikt: 1, ducka: true,
    propeller: { horn: [[0, 0], [9, 0], [0, 4], [9, 4]], takt: 0.07 }, lampa: { x: 6, y: 2, slackt: '#5a0500', takt: 0.4 } },
};
// Lottar nästa hinder. byt = true: säkert den andra sorten än förra (andra hindret i ett par)
const foljd = { ducka: false, antal: 0, par: false };     // förra sorten, hur många i rad, mitt i ett par
let nastaTyp = null;
function slumpaTyp(byt = false) {
  const chans = foljd.antal >= 2 ? BANA.tva : foljd.ducka ? BANA.hopp : BANA.duck;
  const ducka = stracka >= DUCK.fran && (byt || Math.random() < chans) !== foljd.ducka;
  foljd.antal = ducka === foljd.ducka ? foljd.antal + 1 : 1; foljd.ducka = ducka;
  const alla = Object.values(TYPER).filter(ty => !!ty.ducka === ducka);
  let r = Math.random() * alla.reduce((s, t) => s + t.vikt, 0);
  for (const typ of alla) { r -= typ.vikt; if (r < 0) return typ; }
  return alla[0];
}
const FIGUR_TRAFFB = 20;
// Hindrets bild just nu. Drönaren har fyra lägen (propeller x lampa); vid minska rörelse står den still
function hinderbild(o) {
  const ty = o.typ, l = o.bild.lagen;
  if (!l || lugnt) return o.bild;
  const nu = performance.now() / 1000;
  return l[Math.floor(nu / ty.propeller.takt) % 2 + 2 * (Math.floor(nu / ty.lampa.takt) % 2)];
}
// Drönarens lägen ur ägarens bild: krysset i varje propeller blir ett plus, lampan släcks
function dronarLagen(bild, ty) {
  return [0, 1, 2, 3].map(n => {
    const c = document.createElement('canvas'); c.width = bild.width; c.height = bild.height;
    const g = c.getContext('2d', SRGB); g.drawImage(bild, 0, 0);
    if (n % 2) {
      const d = pixlar(bild), i = (ty.propeller.horn[0][1] * bild.width + ty.propeller.horn[0][0]) * 4;
      g.fillStyle = hex(d, i);
      ty.propeller.horn.forEach(([px, py]) => { g.clearRect(px, py, 3, 3); g.fillRect(px + 1, py, 1, 3); g.fillRect(px, py + 1, 3, 1); });
    }
    if (n > 1) { g.fillStyle = ty.lampa.slackt; g.fillRect(ty.lampa.x, ty.lampa.y, 1, 1); }
    return forstora([c]);
  });
}

// Marken: höjd på backen (skärmpixlar nerifrån toppen)
// Räknas från scenens storlek: backen börjar 61 % ner och lutar lika mycket på båda.
// På telefonen ligger backen, och bakgrunden med den, SANKT bildpixlar längre ner: gubben hoppade nästan upp i taket (ägaren)
const SANKT = DATOR ? 0 : 3;
const Y_MJUK0 = Math.round(H * 0.611) + SANKT * LCELL, Y_MJUK1 = Y_MJUK0 + Math.round(W * 93 / 768);
const Y_PLAN = Math.round(H * 0.758) + SANKT * LCELL, Y_TRAPPA0 = Y_MJUK0;
function markY(px) {
  px = Math.max(-KANT.v * LCELL, Math.min(W + KANT.h * LCELL, px));
  if (BACKE === 'plan') return Y_PLAN;
  if (BACKE === 'mjuk') return Y_MJUK0 + (Y_MJUK1 - Y_MJUK0) * px / W;
  return Y_TRAPPA0 + LCELL * Math.floor(px / (8 * LCELL)); // 1 bildpixel ner per 8 åt sidan
}
const VINKEL = BACKE === 'mjuk' ? Math.atan2(Y_MJUK1 - Y_MJUK0, W) : 0;

// Snöns färg kommer från bakgrundsbilden (se lasEnBakgrund)

// ---------- Bakgrunder (ägarens bilder, 128x60, en per del av dygnet) ----------
// Ägarens platta bilder används precis som de är. Spelet delar själv upp dem:
//  - himlen: en färg per rad (förlängs uppåt på datorn)
//  - sol, måne och stjärnor: allt på himlen som inte är radens färg. Ensamma
//    pixlar gnistrar, sammanhängande (sol, måne, Venus) lyser stadigt
//  - bergen: de två färgerna ovanför marken, bakre och främre
//  - marken: snöns och kantens färg (själva backen ritas med kod)
// Ny bild för en del av dygnet: byt bara filen (samma storlek och samma mark).
const BAKGRUNDER = {
  gryning:     'bilder/bakgrund/dygn/bakgrund_gryning.png',
  dag:         'bilder/bakgrund/dygn/bakgrund_dag.png',
  eftermiddag: 'bilder/bakgrund/dygn/bakgrund_eftermiddag.png',
  solnedgang:  'bilder/bakgrund/dygn/bakgrund_solnedgang.png',
  skymning:    'bilder/bakgrund/dygn/bakgrund_skymning.png',
  natt:        'bilder/bakgrund/dygn/bakgrund_natt.png',
};
// Dygnets delar: från vilket klockslag en bakgrund gäller (svensk vinter: kort dag).
// Solen och månen står där ägaren har ritat dem, så de flyttar sig när bilden byts.
const DYGNET = [
  { fran: 6,  bakgrund: 'gryning' },
  { fran: 9,  bakgrund: 'dag' },
  { fran: 12, bakgrund: 'eftermiddag' },
  { fran: 14, bakgrund: 'solnedgang' },
  { fran: 16, bakgrund: 'skymning' },
  { fran: 19, bakgrund: 'natt' },
];
// Solen och månen glider i en båge över himlen efter klockan (svensk vinter).
// De går upp och ner bakom bergen, så att man ser hela solen gå upp.
const HIMLAKROPPAR = {
  solBild: 'dag', maneBild: 'natt',   // bilderna som solens och månens form tas från
  sol:  { upp: 6,    ner: 16 },
  mane: { upp: 16.5, ner: 7 },
  bage: { botten: 38, topp: 14 },     // mittpunktens lägsta och högsta rad i 128x60-bilden
};
// Hur långt (0–1) en himlakropp har kommit i sin båge, eller -1 om den är nere
function bagdel(h, { upp, ner }) {
  const langd = (ner - upp + 24) % 24, gatt = (h - upp + 24) % 24;
  return gatt < langd ? gatt / langd : -1;
}
// Klockan: den riktiga, eller för att testa ?klocka=21:30 (fast tid) och
// ?klocka=snabb (ett helt dygn på 48 sekunder).
const KLOCKA = params.get('klocka');
function timme() {
  if (KLOCKA === 'snabb') return (performance.now() / 2000) % 24;
  const m = /^(\d{1,2})(?::(\d{2}))?$/.exec(KLOCKA || '');
  if (m) return (Number(m[1]) % 24) + Number(m[2] || 0) / 60;
  const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}
// Mörk bakgrund (skymning och natt) eller ljus? Styr flingornas färger.
const arMorkt = () => ['skymning', 'natt'].includes(dygnsdel(timme()).bakgrund);
function dygnsdel(h) {
  let valt = DYGNET[DYGNET.length - 1];             // före första klockslaget gäller sista (natt)
  DYGNET.forEach(d => { if (h >= d.fran) valt = d; });
  return valt;
}
// Bilden är ritad för telefonens scen (128x60). På datorns större scen flyttas den
// så att marken hamnar rätt (OY) och himlen står mitt i bild (OX). Himlen förlängs
// uppåt med översta raden, bergen upprepas i sidled och stjärnorna kopieras ut i kanterna.
const OX = Math.round((BRED - 128) / 2);
const OY = Math.round(Y_MJUK0 / LCELL - 220 / 6);
// Bergen står stilla (ägarens val). Sätt t.ex. 1 och 2,5 för att låta dem glida långsamt.
const FART_BERG_BAK = 0, FART_BERG_FRAM = 0;
// Extra kopior av de små stjärnorna på datorn (förskjutning i bildpixlar), så att kanterna inte är tomma
// På telefonen fyller de bara kanterna utanför scenen
const STJARNKOPIOR = [[-128, 0], [128, 0], [-64, -18], [64, -18]];

// ---------- Poängruta (efter ägarens skiss) ----------
// Poäng till vänster, kronan (rekord) i mitten, rekordet till höger. Ritas i
// bildpixlar så att den är lika skarp som resten. Siffrorna är 4x5 (skissen hade
// 4x6) så att rutan tar mindre plats; ettan är 3 bred som i skissen. Trean har rak
// överkant så att den inte liknar åttan. Kronan är exakt som i skissen.
// Färger: mörkblå bakgrund ger kontrast ca 5:1 mot både vitt och kronans gula
// (skissens ljusblå #b1baff gav bara ca 1,9:1).
const SIFFROR = {
  0: ['.##.', '#..#', '#..#', '#..#', '.##.'],
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['.##.', '#..#', '..#.', '.#..', '####'],
  3: ['###.', '...#', '.##.', '...#', '###.'],
  4: ['#..#', '#..#', '####', '...#', '...#'],
  5: ['####', '#...', '###.', '...#', '###.'],
  6: ['.##.', '#...', '###.', '#..#', '.##.'],
  7: ['###.', '...#', '..#.', '.#..', '#...'],
  8: ['.##.', '#..#', '.##.', '#..#', '.##.'],
  9: ['.##.', '#..#', '.###', '...#', '.##.'],
};
const KRONA = ['#.#.#', '#####', '#####'];   // en rad lägre än skissen, på ägarens önskan
// Två utseenden att jämföra. Standard är 'diskret': mörklila siffror direkt på
// himlen uppe till höger (kontrast ca 9:1 mot himlen); kronan bara gul.
// ?poang=ruta i adressen visar den blå rutan överst i mitten i stället.
const POANGSTIL = params.get('poang') === 'ruta' ? 'ruta' : 'diskret';
const RUTA = POANGSTIL === 'ruta'
  ? { ram: '#ffffff', bakgrund: '#5b63c9', siffra: '#ffffff', krona: '#fff8ad', kant: null, y: 1 }
  : { ram: null, bakgrund: null, siffra: '#3d2d4a', krona: '#fff8ad', kant: null, hoger: 3, y: 3 };   // ägarens val: kronan bara gul, utan kant

// ---------- Canvas ----------
const cv = document.getElementById('spel');
const yta = document.getElementById('yta');
const x = cv.getContext('2d', SRGB);
let dpr = 1, cellDev = LCELL;         // cellDev = riktiga skärmpixlar per bildpixel (heltal)
let kallbilder = null;                // originalbilderna, för att kunna förstora om vid ny storlek
function anpassa() {
  if (!yta.clientWidth) return;        // spelet är undangömt (stående i webbläsaren), mäts när det visas igen
  dpr = window.devicePixelRatio || 1;
  const cssB = yta.clientWidth, cssH = yta.clientHeight;
  // Största heltalsstorlek per bildpixel som ryms både på bredden och höjden
  cellDev = Math.max(2, Math.floor(Math.min(cssB * dpr / BRED, cssH * dpr / HOJD)));
  if (!DATOR) {
    const sk_ = document.body.getBoundingClientRect(), y = yta.getBoundingClientRect(), b = cellDev * BRED, h = cellDev * HOJD;
    const vx = Math.round((y.left - sk_.left + (y.width - b / dpr) / 2) * dpr), vy = Math.round((y.top - sk_.top + (y.height - h / dpr) / 2) * dpr);   // scenens hörn i skärmpixlar
    const antal = px => Math.max(0, Math.ceil(px / cellDev - 0.01));
    Object.assign(KANT, { v: antal(vx), o: antal(vy), h: antal(sk_.width * dpr - vx - b), n: antal(sk_.height * dpr - vy - h) });
    Object.assign(cv.style, { position: 'absolute', left: ((vx - KANT.v * cellDev) / dpr - (y.left - sk_.left)) + 'px', top: ((vy - KANT.o * cellDev) / dpr - (y.top - sk_.top)) + 'px' });
  }
  cv.width = cellDev * (BRED + KANT.v + KANT.h); cv.height = cellDev * (HOJD + KANT.o + KANT.n);
  cv.style.width = (cv.width / dpr) + 'px';
  cv.style.height = (cv.height / dpr) + 'px';
  // avståndet från ytans högra kant till scenens, så att menyn och MENY hamnar inne i bilden
  yta.style.setProperty('--kant', Math.max(0, (cssB - cellDev * BRED / dpr) / 2) + 'px');
  const s = cellDev / LCELL;          // logiska pixlar -> riktiga pixlar
  x.setTransform(s, 0, 0, s, KANT.v * cellDev, KANT.o * cellDev);
  if (kallbilder) forstoraAlla();
}
// Scenens ruta på skärmen, utan de extra kanterna
function scenRuta() {
  const r = cv.getBoundingClientRect(), p = r.width / (BRED + KANT.v + KANT.h);
  return { left: r.left + KANT.v * p, top: r.top + KANT.o * p, width: BRED * p, height: HOJD * p };
}
window.addEventListener('resize', () => { anpassa(); ritaKnappar(); });
window.addEventListener('orientationchange', () => setTimeout(() => { anpassa(); ritaKnappar(); }, 200));
// iPhone kan ändra den säkra ytan en stund efter vridningen, utan att säga till: mät om när ytan ändras
let ytMatt = '';
if (!DATOR && window.ResizeObserver) new ResizeObserver(() => {
  const r = yta.getBoundingClientRect(), matt = [r.left, r.top, r.width, r.height].join();
  if (ytMatt && matt !== ytMatt) { anpassa(); ritaKnappar(); }
  ytMatt = matt;
}).observe(yta);

const elPoang = document.getElementById('poang');
const elInfo = document.getElementById('info');
const elVrid = document.getElementById('vrid');
const elMeny = document.getElementById('meny');
const elMenyval = document.getElementById('menyval');
const elForhand = document.getElementById('forhand');

// ---------- Meny för figur och kläder ----------
// En rad per sak som går att byta. Figurraden visas först när det finns fler än en
// figur, och en plaggrad bara när det finns minst ett färdigt plagg.
function menyrad(rubrik, alternativ, valt, nar) {
  const rad = document.createElement('div'); rad.className = 'menyrad';
  rad.setAttribute('role', 'group'); rad.setAttribute('aria-label', rubrik);
  const r = document.createElement('span'); r.textContent = rubrik; rad.appendChild(r);
  alternativ.forEach(([id, text]) => {
    const k = document.createElement('button'); k.type = 'button'; k.textContent = text;
    k.setAttribute('aria-pressed', String(id === valt));
    k.addEventListener('click', () => nar(id));
    rad.appendChild(k);
  });
  elMenyval.appendChild(rad);
}
function byggMeny() {
  elMenyval.textContent = '';
  // Figuren byts med pilarna på figurskärmen; här (STYLA) bara mössa och glasögon
  const f = FIGURER[val.figur], fb = figurbilder[val.figur];
  Object.entries(f.plagg).forEach(([pid, plagg]) => {
    const fardiga = Object.keys(plagg.val).filter(vid => fb.plagg[pid][vid]);
    if (!fardiga.length) return;
    const alt = [[null, plagg.inget || 'Inga'], ...fardiga.map(vid => [vid, plagg.val[vid]])];
    menyrad(plagg.namn, alt, val[pid], vid => { val[pid] = vid; valtAndrat(); });
  });
}
function valtAndrat() {
  if (val.mossa !== 'hatt') duvaStart = 0; else if (!duvaStart) duvaStart = performance.now();
  // menyn byggs om; flytta tillbaka fokus till samma knapp för den som använder tangentbord
  const a = document.activeElement, rad = a && a.closest && a.closest('.menyrad');
  const minne = rad ? [rad.getAttribute('aria-label'), a.textContent] : null;
  sparaVal(); byggFigur(); byggMeny();
  if (minne) {
    const ny = [...elMenyval.querySelectorAll('.menyrad')].find(r => r.getAttribute('aria-label') === minne[0]);
    const k = ny && [...ny.querySelectorAll('button')].find(b => b.textContent === minne[1]);
    if (k) k.focus();
  }
}
// Förhandsbilden visar figuren stående utan skidor (stand), som utanför backen.
// Heltalsförstoring så att pixlarna är skarpa: ca 4 skärmpunkter per bildpixel.
function ritaForhand() {
  const bild = figurBild('stand'), kropp = { width: bild.w / LCELL, height: bild.h / LCELL };
  const skala = Math.max(2, Math.round(4 * dpr));
  elForhand.width = kropp.width * skala; elForhand.height = kropp.height * skala;
  elForhand.style.width = (elForhand.width / dpr) + 'px'; elForhand.style.height = (elForhand.height / dpr) + 'px';
  const g = elForhand.getContext('2d', SRGB); g.imageSmoothingEnabled = false;
  g.drawImage(figurBild('stand').c, 0, 0, elForhand.width, elForhand.height);
}
// Förhandsbilden glittrar också: ritas om när glittret byter läge och menyn syns
let forhandLage = -1;
function glittraForhand() {
  if (!figur.stand || !figur.stand.glitter || elMeny.hidden) return;
  const l = glitterLage();
  if (l !== forhandLage) { forhandLage = l; ritaForhand(); }
}
// Pixelknappar. MENY (ägarens nya ritning) visas till höger efter en krasch och tar
// en tillbaka till menyn. SHRED är avstängd tills vidare: då startar man genom att
// trycka i bilden, både i menyn och efter en krasch. Sätt PIXELKNAPPAR = true för att
// få tillbaka SHRED (då startar bara SHRED banan från menyn).
const PIXELKNAPPAR = false;
const MENYKNAPP = true;
// Startskärmen: loggan och MENY-knappen; tryck i bilden startar banan.
// MENY (på start- och slutskärmen) öppnar figurskärmen. Klädmenyn (#meny) visas bara
// under STYLA, ovanpå figurskärmens panel.
function visaMeny() {
  const syns = false;   // HTML-klädmenyn är ersatt av STYLA-rutorna på figurskärmen
  if (elMeny.hidden === syns) elMeny.hidden = !syns;
  if (syns) placeraStyla();
  const knapp = MENYKNAPP && laddat && (tillstand === 'slut' || (tillstand === 'meny' && START.meny)) && !vill;
  if (elMenyknapp.hidden === knapp) elMenyknapp.hidden = !knapp;
  if (tillstand !== 'meny' && tillstand !== 'slut') menyknappTillHoger();
  if (knapp) placeraMeny();
  // Musikknapparna syns alltid utom under åket (ägaren)
  const mk = laddat && tillstand !== 'spel' && !vill;
  if (elMusikknapp.hidden === mk) elMusikknapp.hidden = !mk;
  if (elLatknapp.hidden === mk) elLatknapp.hidden = !mk;
  if (mk) { placeraMusikknapp(); glimmaMusik(); }
  const fk = laddat && tillstand === 'figur';
  if (elFigurknappar.hidden === fk) elFigurknappar.hidden = !fk;
  if (fk) placeraFigurknappar();
}

// ---------- Pixelknappar (ägarens skiss) ----------
// Bokstäver 5 höga. Knappen: 2 pixlar luft på sidorna, 1 upp och ner, avskurna hörn.
const BOKSTAVER = {
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  E: ['####', '#...', '##..', '#...', '####'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#'],
  Y: ['#...#', '.#.#.', '..#..', '..#..', '..#..'],
  S: ['.###', '#...', '.##.', '...#', '###.'],
  H: ['#..#', '#..#', '####', '#..#', '#..#'],
  R: ['###.', '#..#', '###.', '#.#.', '#..#'],
  D: ['###.', '#..#', '#..#', '#..#', '###.'],
};
const KNAPPAR = {
  shred: { text: 'SHRED', bakgrund: '#5d51ff', text_farg: '#00ff22' },
  // samma sorts knapp som STYLA och KLAR på figurskärmen (ägaren 2026-12-22)
  meny:  { ruta: true, text: 'MENY', w: 29, h: 9 },
  // Stänger av och sätter på musiken. Noten är ägarens, pixel för pixel (2026-12-23). När musiken är på glimmar
  // den till: ett ljust stråk sveper snett över den. När musiken är av är hela knappen grå.
  musik: { not: ['.####', '.#..#', '.#..#', '##.##', '##.##'], w: 9, h: 9,
    gra: { ram: '#4a4a50', fyll: '#b9b9bd', not: '#5f5f66' },
    glimt: { var: 3, takt: 0.06, farger: ['#ffffff', '#f8c9ff'] } },   // sekunder mellan glimtarna, sekunder per steg, stråkets färger
  // Nästa låt: ägarens pil i en egen ruta till höger om noten (2026-12-23). Grå och utan verkan när musiken är av.
  lat: { monster: ['#..', '.#.', '..#', '.#.', '#..'], w: 7, h: 9, mellan: 2, kant: 3 },   // bildpixlar till noten och till scenens högra kant
};
const elShred = document.getElementById('shred');
const elMenyknapp = document.getElementById('menyknapp');
const elMusikknapp = document.getElementById('musikknapp'), elLatknapp = document.getElementById('latknapp');
// Knappar med en färdig bild (som MENY) ritas med bilden, i samma pixelstorlek
const knappBilder = {};
Object.values(KNAPPAR).forEach(k => { if (k.bild) { const i = new Image(); i.onload = () => { knappBilder[k.bild] = i; ritaKnappar(); }; i.src = k.bild; } });
function ritaBildknapp(knapp, k) {
  const i = knappBilder[k.bild]; if (!i) return;
  // Samma pixelstorlek som scenen, så att MENY ser lika stor ut som loggan.
  // Knappens luft (padding i stil.css) gör ytan att trycka på större.
  const s = cellDev;
  const c = knapp.querySelector('canvas');
  c.width = i.width * s; c.height = i.height * s;
  c.style.width = (c.width / dpr) + 'px'; c.style.height = (c.height / dpr) + 'px';
  const g = c.getContext('2d', SRGB); g.imageSmoothingEnabled = false;
  g.drawImage(i, 0, 0, c.width, c.height);
}
// Knapp i samma stil som KLAR (ritaFsKnapp): mörk ram, lila fyllning och ägarens typsnitt
function ritaRutknapp(knapp, k) {
  const s = cellDev, c = knapp.querySelector('canvas'), g = c.getContext('2d', SRGB);
  c.width = k.w * s; c.height = k.h * s;
  c.style.width = (c.width / dpr) + 'px'; c.style.height = (c.height / dpr) + 'px';
  g.fillStyle = FS.mork; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = FS.klar.fyll; g.fillRect(s, s, c.width - 2 * s, c.height - 2 * s);
  g.fillStyle = FS.mork;
  let px = 1 + Math.floor((k.w - 2 - textBredd(k.text)) / 2);
  for (const ch of k.text) {
    const { rader } = GLYFER[ch];
    rader.forEach((rad, ry) => { for (let rx = 0; rx < rad.length; rx++) if (rad[rx] === '#') g.fillRect((px + rx) * s, (2 + ry) * s, s, s); });
    px += rader[0].length + 1;
  }
}
// Notknappen: samma ram som MENY. glimt = var stråket är (-1 = inget).
let musikGlimt = -1;
function ritaMusikknapp() {
  const k = KNAPPAR.musik;
  // farg(kolumn, rad) ger pixelns färg
  const rita_ = (knapp, { w, h }, ram, fyllning, monster, farg) => {
    const s = cellDev, c = knapp.querySelector('canvas'), g = c.getContext('2d', SRGB);
    c.width = w * s; c.height = h * s;
    c.style.width = (c.width / dpr) + 'px'; c.style.height = (c.height / dpr) + 'px';
    g.fillStyle = ram; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = fyllning; g.fillRect(s, s, c.width - 2 * s, c.height - 2 * s);
    monster.forEach((rad, ry) => { for (let rx = 0; rx < rad.length; rx++) if (rad[rx] === '#') { g.fillStyle = farg(rx, ry); g.fillRect((2 + rx) * s, (2 + ry) * s, s, s); } });
  };
  const pa = spar.musik, strak = (rx, ry) => musikGlimt >= 0 && k.glimt.farger[musikGlimt - rx - ry];
  const ram = pa ? FS.mork : k.gra.ram, fyllning = pa ? FS.klar.fyll : k.gra.fyll;
  rita_(elMusikknapp, k, ram, fyllning, k.not, (rx, ry) => pa ? strak(rx, ry) || FS.mork : k.gra.not);
  rita_(elLatknapp, KNAPPAR.lat, ram, fyllning, KNAPPAR.lat.monster, () => pa ? FS.mork : k.gra.not);
  elLatknapp.setAttribute('aria-disabled', String(!pa));
  elMusikknapp.setAttribute('aria-pressed', String(spar.musik));
}
// Flyttar stråket och ritar om knappen bara när det har rört sig
function glimmaMusik() {
  const G = KNAPPAR.musik.glimt, steg = Math.floor(performance.now() / 1000 % G.var / G.takt), sista = 9 + G.farger.length;
  const nu = spar.musik && !lugnt && steg < sista ? steg : -1;
  if (nu !== musikGlimt) { musikGlimt = nu; ritaMusikknapp(); }
}
// Nere till höger i snön, på samma rad som MENY. Telefonens figurskärm är full där: då uppe till
// vänster, utom i STYLA där rutorna ligger till vänster och platsen nere till höger är ledig.
let musikPlats = '';
function placeraMusikknapp() {
  const r = scenRuta(), y = elYta.getBoundingClientRect(), k = KNAPPAR.musik, l = KNAPPAR.lat, s = r.width / BRED, luft = 10;   // luft = .pixelknapp i stil.css
  const uppe = tillstand === 'figur' && !DATOR && stylaT < 0.5, kol = uppe ? 2 : BRED - l.kant - l.w - l.mellan - k.w, rad = uppe ? 2 : Math.round(HOJD * START.knapp);
  const left = Math.round(r.left - y.left + kol * s - luft), top = Math.round(r.top - y.top + rad * s - luft);
  if (left + ':' + top === musikPlats) return; musikPlats = left + ':' + top;
  Object.assign(elMusikknapp.style, { left: left + 'px', top: top + 'px' });
  Object.assign(elLatknapp.style, { left: Math.round(left + (k.w + l.mellan) * s) + 'px', top: top + 'px' });
}
function ritaPixelknapp(knapp, k) {
  if (k.bild) return ritaBildknapp(knapp, k);
  if (k.ruta) return ritaRutknapp(knapp, k);
  const ordBredd = [...k.text].reduce((b, c) => b + BOKSTAVER[c][0].length, 0) + k.text.length - 1;
  // med ram (ägarens menyknapp): ram 1, luft 2 runt texten, rundade hörn
  const ram = k.ram ? 1 : 0, luftX = 2 + ram, luftY = 1 + ram;
  const w = ordBredd + 2 * luftX, h = 5 + 2 * luftY;
  // Lika stora pixlar som i scenen, men minst 4 skärmpunkter så att knappen är lätt att träffa
  const s = Math.max(cellDev, Math.ceil(4 * dpr));
  const c = knapp.querySelector('canvas');
  c.width = w * s; c.height = h * s;
  c.style.width = (c.width / dpr) + 'px'; c.style.height = (c.height / dpr) + 'px';
  const g = c.getContext('2d', SRGB);
  if (k.ram) {
    // ..####..   rundade hörn som i ägarens skiss
    // .##..##.
    // #......#
    g.fillStyle = k.ram;
    g.fillRect(2 * s, 0, (w - 4) * s, h * s);
    g.fillRect(s, s, (w - 2) * s, (h - 2) * s);
    g.fillRect(0, 2 * s, w * s, (h - 4) * s);
    g.fillStyle = k.bakgrund;
    g.fillRect(3 * s, s, (w - 6) * s, (h - 2) * s);
    g.fillRect(s, 2 * s, (w - 2) * s, (h - 4) * s);
  } else {
    g.fillStyle = k.bakgrund;
    g.fillRect(s, 0, (w - 2) * s, h * s);          // avskurna hörn: översta och nedersta raden är kortare
    g.fillRect(0, s, w * s, (h - 2) * s);
  }
  g.fillStyle = k.text_farg;
  let bx = luftX;
  for (const ch of k.text) {
    BOKSTAVER[ch].forEach((rad, ry) => { for (let rx = 0; rx < rad.length; rx++) if (rad[rx] === '#') g.fillRect((bx + rx) * s, (luftY + ry) * s, s, s); });
    bx += BOKSTAVER[ch][0].length + 1;
  }
}
function ritaKnappar() { ritaPixelknapp(elShred, KNAPPAR.shred); ritaPixelknapp(elMenyknapp, KNAPPAR.meny); ritaMusikknapp(); }
elShred.addEventListener('click', () => startaBanan());
elMenyknapp.addEventListener('click', () => oppnaFigurskarm());
elMusikknapp.addEventListener('click', e => { vaxlaMusik(); if (e.detail) elMusikknapp.blur(); });   // annars skulle mellanslag träffa knappen
elLatknapp.addEventListener('click', e => { nastaLat(); if (e.detail) elLatknapp.blur(); });

// ---------- Figurskärmen (ägarens skiss, 128x60 bildpixlar) ----------
// Öppnas med MENY. Till vänster gubben i dubbel storlek med pilar för att byta gubbe och
// namnet under; till höger en halvgenomskinlig panel med staplarna; under den STYLA
// (mössa och glasögon) och KLAR (tillbaka till startskärmen). Alla lägen och färger är
// avlästa ur ägarens skiss. I den större datorscenen står skärmen i mitten.
// Ägarens lilla typsnitt (5x5), avläst ur underrubriken TRYCK FÖR ATT ÅKA (2026-12-22).
// T R Y C K F Ö A Å är ägarens; resten har Claude ritat i samma stil. Varje tecken är 5
// rader; ett prefix före ':' är prickar två rader ovanför (Å Ä Ö). Bredden får variera.
const TECKEN = {
  A: '.###.,#...#,#####,#...#,#...#', B: '####.,#...#,####.,#...#,####.', C: '.####,#....,#....,#....,.####',
  D: '####.,#...#,#...#,#...#,####.', E: '#####,#....,####.,#....,#####', F: '.####,#....,#####,#....,#....',
  G: '.####,#....,#..##,#...#,.####', H: '#...#,#...#,#####,#...#,#...#', I: '#,#,#,#,#',
  J: '....#,....#,....#,#...#,.###.', K: '#..##,#.#..,##...,#.#..,#..##', L: '#....,#....,#....,#....,#####',
  M: '#...#,##.##,#.#.#,#...#,#...#', N: '#...#,##..#,#.#.#,#..##,#...#', O: '.###.,#...#,#...#,#...#,.###.',
  P: '####.,#...#,####.,#....,#....', R: '####.,#...#,####.,#..#.,#...#', S: '.####,#....,.###.,....#,####.',
  T: '#####,..#..,..#..,..#..,..#..', U: '#...#,#...#,#...#,#...#,.###.', V: '#...#,#...#,#...#,.#.#.,..#..',
  Y: '#...#,.#.#.,..#..,..#..,..#..', '-': '...,...,###,...,...', Z: '#####,...#.,..#..,.#...,#####', '.': '.,.,.,.,#', m: '.....,.....,####.,#.#.#,#.#.#',
  'Å': '..#..:.###.,#...#,#####,#...#,#...#', 'Ä': '.#.#.:.###.,#...#,#####,#...#,#...#', 'Ö': '.#.#.:.###.,#...#,#...#,#...#,.###.',
};
TECKEN.X = '#...#,.#.#.,..#..,.#.#.,#...#';
// räknestreck: ¤ är fem (fyra streck med ett snett över, ägarens), | är ett
TECKEN['¤'] = '#.#.#.#,#.#.###,#.###.#,###.#.#,#.#.#.#'; TECKEN['|'] = '#,#,#,#,#';
TECKEN.Q = '.###.,#...#,#...#,#..#.,.##.#';                    // ritad av Claude efter O
// (Ô har en takvinkel på två rader: '/' skiljer raderna åt)
Object.assign(TECKEN, { '=': '...,###,...,###,...', '+': '...,.#.,###,.#.,...', ':': '.,#,.,#,.', '"': '#.#,#.#,...,...,...', 'Ô': '..#../.#.#.:.###.,#...#,#...#,#...#,.###.', '?': '.###.,#...#,..##.,.....,..#..', W: '#...#,#...#,#.#.#,##.##,#...#', '!': '#,#,#,.,#', ',': '.,.,.,.,#,#', '%': '##..#,##.#.,..#..,.#.##,#..##' });
Object.entries(SIFFROR).forEach(([s, rader]) => { TECKEN[s] = rader.join(','); });   // ägarens poängsiffror
const MELLANSLAG = 2;                              // extra bildpixlar mellan ord, som i ägarens bild
const FS = {
  b: 128, h: 60,
  figur: { x: 9, y: 13 },                          // stand-bilden, dubbel storlek
  pilV: { x: 1, y: 24 }, pilH: { x: 44, y: 24 },
  linje: { x: 9, y: 46, w: 30 }, namn: { mitt: 24, y: 50 },
  // 4 bildpixlars marginal runt innehållet. Orden skrivs i mindre storlek (radStorlek), så att
  // HOPPKRAFT, luften och marginalerna får plats bredvid gubben på telefonen.
  panel: { x: 53, y: 3, w: 73, h: 41, farg: 'rgba(0,0,0,0.39)' }, radStorlek: 0.72,
  rad: { x: 57, y: 7, steg: 7 }, stapel: { x: 99, w: 2, steg: 3, antal: 8 },
  styla: { x: 55, y: 46, w: 35, h: 9, fyll: '#d4bcfc', text: 'STYLA' },
  klar: { x: 94, y: 46, w: 29, h: 9, fyll: '#cc67ff', text: 'KLAR' },
  lila: '#cc67ff', tom: '#584680', mork: '#3e0051', vit: '#ffffff', las: '#ffd84a',
  // STYLA (ägarens gif 2026-12-21): panelen glider ut åt höger, gubben flyttar till mitten
  // och rutorna glider in från sidorna. Rutorna är 40x12 med ram, små pilar och plagget i
  // dubbel storlek, centrerat i rutan. Rutorna är 2 pixlar högre än i gifen (12), så att
  // skidglasögonen (5 rader, 10 i dubbel storlek) får plats med luft runt.
  // gubben mitt mellan rutorna (42–85): 64 - 16 = 48 (gifen hade 46, ägaren ville ha mitten)
  stylaFigur: { x: 48 }, stylaLinje: { w: 34 },
  ruta: { w: 40, h: 14, fyll: '#d4bcfc', pilAv: '#b49be6' },
  rutor: [
    { id: 'mossa',    namn: 'Mössa',    x: 2,  y: 3 },
    { id: 'troja',    namn: 'Tröja',    x: 2,  y: 18 },
    { id: 'byxor',    namn: 'Byxor',    x: 2,  y: 33 },
    { id: 'glasogon', namn: 'Glasögon', x: 86, y: 3 },
    { id: 'vantar',   namn: 'Vantar',   x: 86, y: 18 },
  ],
  stylaKlar: { x: 92, y: 36, w: 29, h: 9, fyll: '#cc67ff', text: 'KLAR' },
  stylaTid: 1.0,                                   // sekunder för hela övergången
};
const LAS = ['..###..', '.#ooo#.', '.#o#o#.', '#######', '#ooooo#', '#oo#oo#', '#ooooo#', '#######'];   // o = gult, # = mörkt
const SMAPIL = ['..#', '.##', '###', '.##', '..#'];
// Delar av ägarens stående bild (16x16) som visas i tröj-, byx- och vantrutan
const VANTE = (px, py) => (py === 12 || py === 13) && (px === 2 || px === 3 || px === 12 || px === 13);
const KROPPSDEL = {
  troja: (px, py) => py >= 9 && py <= 12 && !VANTE(px, py),
  byxor: (px, py) => py >= 13 && !VANTE(px, py),
  vantar: VANTE,
};
const PIL = ['....#', '...##', '..###', '.####', '#####', '.####', '..###', '...##', '....#'];
const EGENSKAPER = ['FIKA', 'FART', 'STYRKA', 'BALANS', 'SNACKS'];
let styla = false;                                 // STYLA öppen: klädmenyn visas över panelen
const fsX = () => Math.floor((BRED - FS.b) / 2), fsY = () => Math.floor((HOJD - FS.h) / 2);
function fyll(px, py, w, h, farg) { x.fillStyle = farg; x.fillRect(px * LCELL, py * LCELL, w * LCELL, h * LCELL); }
const glyf = ch => { const [a, b] = TECKEN[ch].split(':'); return b ? { over: a.split('/'), rader: b.split(',') } : { rader: a.split(',') }; };
const GLYFER = Object.fromEntries(Object.keys(TECKEN).map(ch => [ch, glyf(ch)]));
const textBredd = s => [...s].reduce((b, ch) => b + (ch === ' ' ? MELLANSLAG : GLYFER[ch] ? GLYFER[ch].rader[0].length + 1 : 0), -1);
function skriv(s, px, py, farg) {
  x.fillStyle = farg;
  const rita1 = (rad, y) => { for (let rx = 0; rx < rad.length; rx++) if (rad[rx] === '#') x.fillRect((px + rx) * LCELL, y * LCELL, LCELL, LCELL); };
  for (const ch of s) {
    if (ch === ' ') { px += MELLANSLAG; continue; }
    const g = GLYFER[ch]; if (!g) continue;
    if (g.over) g.over.forEach((rad, i) => rita1(rad, py - 1 - g.over.length + i));
    g.rader.forEach((rad, ry) => rita1(rad, py + ry));
    px += g.rader[0].length + 1;
  }
}
// Samma typsnitt i mindre storlek: prick = skärmpixlar per bokstavspixel (heltal, så att det
// blir skarpt). px, py i bildpixlar och får vara bråk.
function skrivLiten(s, px, py, farg, prick) {
  let sx = Math.round(px * cellDev) + KANT.v * cellDev; const sy = Math.round(py * cellDev) + KANT.o * cellDev;
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = farg;
  const rita1 = (rad, ry) => { for (let rx = 0; rx < rad.length; rx++) if (rad[rx] === '#') x.fillRect(sx + rx * prick, sy + ry * prick, prick, prick); };
  for (const ch of s) {
    if (ch === ' ') { sx += MELLANSLAG * prick; continue; }
    const g = GLYFER[ch]; if (!g) continue;
    if (g.over) g.over.forEach((rad, i) => rita1(rad, i - 1 - g.over.length));
    g.rader.forEach(rita1);
    sx += (g.rader[0].length + 1) * prick;
  }
  x.restore();
}
const kontrast = (a, b) => { const p = ljushet(a), q = ljushet(b); return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); };
// Underrubrikens färg på startskärmen: den som syns bäst mot himlen och berget bakom raderna
const RUBRIKFARGER = ['#70148f', '#3e0051', '#ffffff'];
function rubrikFarg(sc, fran, till) {
  const bakom = [];
  for (let i = Math.floor(fran); i < till; i++) {
    const r = Math.max(0, Math.min(sc.rader.length - 1, i - OY));
    if (sc.rader[r]) bakom.push(sc.rader[r]);
    if (i - OY >= sc.bakMin) bakom.push(sc.bakFarg);
    if (i - OY >= sc.framMin) bakom.push(sc.framFarg);
  }
  const samst = f => Math.min(...bakom.map(b => kontrast(f, b)));
  if (samst(RUBRIKFARGER[0]) >= 4.5) return RUBRIKFARGER[0];      // helst ägarens lila
  return RUBRIKFARGER.reduce((a, b) => samst(b) > samst(a) ? b : a);
}
// Underrubriken på startskärmen och efter en krasch: direkt under rubriken, mitt i bilden.
const RAD = { meny: 'TRYCK FÖR ATT ÅKA', slut: 'TRYCK FÖR ATT ÅKA IGEN' };
// Mittlinjen (bildpixlar) som pratbubblan, underrubriken och MENY alla är centrerade på.
// Efter en krasch på telefonen ligger den till höger om mitten, så att bubblan får plats
// bredvid gubben. ner: så mycket lägre står underrubriken då, så att bubblans spets går fri.
const SLUTLAGE = DATOR ? { mitt: BRED / 2, ner: 4 } : { mitt: 80, ner: 2 };
const mittlinje = () => tillstand === 'slut' ? SLUTLAGE.mitt : BRED / 2;
function ritaUnderrubrik(s, sc) {
  const { uy: y, uh, prick } = rubrikLage(), uy = y + (tillstand === 'slut' ? SLUTLAGE.ner : 0);
  skrivLiten(s, mittlinje() - textBredd(s) * prick / cellDev / 2, uy + 2 * prick / cellDev, rubrikFarg(sc, uy, uy + uh), prick);
}
function ritaPil(px, py, spegel) {
  x.fillStyle = FS.lila;
  PIL.forEach((rad, ry) => { for (let rx = 0; rx < 5; rx++) if (rad[spegel ? 4 - rx : rx] === '#') x.fillRect((px + rx) * LCELL, (py + ry) * LCELL, LCELL, LCELL); });
}
function ritaFsKnapp(k, ox, oy, av) {
  if (av) x.globalAlpha = 0.4;
  fyll(ox + k.x, oy + k.y, k.w, k.h, FS.mork);
  fyll(ox + k.x + 1, oy + k.y + 1, k.w - 2, k.h - 2, k.fyll);
  skriv(k.text, ox + k.x + 1 + Math.floor((k.w - 2 - textBredd(k.text)) / 2), oy + k.y + 2, FS.mork);
  x.globalAlpha = 1;
}
// STYLA-övergången: stylaT går från 0 (vanliga skärmen) till 1 (rutorna) och tillbaka
let stylaT = 0, stylaMal = 0, stylaSenast = 0;
const mjuk = v => v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
function stegaStyla() {
  const nu = performance.now() / 1000, dt = stylaSenast ? Math.min(0.25, nu - stylaSenast) : 0;
  stylaSenast = nu;
  if (lugnt) stylaT = stylaMal;
  else if (stylaT < stylaMal) stylaT = Math.min(stylaMal, stylaT + dt / FS.stylaTid);
  else if (stylaT > stylaMal) stylaT = Math.max(stylaMal, stylaT - dt / FS.stylaTid);
}
// Alternativen för en ruta: mössa och glasögon har inget (null) först, tröja, byxor och
// vantar har alltid en färg (gubbens egen när inget är valt).
// Figurer utan plagg (katten än så länge) kan inte stylas: STYLA ritas blekt och går inte att trycka på
const kanStyla = () => !figurLas(val.figur) && Object.keys(FIGURER[val.figur].plagg).length > 0;
function rutAlternativ(id) {
  const f = FIGURER[val.figur], plagg = f.plagg[id];
  if (!plagg) return [];
  if (plagg.farga) return Object.keys(plagg.val);
  return [null, ...Object.keys(plagg.val).filter(vid => figurbilder[val.figur].plagg[id][vid])];
}
function ritaLas(lx, ly) {
  LAS.forEach((rad, ry) => { for (let rx = 0; rx < rad.length; rx++) if (rad[rx] !== '.') fyll(lx + rx, ly + ry, 1, 1, rad[rx] === '#' ? FS.mork : FS.las); });
}
// Den låsta figurens stående bild i en enda mörk färg
function figurSiluett() {
  const s = figur.stand;
  if (!s.siluett) {
    const c = document.createElement('canvas'); c.width = s.c.width; c.height = s.c.height;
    const g = c.getContext('2d', SRGB); g.drawImage(s.c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = FS.mork; g.fillRect(0, 0, c.width, c.height);
    s.siluett = c;
  }
  return s.siluett;
}
function ritaRuta(r, px, py) {
  const R = FS.ruta, kanByta = rutAlternativ(r.id).length > 1;
  fyll(px, py, R.w, R.h, FS.mork);
  fyll(px + 1, py + 1, R.w - 2, R.h - 2, R.fyll);
  // plagget i dubbel storlek, mitt i rutans insida (38x10)
  const ik = figur.ikoner && figur.ikoner[r.id];
  if (ik && ik.ram) {
    const [bx, by, bw, bh] = ik.ram;
    const ix = px + 1 + Math.floor((R.w - 2 - 2 * bw) / 2) - 2 * bx, iy = py + 1 + Math.floor((R.h - 2 - 2 * bh) / 2) - 2 * by;
    x.drawImage(ik.c, ix * LCELL, iy * LCELL, ik.w * 2, ik.h * 2);
  }
  if (titt[r.id]) {
    // hänglåset mitt i rutan, med mörk kant så att det syns mot både siluetten och rutan
    ritaLas(px + Math.floor((R.w - LAS[0].length) / 2), py + Math.floor((R.h - LAS.length) / 2));
  }
  x.fillStyle = kanByta ? FS.lila : R.pilAv;
  SMAPIL.forEach((rad, ry) => {
    for (let rx = 0; rx < 3; rx++) {
      if (rad[rx] === '#') x.fillRect((px + 2 + rx) * LCELL, (py + 4 + ry) * LCELL, LCELL, LCELL);
      if (rad[2 - rx] === '#') x.fillRect((px + R.w - 5 + rx) * LCELL, (py + 4 + ry) * LCELL, LCELL, LCELL);
    }
  });
}
// Hög hatt med duva (ägarens pixlar 2026-12-25). plats: så många bildpixlar hatten och duvan tar ovanför huvudet.
// När man väljer hatten: efter vanta sekunder lyfts den (lyft, under tid upp), duvan sitter kvar en stund (sitt),
// flyger sedan snett uppåt ända ut ur bild (fart scenpixlar i sekunden, fps bilder i sekunden; flyg räknas om efter skärmen) och hatten sätter sig igen (ner).
// Sedan upprepas det så länge figurskärmen syns, med igen[0] + slump igen[1] sekunders paus.
// sank: så många bildpixlar ner över pannan hatten sitter. ner_fs: så mycket gubben flyttas ner på figurskärmen.
const HATT = { plats: 5, sank: 1, ner_fs: 4, igen: [10, 20], vanta: 2, upp: 0.35, lyft: 8, sitt: 0.6, flyg: 1.7, fart: 70, fps: 10, ner: 0.35 };
const hatt = { bild: null, duva: [], sitter: null };
let duvaStart = 0;
async function laddaHatt() {
  hatt.bild = await ladda('bilder/hatt/hatt.png');
  hatt.sitter = await ladda('bilder/hatt/duva_sitter.png');
  hatt.duva = await Promise.all([1, 2, 3, 4, 5, 6].map(n => ladda('bilder/hatt/duva_' + n + '.png')));
}
// Huvudets mitt i bildpixlar: mitten av kroppens översta rad
function huvudMitt(kropp) {
  const d = pixlar(kropp); let a = -1, b = -1;
  for (let i = 0; i < kropp.width; i++) if (d[i * 4 + 3] >= 128) { if (a < 0) a = i; b = i; }
  return Math.round((a + b + 1) / 2);
}
// Gubben med plats ovanför huvudet, och hatten dit om den ges. Brättet täcker de tre översta raderna.
// I sidoprofil (sida) tas en pixelrad bort längs högra kanten, på både brättet och kullen.
function paHatt(bild, kropp, h, sida) {
  const c = document.createElement('canvas'); c.width = bild.width; c.height = bild.height + HATT.plats;
  const g = c.getContext('2d', { ...SRGB, willReadFrequently: true }); g.drawImage(bild, 0, HATT.plats);
  if (h) {
    const w = h.width - (sida ? 1 : 0);
    g.drawImage(sida ? smalHatt(h) : h, 0, 0, w, h.height, Math.max(0, Math.min(c.width - w, huvudMitt(kropp) - h.width / 2)), HATT.sank, w, h.height);
  }
  return c;
}
// Kullen (raderna ovanför brättets två) en pixel smalare till höger
function smalHatt(h) {
  const c = document.createElement('canvas'); c.width = h.width; c.height = h.height;
  const g = c.getContext('2d', SRGB); g.drawImage(h, 0, 0);
  g.clearRect(h.width - 3, 0, 1, h.height - 2);
  return c;
}
const duvaTid = () => (performance.now() - duvaStart) / 1000 - HATT.vanta;
function duvanSyns() {
  if (lugnt || val.mossa !== 'hatt' || !figur.stand.utanHatt) return false;
  if (!duvaStart) duvaStart = performance.now();
  const t_ = duvaTid();
  if (t_ > HATT.upp + HATT.sitt + HATT.flyg + HATT.ner) {   // klart: nästa gång efter en paus
    duvaStart = performance.now() + (HATT.igen[0] + Math.random() * HATT.igen[1] - HATT.vanta) * 1000;
    return false;
  }
  return t_ >= 0;
}
// Gubben i dubbel storlek utan hatt och den lyfta hatten, med duvan så länge den sitter. gx, gy: gubbens övre vänstra hörn (scenpixlar).
function ritaDuvan(gx, gy) {
  const s = figur.stand.utanHatt, t_ = duvaTid(), mitt = figur.stand.mitt, flygT = t_ - HATT.upp - HATT.sitt, nerT = flygT - HATT.flyg;
  const bild = (b, px, py) => x.drawImage(b, Math.round(px) * LCELL, Math.round(py) * LCELL, b.width * 2 * LCELL, b.height * 2 * LCELL);
  x.drawImage(s.c, gx * LCELL, gy * LCELL, s.w * 2, s.h * 2);
  const lyft = nerT > 0 ? HATT.lyft * (1 - Math.min(1, nerT / HATT.ner)) : HATT.lyft * Math.min(1, t_ / HATT.upp);
  bild(hatt.bild, gx + 2 * (mitt - 7), gy + 2 * (HATT.sank - Math.round(lyft)));
  // duvan sitter som i ägarens exempel: nedersta raden på huvudets översta
  if (flygT < 0) bild(hatt.sitter, gx + 2 * (mitt - 2), gy + 2 * (HATT.plats - 4));
}
// Den flygande duvan ritas sist, så att den syns framför rutorna
function ritaDuvaFlyger(gx, gy) {
  const flygT = duvaTid() - HATT.upp - HATT.sitt;
  const x0 = gx + 2 * (figur.stand.mitt - 2), y0 = gy + 2 * (HATT.plats - 5);
  // målet ligger strax utanför skärmens övre högra hörn, så att duvan alltid hinner ur bild
  const x1 = BRED + KANT.h + 2, y1 = -KANT.o - 14;
  HATT.flyg = Math.hypot(x1 - x0, y1 - y0) / HATT.fart;
  if (flygT < 0 || flygT >= HATT.flyg) return;
  const k = flygT / HATT.flyg, b = hatt.duva[Math.floor(flygT * HATT.fps) % hatt.duva.length];
  const px = Math.round(x0 + (x1 - x0) * k), py = Math.round(y0 + (y1 - y0) * k);
  x.drawImage(b, px * LCELL, py * LCELL, b.width * 2 * LCELL, b.height * 2 * LCELL);

}
let figurcitat = '', figurcitatTill = 0;           // det gubben säger och när (ms) det försvinner
const pratar = () => figurcitat && stylaT === 0 && !styla && performance.now() < figurcitatTill;
// Ett tryck till på gubben, på bubblan eller bredvid stänger citatet
function tystna() { figurcitatTill = 0; elFigurnamn.textContent = ''; }
function prataFigur() {
  if (figurLas(val.figur)) return;                 // låsta figurer säger ingenting (ägaren)
  const lista = (FIGURCITAT.citat[val.figur] || []).map(text => ({ text }));
  if (!lista.length) return;
  spelaEffekt('klick');
  if (pratar()) { tystna(); return; }
  figurcitat = slumpaText(lista, figurcitat);
  figurcitatTill = performance.now() + (FIGURCITAT.tid + figurcitat.length * FIGURCITAT.perTecken) * 1000;
  elFigurnamn.textContent = figurcitat;
}
// Bubblan täcker egenskapsrutan, och spetsen pekar mot gubben. Texten så stor som ryms.
function ritaFigurcitat(ox, oy) {
  const p = FS.panel, s = figurcitat.toUpperCase(), minst = Math.max(1, Math.floor(cellDev * FIGURCITAT.storlek[1]));
  let prick = Math.max(minst, Math.floor(cellDev * FIGURCITAT.storlek[0])), rader, st;
  for (; ; prick--) {
    st = prick / cellDev; rader = radbryt(s, (p.w - 8) / st);
    if (((rader.length * 8 - 1) * st <= p.h - 6 && Math.max(...rader.map(textBredd)) * st <= p.w - 8) || prick <= minst) break;
  }
  ritaBubbla(ox + p.x, oy + p.y, p.w, p.h);
  ritaSpets(SPETS_SIDA, ox + p.x - 3, oy + p.y + 14);
  const hojd = (rader.length * 8 - 3) * st;        // bokstävernas höjd från första till sista raden
  rader.forEach((rad, i) => skrivLiten(rad, ox + p.x + (p.w - textBredd(rad) * st) / 2, oy + p.y + (p.h - hojd) / 2 + i * 8 * st, BUBBLA.ram, prick));
}
function ritaFigurskarm() {
  stegaStyla();
  const ox = fsX(), oy = fsY(), fig = FIGURER[val.figur], f = standBild();
  const ut = mjuk(stylaT / 0.5), in_ = mjuk((stylaT - 0.5) / 0.5);    // panelen ut, rutorna in
  const flytt = Math.round((FS.stylaFigur.x - FS.figur.x) * mjuk((stylaT - 0.05) / 0.45));
  const fx = FS.figur.x + flytt;
  const last = figurLas(val.figur);        // låst figur: siluett med hänglås, och poängen i stället för namnet
  const ner = !last && val.mossa === 'hatt' ? HATT.ner_fs : 0;
  const figY = oy + FS.figur.y + ner - (last ? 0 : (f.topp || figur.stand.topp || 0)) * 2;
  if (!last && duvanSyns()) ritaDuvan(ox + fx, figY);
  else x.drawImage(last ? figurSiluett() : f.c, (ox + fx) * LCELL, figY * LCELL, f.w * 2, f.h * 2);
  if (last) ritaLas(ox + fx + 16 - 3, oy + FS.figur.y + 13);
  if (ut < 1) { ritaPil(ox + FS.pilV.x + flytt, oy + FS.pilV.y, false); ritaPil(ox + FS.pilH.x + flytt, oy + FS.pilH.y, true); }
  const lw = Math.round(FS.linje.w + (FS.stylaLinje.w - FS.linje.w) * mjuk(stylaT / 0.5));
  // linjen och namnet centreras under gubben (figurens mitt = fx + 16)
  fyll(ox + fx + 16 - Math.floor(lw / 2), oy + FS.linje.y + ner, lw, 1, FS.lila);
  if (last || (tittSenast && stylaT === 1)) {
    const s = kvarText(last || tittSenast), prick = Math.max(1, Math.floor(cellDev * FS.radStorlek));
    skrivLiten(s, ox + fx + 16 - textBredd(s) * prick / cellDev / 2, oy + FS.namn.y + ner, FS.mork, prick);
  } else {
    skriv(fig.namn, ox + fx + 16 - Math.floor(textBredd(fig.namn) / 2), oy + FS.namn.y + ner, FS.mork);
  }
  if (ut < 1) {
    // panelen, staplarna, STYLA och KLAR glider ut till höger kant av scenen
    const dx = Math.round(ut * (BRED + KANT.h - ox - FS.panel.x + 1)), o = ox + dx;
    const p = FS.panel;
    if (!pratar()) fyll(o + p.x, oy + p.y, p.w, p.h, p.farg);   // pratbubblan står på samma plats
    const egenskaper = last ? fig.egenskaper.map(() => ['???', 0, FS.stapel.antal]) : fig.egenskaper || EGENSKAPER.map((ord, i) => !i && fig.forsta ? [...fig.forsta, FS.stapel.antal]
      : i === EGENSKAPER.length - 1 && fig.sist ? [...fig.sist, FS.stapel.antal] : [ord, (fig.staplar && fig.staplar[i]) || 0, FS.stapel.antal]);
    if (!pratar()) egenskaper.forEach(([ord, v, antal], i) => {
      const ry = oy + FS.rad.y + i * FS.rad.steg;
      const prick = Math.max(1, Math.floor(cellDev * FS.radStorlek));
      skrivLiten(ord, o + FS.rad.x, ry + 2.5 * (1 - prick / cellDev), FS.vit, prick);
      if (typeof v === 'string') {         // text i stället för rutor; för lång text slutar där rutorna slutar
        const slut = FS.stapel.x + FS.stapel.antal * FS.stapel.steg - 1;
        skrivLiten(v, o + Math.min(FS.stapel.x, slut - textBredd(v) * prick / cellDev), ry + 2.5 * (1 - prick / cellDev), FS.lila, prick);
        return;
      }
      for (let s = 0; s < antal; s++) fyll(o + (fig.stapelX || FS.stapel.x) + s * FS.stapel.steg, ry, FS.stapel.w, 5, s < v ? FS.lila : FS.tom);
    });
    ritaFsKnapp(FS.styla, o, oy, !kanStyla());
    ritaFsKnapp(FS.klar, o, oy);
  }
  if (pratar()) ritaFigurcitat(ox, oy);
  if (in_ > 0) {
    // rutorna glider in från scenens kanter: vänster kolumn från vänster, höger från höger
    const vanster = Math.round((1 - in_) * (KANT.v + ox + FS.ruta.w + 2)), hoger = Math.round((1 - in_) * (BRED + KANT.h - ox - 86 + 1));
    FS.rutor.forEach(r => ritaRuta(r, ox + r.x + (r.x < 64 ? -vanster : hoger), oy + r.y));
    ritaFsKnapp(FS.stylaKlar, ox + hoger, oy);
  }
  if (!last && duvanSyns()) ritaDuvaFlyger(ox + fx, figY);
  placeraFigurknappar();
}
// Osynliga knappar ovanpå de ritade, så att de går att trycka på, nå med tangentbordet
// och läsa med skärmläsare. Ytan runt pilarna är lite större än pilen.
const elYta = document.getElementById('yta');
const elFigurknappar = document.createElement('div');
elFigurknappar.id = 'figurknappar'; elFigurknappar.hidden = true;
const elFigurnamn = document.createElement('p');
elFigurnamn.className = 'dold'; elFigurnamn.setAttribute('aria-live', 'polite');
elFigurknappar.appendChild(elFigurnamn);
// lage: 'vanlig' visas på vanliga skärmen, 'styla' när rutorna står still
const FSKNAPPAR = {
  forra: { lage: 'vanlig', yta: [0, 20, 9, 17], text: 'Föregående figur', nar: () => bytFigur(-1) },
  nasta: { lage: 'vanlig', yta: [42, 20, 9, 17], text: 'Nästa figur', nar: () => bytFigur(1) },
  styla: { lage: 'vanlig', yta: [FS.styla.x, FS.styla.y, FS.styla.w, FS.styla.h], text: 'Styla: välj kläder', nar: () => oppnaStyla() },
  klar:  { lage: 'vanlig', yta: [FS.klar.x, FS.klar.y, FS.klar.w, FS.klar.h], text: 'Klar', nar: () => klar() },
  prata: { lage: 'vanlig', yta: [10, 12, 31, 34], text: 'Prata med figuren', nar: () => prataFigur() },   // easter egg
};
// Varje ruta: vänstra halvan bakåt, högra halvan framåt (lätta att träffa)
FS.rutor.forEach(r => {
  FSKNAPPAR[r.id + '_forra'] = { lage: 'styla', ruta: r.id, yta: [r.x, r.y, FS.ruta.w / 2, FS.ruta.h], text: r.namn + ': föregående', nar: () => bytPlagg(r.id, -1) };
  FSKNAPPAR[r.id + '_nasta'] = { lage: 'styla', ruta: r.id, yta: [r.x + FS.ruta.w / 2, r.y, FS.ruta.w / 2, FS.ruta.h], text: r.namn + ': nästa', nar: () => bytPlagg(r.id, 1) };
});
FSKNAPPAR.stylaKlar = { lage: 'styla', yta: [FS.stylaKlar.x, FS.stylaKlar.y, FS.stylaKlar.w, FS.stylaKlar.h], text: 'Klar med stylingen', nar: () => klar() };
Object.entries(FSKNAPPAR).forEach(([id, k]) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'fsknapp';
  b.setAttribute('aria-label', k.text); b.addEventListener('click', k.nar);
  if (id === 'prata') b.classList.add('hemlig');
  k.el = b; elFigurknappar.appendChild(b);
});
elYta.appendChild(elFigurknappar);
let fsPlats = '';
function bildRuta(bx, by, bw, bh) {
  // bildpixlar på figurskärmen -> skärmpunkter inne i #yta
  // Utan zoom står skissen i mitten av scenen (fsX, fsY); inzoomad fyller den hela duken.
  const z = fsZoom(), ix = z === 1 ? fsX() : 0, iy = z === 1 ? fsY() : 0;
  const r = scenRuta(), y = elYta.getBoundingClientRect(), s = r.width / BRED * z;
  return [r.left - y.left + (ix + bx) * s, r.top - y.top + (iy + by) * s, bw * s, bh * s];
}
let fsFas = 'vanlig';
function placeraFigurknappar() {
  if (tillstand !== 'figur') return;
  // under övergången går inga knappar att trycka på
  const fas = stylaT === 0 ? 'vanlig' : stylaT === 1 ? 'styla' : 'ingen';
  const rr = scenRuta();
  const nyckel = [rr.left, rr.top, rr.width, fas, val.figur, BRED, fsZoom()].join(':');
  if (nyckel === fsPlats) return; fsPlats = nyckel;
  const iFokus = elFigurknappar.contains(document.activeElement) || document.activeElement === document.body;
  Object.values(FSKNAPPAR).forEach(k => {
    const [l, t, w, h] = bildRuta(...k.yta);
    Object.assign(k.el.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px' });
    k.el.hidden = k.lage !== fas || (k.ruta && rutAlternativ(k.ruta).length < 2) || (k === FSKNAPPAR.styla && !kanStyla());
  });
  if (fas !== fsFas) {
    const forra = fsFas; fsFas = fas;
    if (iFokus && fas === 'styla') FSKNAPPAR.mossa_nasta.el.focus();
    if (iFokus && fas === 'vanlig' && forra !== 'vanlig') FSKNAPPAR.styla.el.focus();
  }
}
function placeraStyla() { /* klädmenyn i HTML används inte längre (se STYLA-rutorna) */ }
function oppnaFigurskarm() {
  titt = {}; tittSenast = null; figurcitat = '';
  tillstand = 'figur'; duvaStart = 0; styla = false; stylaT = stylaMal = 0; fsFas = 'vanlig'; fsPlats = ''; elInfo.textContent = '';
  elFigurnamn.textContent = 'Figur ' + FIGURER[val.figur].namn;
  visaMeny(); FSKNAPPAR.nasta.el.focus();
}
function bytPlagg(id, steg) {
  const alt = rutAlternativ(id); if (alt.length < 2) return;
  const plagg = FIGURER[val.figur].plagg[id];
  const i = (alt.indexOf(titt[id] || val[id] || plagg.egen || null) + steg + alt.length) % alt.length;
  const last = lasFor(id, alt[i]), namn = plagg.namn + ': ' + (alt[i] ? plagg.val[alt[i]] : (plagg.inget || 'Inga'));
  delete titt[id]; tittSenast = null;
  if (last) { titt[id] = alt[i]; tittSenast = last; }        // bara titta: gubben behåller det den har på sig
  // gubbens egen färg sparas som null (inget valt)
  else { val[id] = alt[i] === plagg.egen ? null : alt[i]; sparaVal(); if (id === 'mossa') duvaStart = alt[i] === 'hatt' ? performance.now() : 0; }
  byggFigur();
  elFigurnamn.textContent = last ? namn + ', låst. ' + kvarText(last).toLowerCase() : namn;
}
// Ett låst plagg går att titta på i rutan men inte ta på sig: titt[plagg] är det som visas där
// (mörk siluett med hänglås), och under gubben står vad som är kvar i stället för namnet.
let titt = {}, tittSenast = null;
let valForeTitt = null;                            // valet innan man tittade på en låst figur
function bytFigur(steg) {
  const ids = Object.keys(FIGURER), i = (ids.indexOf(val.figur) + steg + ids.length) % ids.length;
  // varje gubbe börjar alltid i sin egen startdräkt, utan mössa och glasögon (ägaren)
  // En låst figur går att titta på men inte åka med: KLAR går tillbaka till valForeTitt
  const last = figurLas(ids[i]); figurcitat = '';
  if (last) { valForeTitt = valForeTitt || val; val = { figur: ids[i] }; }
  else { valForeTitt = null; val = stada({ figur: ids[i] }); sparaVal(); }
  byggFigur(); byggMeny();
  elFigurnamn.textContent = last ? 'Låst figur. ' + kvarText(last).toLowerCase() : 'Figur ' + FIGURER[ids[i]].namn;
}
function oppnaStyla() {
  figurcitat = ''; styla = true; stylaMal = 1; stylaSenast = 0; fsPlats = '';
}
function klar() {
  fsPlats = '';
  if (Object.keys(titt).length) { titt = {}; tittSenast = null; byggFigur(); }
  if (valForeTitt) { val = valForeTitt; valForeTitt = null; byggFigur(); byggMeny(); }
  if (styla) { styla = false; stylaMal = 0; stylaSenast = 0; return; }
  tillstand = 'meny'; elInfo.textContent = INFO_MENY; visaMeny(); elMenyknapp.focus();
  valjMusik();
}

// ---------- Bilder ----------
// Alla bilder ligger också samlade i bilder.json (gjord med packa_bilder.ps1), så att sidan hämtar en
// fil i stället för hundratals. Saknas en bild där hämtas den som vanligt. På den egna datorn används
// alltid bildfilerna, så att en ändrad bild syns direkt. ?paket=ja använder bilder.json även där.
let bildpaket = {};
async function laddaPaket() {
  if (['127.0.0.1', 'localhost'].includes(location.hostname) && params.get('paket') !== 'ja') return;
  try { const svar = await fetch('bilder.json'); if (svar.ok) bildpaket = await svar.json(); } catch (e) { /* bilderna hämtas en och en */ }
}
function ladda(src) {
  return new Promise((ok, fel) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => fel(new Error('Kunde inte ladda ' + src));
    i.src = bildpaket[src] ? 'data:image/png;base64,' + bildpaket[src] : src;
  });
}
// Förstora en eller flera bilder (lager) till en canvas, utan utjämning
function forstora(lager) {
  const b = lager[0];
  const c = document.createElement('canvas');
  c.width = b.width * cellDev; c.height = b.height * cellDev;
  const g = c.getContext('2d', SRGB);
  g.imageSmoothingEnabled = false;
  lager.forEach(i => g.drawImage(i, 0, 0, c.width, c.height));
  return { c, w: b.width * LCELL, h: b.height * LCELL };
}
// Kontur runt en bild (1:1): alla tomma pixlar som har en ifylld granne. Bilden blir en
// bildpixel större åt varje håll. Används när gubben fångar en flinga.
function konturAv(liten) {
  const w = liten.width, h = liten.height, d = pixlar(liten);
  const fylld = (px, py) => px >= 0 && py >= 0 && px < w && py < h && d[(py * w + px) * 4 + 3] >= 128;
  const c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2;
  const g = c.getContext('2d', SRGB); g.fillStyle = FLINGA.kontur.farg;
  for (let py = -1; py <= h; py++) for (let px = -1; px <= w; px++) {
    if (!fylld(px, py) && (fylld(px - 1, py) || fylld(px + 1, py) || fylld(px, py - 1) || fylld(px, py + 1))) g.fillRect(px + 1, py + 1, 1, 1);
  }
  return forstora([c]);
}
// stand (utan skidor) används inte i backen, bara utanför skidbanan: i menyns förhandsbild.
let figur = {}, hinderBild = {}, starttext = null;
// Ägarens logga PIXEL 2D PISTE (57x24 bildpixlar) på startskärmen, i samma pixelstorlek som
// MENY. PISTE är centrerat under första raden. Vita och ljusrosa pixlar i 2D
// är ägarens glitter: de tänds och släcks i spelet, tillsammans med några extra ställen.
const STARTTEXT = { bild: 'bilder/text/logga.png' };
const LOGGA_GLITTER = { extra: 14, takt: [1.8, 3.2], tand: 0.35, rosa: '#ff00dd', rod: '#ff0011', ljusRosa: '#ff99f1', ljusRod: '#ff99a0' };
let loggaGlitter = [];                             // { x, y, ljus, takt, fas }
function byggLogga(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', SRGB); g.drawImage(img, 0, 0);
  const d = pixlar(img), G = LOGGA_GLITTER, hex = (px, py) => {
    const i = (py * img.width + px) * 4;
    if (px < 0 || py < 0 || px >= img.width || py >= img.height || !d[i + 3]) return '';
    return '#' + [0, 1, 2].map(k => d[i + k].toString(16).padStart(2, '0')).join('');
  };
  const prickar = [], andra = [];
  for (let py = 0; py < img.height; py++) for (let px = 0; px < img.width; px++) {
    const f = hex(px, py); let under = null;
    if (f === G.ljusRosa) under = G.rosa; else if (f === G.ljusRod) under = G.rod;
    // vit pixel: på kanten är det rosa under, annars rött
    else if (f === '#ffffff') under = [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([a, b]) => !hex(px + a, py + b)) ? G.rosa : G.rod;
    if (under) { prickar.push([px, py, under]); g.fillStyle = under; g.fillRect(px, py, 1, 1); }
    else if (f === G.rosa || f === G.rod) andra.push([px, py, f]);
  }
  for (let n = 0; n < G.extra && andra.length; n++) prickar.push(andra.splice(Math.floor(Math.random() * andra.length), 1)[0]);
  loggaGlitter = prickar.map(([px, py, f]) => ({ x: px, y: py, ljus: f === G.rosa ? G.ljusRosa : G.ljusRod,
    takt: G.takt[0] + Math.random() * (G.takt[1] - G.takt[0]), fas: Math.random() }));
  return lugnt ? img : c;                          // mindre rörelse: ägarens bild som den är
}
function ritaLoggaGlitter(px, py) {
  if (lugnt) return;
  const nu = performance.now() / 1000, T = LOGGA_GLITTER.tand;
  loggaGlitter.forEach(p => {
    const k = (nu / p.takt + p.fas) % 1; if (k >= T) return;
    x.fillStyle = k > T * 0.3 && k < T * 0.7 ? '#ffffff' : p.ljus;
    x.fillRect((px + p.x) * LCELL, (py + p.y) * LCELL, LCELL, LCELL);
  });
}
const KONFETTI = { antal: 70, fargar: ['#cc67ff', '#70148f', '#fff8ad', '#ff7eb6', '#6fd6ff', '#8be38b'] };
// scener[namn] = { rader, stjarnor, bergBak, bergFram, sno, kant, spar } – en per bakgrund
const scener = {};
const figurMitt = p => FIGURER[val.figur].mitt[p];
// figurbilder[figur] = { kropp: { pose: bild }, plagg: { plagg: { val: { pose: bild } } } }
let figurbilder = {};

async function laddaAllt() {
  await laddaPaket();
  await Promise.all([laddaHatt(), laddaSkog(), laddaDrakt()]);
  await laddaFigurer();
  const filer = {};
  Object.values(TYPER).forEach(t => { filer[t.bild] = 'bilder/hinder/' + t.bild + '.png'; });
  Object.entries(BAKGRUNDER).forEach(([bid, fil]) => { filer['bg/' + bid] = fil; });
  filer.starttext = STARTTEXT.bild;
  const namn = Object.keys(filer);
  const bilder = await Promise.all(namn.map(n => ladda(filer[n])));
  kallbilder = {}; namn.forEach((n, i) => { kallbilder[n] = bilder[i]; });
  bildpaket = {};                       // behövs inte längre
  lasBakgrund();
  forstoraAlla();
}
// Alla figurer och plagg laddas direkt (små filer), så att menyn byter utan väntan.
// Kroppen måste finnas. Saknas en plaggbild hoppas just det valet över i menyn
// i stället för att hela spelet stannar.
async function laddaFigurer() {
  const valfri = src => ladda(src).catch(() => { console.warn('Saknas:', src); return null; });
  for (const [fid, f] of Object.entries(FIGURER)) {
    const fb = { kropp: {}, plagg: {} };
    await Promise.all(POSER.map(async p => { fb.kropp[p] = await ladda(f.mapp + 'kropp_' + p + '.png'); }));
    for (const [pid, plagg] of Object.entries(f.plagg)) {
      fb.plagg[pid] = {};
      if (plagg.farga) continue;                      // färgas om i kroppen, inga bilder
      for (const vid of Object.keys(plagg.val)) {
        if (vid === 'krona') { fb.plagg[pid][vid] = { krona: true }; continue; }   // en bild för alla, se DRAKT
        if (vid === 'hatt') { fb.plagg[pid][vid] = { hatt: true }; continue; }   // en bild för alla, se HATT
        const bilder = {};
        const unika = [...new Set(POSER.map(p => plaggPose(plagg, p)))];
        const laddade = await Promise.all(unika.map(b => valfri(f.mapp + pid + '_' + vid + '_' + b + '.png')));
        if (laddade.some(b => !b)) continue;          // ofullständigt plagg visas inte
        unika.forEach((b, i) => { bilder[b] = laddade[i]; });
        fb.plagg[pid][vid] = bilder;
      }
    }
    figurbilder[fid] = fb;
  }
  val = stada(val);
  Object.keys(FIGURER[val.figur].plagg).forEach(pid => {
    if (val[pid] && !FIGURER[val.figur].plagg[pid].farga && !figurbilder[val.figur].plagg[pid][val[pid]]) val[pid] = null;
  });
}
// Bygg figurens bilder för det valda: kroppen och valda plagg ovanpå, pose för pose
// ---------- Volten: vridna bilder som håller ihop ----------
// Att vrida pixelkonst rakt av gör sneda linjer (ben, stavar, skidor) till lösa
// pixlar. Därför används RotSprite: bilden förstoras 8 gånger med Scale2x (som
// rundar av trappstegen utan nya färger), vrids och plockas sedan ner till vanlig
// storlek igen. Steg på 90° vrids exakt, pixel för pixel.
// Vridningen sker runt figurens mitt (mitten av alla synliga pixlar, skidorna med).
function scale2x(src, w, h) {
  const ut = new Uint32Array(w * h * 4), W = w * 2;
  const p = (x, y) => src[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const P = p(x, y), A = p(x, y - 1), B = p(x + 1, y), C = p(x - 1, y), D = p(x, y + 1);
    let e0 = P, e1 = P, e2 = P, e3 = P;
    if (C === A && C !== D && A !== B) e0 = A;
    if (A === B && A !== C && B !== D) e1 = B;
    if (D === C && D !== B && C !== A) e2 = C;
    if (B === D && B !== A && D !== C) e3 = D;
    const i = y * 2 * W + x * 2;
    ut[i] = e0; ut[i + 1] = e1; ut[i + W] = e2; ut[i + W + 1] = e3;
  }
  return ut;
}
function byggVolt(liten) {
  const w = liten.width, h = liten.height;
  const d = liten.getContext('2d', SRGB).getImageData(0, 0, w, h);
  const src = new Uint32Array(d.data.buffer.slice(0));
  for (let i = 0; i < src.length; i++) if ((src[i] >>> 24) < 128) src[i] = 0;   // halvgenomskinligt = tomt
  // figurens mitt, avrundad till ett hörn i rutnätet så att 90° blir exakt
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (src[y * w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  const px = Math.round((x0 + x1) / 2), py = Math.round((y0 + y1) / 2);
  let stor = src, sw = w, sh = h;
  for (let k = 0; k < 3; k++) { stor = scale2x(stor, sw, sh); sw *= 2; sh *= 2; }
  const n = 2 * Math.ceil(Math.max(Math.hypot(px, py), Math.hypot(w - px, py), Math.hypot(px, h - py), Math.hypot(w - px, h - py))) + 2;
  [1, -1].forEach(riktning => {
    voltBilder[riktning] = [];
    for (let s = 0; s < VOLT_STEG; s++) {
      const vinkel = riktning * s / VOLT_STEG * Math.PI * 2, cos = Math.cos(vinkel), sin = Math.sin(vinkel);
      const rak = s * 4 % VOLT_STEG === 0;          // 0°, 90°, 180°, 270°
      const c = document.createElement('canvas'); c.width = n; c.height = n;
      const g = c.getContext('2d', SRGB), ut = g.createImageData(n, n), u32 = new Uint32Array(ut.data.buffer);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        // punkt i den vridna bilden -> punkt i originalet (vrid tillbaka runt mitten)
        const dx = i + 0.5 - n / 2, dy = j + 0.5 - n / 2;
        const sx = px + dx * cos + dy * sin, sy = py - dx * sin + dy * cos;
        let farg = 0;
        if (rak) { const ix = Math.floor(sx), iy = Math.floor(sy); if (ix >= 0 && iy >= 0 && ix < w && iy < h) farg = src[iy * w + ix]; }
        else { const ix = Math.floor(sx * 8), iy = Math.floor(sy * 8); if (ix >= 0 && iy >= 0 && ix < sw && iy < sh) farg = stor[iy * sw + ix]; }
        u32[j * n + i] = farg;
      }
      g.putImageData(ut, 0, 0);
      voltBilder[riktning].push(Object.assign(forstora([c]), { kontur: konturAv(c) }));
    }
  });
  voltBilder.info = { n, px, py };
}
// Lagren läggs ihop pixel för pixel i bildpixlar (1:1): täckande pixlar (alfa 255) ritas
// över, halvgenomskinliga (alfa 16–254, t.ex. tonat glas) blandas med det som ligger under,
// nästan osynliga (alfa 1–15) suddar ut det som ligger under.
function komponera(lager) {
  const liten = document.createElement('canvas'); liten.width = lager[0].width; liten.height = lager[0].height;
  const lg = liten.getContext('2d', { ...SRGB, willReadFrequently: true }); lg.drawImage(lager[0], 0, 0);
  if (lager.length > 1) {
    const ut = lg.getImageData(0, 0, liten.width, liten.height), u = ut.data;
    lager.slice(1).forEach(l => {
      const d = pixlar(l);
      for (let i = 0; i < u.length; i += 4) {
        const a = d[i + 3];
        if (a === 255 || (a >= 16 && u[i + 3] === 0)) { u[i] = d[i]; u[i + 1] = d[i + 1]; u[i + 2] = d[i + 2]; u[i + 3] = 255; }
        else if (a >= 16) { const t = a / 255; for (let k = 0; k < 3; k++) u[i + k] = Math.round(t * d[i + k] + (1 - t) * u[i + k]); }
        else if (a > 0) u[i + 3] = 0;
      }
    });
    lg.putImageData(ut, 0, 0);
  }
  return liten;
}
// ---------- Blinka (TEST, ritat av Claude, inte av ägaren) ----------
// Gäller ägarens stående bild framifrån (16x16), som är likadan för alla tre gubbar:
// ögonen på rad 4–6 i kolumn 3–5 och 10–12, ansiktets hud i (8,5).
// Blinka: ögonens pixlar blir hud och en mörk linje på rad 5. Glasögonen ligger ovanpå.
const ANIM = {
  blink: { var: [2.5, 3.5], tid: 0.15 },               // sekunder mellan blinkningar (minst, extra slump), hur länge
  ogon: [[3, 5], [10, 12]], ogonRader: [4, 6], lockRad: 5, hud: [8, 5], lock: '#000000',
};
function blinkaKropp(kropp, egna) {
  const c = document.createElement('canvas'); c.width = kropp.width; c.height = kropp.height;
  const g = c.getContext('2d', SRGB); g.drawImage(kropp, 0, 0);
  if (egna) { g.fillStyle = egna.farg; egna.punkter.forEach(([px, py]) => g.fillRect(px, py, 1, 1)); return c; }
  const d = g.getImageData(0, 0, c.width, c.height), u = d.data, w = c.width;
  const at = (px, py) => (py * w + px) * 4;
  const hud = u.slice(at(...ANIM.hud), at(...ANIM.hud) + 4);
  const lock = [1, 3, 5].map(j => parseInt(ANIM.lock.slice(j, j + 2), 16));
  ANIM.ogon.forEach(([x0, x1]) => {
    let a = 99, b = -1;                                // ögats bredd: linjen blir lika bred
    for (let py = ANIM.ogonRader[0]; py <= ANIM.ogonRader[1]; py++) for (let px = x0; px <= x1; px++) {
      const i = at(px, py);
      if (u[i] !== hud[0] || u[i + 1] !== hud[1] || u[i + 2] !== hud[2]) { u.set(hud, i); a = Math.min(a, px); b = Math.max(b, px); }
    }
    for (let px = a; px <= b; px++) u.set([...lock, 255], at(px, ANIM.lockRad));
  });
  g.putImageData(d, 0, 0);
  return c;
}
// Vilken bild av stående gubben som visas på figurskärmen just nu
let nastaBlink = 0;
function standBild() {
  const a = figur.stand && figur.stand.anim;
  if (!a || lugnt) return figurBild('stand');
  const nu = performance.now() / 1000;
  if (!nastaBlink) nastaBlink = nu + 1.5;
  if (nu > nastaBlink) {
    if (nu - nastaBlink < ANIM.blink.tid) return a.blink;
    nastaBlink = nu + ANIM.blink.var[0] + Math.random() * ANIM.blink.var[1];
  }
  return figurBild('stand');
}
// Har glasögonen (stående bilden) halvgenomskinligt glas (alfa 16–254)?
function genomskinligt(glas) {
  const b = glas && glas.stand; if (!b) return false;
  if (b.genomskinligt === undefined) { const d = pixlar(b); b.genomskinligt = false; for (let i = 3; i < d.length; i += 4) if (d[i] >= 16 && d[i] < 255) { b.genomskinligt = true; break; } }
  return b.genomskinligt;
}
// Kroppen med valda färger på tröja, byxor och vantar. Bara pixlar i gubbens egna klädfärger
// från halsen och ner (rad 9) byts, så hår, ansikte, stavar och skidor rörs inte. Den mörka
// färgen är ärmar till och med rad 12 och byxor från rad 13, i alla poser.
const KLADRADER = { fran: 9, byxor: 13, byxorDuck: 12 };   // duckande är kroppen en rad kortare
const byxRad = p => p === 'duck' ? KLADRADER.byxorDuck : KLADRADER.byxor;
function fargaKropp(f, kropp, p) {
  const byten = ['troja', 'byxor', 'vantar'].filter(pid => f.plagg[pid] && val[pid] && val[pid] !== f.plagg[pid].egen);
  if (!byten.length) return kropp;
  const egen = pid => TYGER[pid][f.plagg[pid].egen], nytt = pid => byten.includes(pid) ? TYGER[pid][val[pid]] : null;
  const mork = t => (p === 'stand' && t.morkStand) || t.mork;
  // #00322d är en ensam mörk pixel på M:s byxor i stand
  const morka = [egen('byxor').mork, egen('byxor').morkStand, egen('byxor').morkStand && '#00322d'];
  const c = document.createElement('canvas'); c.width = kropp.width; c.height = kropp.height;
  const g = c.getContext('2d', SRGB); g.drawImage(kropp, 0, 0);
  const bild = g.getImageData(0, 0, c.width, c.height), u = bild.data;
  const disco = nytt('byxor') && nytt('byxor').glitter ? g.createImageData(c.width, c.height) : null;
  for (let i = KLADRADER.fran * c.width * 4; i < u.length; i += 4) {
    if (u[i + 3] !== 255) continue;
    const k = hex(u, i), rad = Math.floor((i >> 2) / c.width);
    let ny = null;
    if (k === egen('vantar').farg) ny = nytt('vantar') && nytt('vantar').farg;
    else if (k === egen('troja').farg) ny = nytt('troja') && nytt('troja').farg;
    else if (morka.includes(k)) {
      const t = nytt(rad < byxRad(p) ? 'troja' : 'byxor');
      ny = t && (t.monster ? monsterFarg(t, p, (i >> 2) % c.width, rad) : mork(t));
    }
    if (ny) for (let j = 0; j < 3; j++) u[i + j] = parseInt(ny.slice(1 + 2 * j, 3 + 2 * j), 16);
    if (ny && disco && morka.includes(k) && rad >= byxRad(p)) disco.data.set(u.subarray(i, i + 4), i);
  }
  g.putImageData(bild, 0, 0);
  if (disco) {                                       // bara byxornas pixlar, till byggGlitter
    const d = document.createElement('canvas'); d.width = c.width; d.height = c.height;
    d.getContext('2d', SRGB).putImageData(disco, 0, 0);
    c.glitter = { bild: d, andel: nytt('byxor').glitter };
  }
  return c;
}
// Dräkter och prinsesskrona (ägarens skiss 2026-12-26). Fracken är ritad framifrån och från sidan och
// klänningen framifrån: de bilderna används pixel för pixel. Övriga poser görs av Claude genom att
// gubbens egna klädpixlar får dräktens färger, och klänningens kjol fylls igen mellan benen.
const DRAKT = { frack: { stand: 'frack_stand', sida: 'frack_sida' }, klanning: { stand: 'klanning_stand' } };
const draktBild = {};
// [rad, kolumn] för skörtens pixlar i de poser som saknar skiss
const SKORT = {
  sidhopp: [[13, 4], [13, 5], [14, 4]],
  bak: [[13, 5], [13, 6], [13, 7], [13, 8], [13, 9], [13, 10], [13, 11], [13, 12], [14, 6], [14, 7], [14, 10], [14, 11]],
};
const GULD = { farger: ['#ad9f25', '#d7ca55', '#f4eb9d'], andel: 0.7 };   // bältet och kronan glimmar
async function laddaDrakt() {
  await Promise.all(['frack_stand', 'frack_sida', 'klanning_stand', 'krona'].map(async n => { draktBild[n] = await ladda('bilder/drakt/' + n + '.png'); }));
}
function draktKropp(f, kropp, p, id) {
  const w = kropp.width, h = kropp.height, egen = pid => TYGER[pid][f.plagg[pid].egen];
  const morka = [egen('byxor').mork, egen('byxor').morkStand, egen('byxor').morkStand && '#00322d', egen('troja').mork, egen('troja').morkStand];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', SRGB); g.drawImage(kropp, 0, 0);
  const bild = g.getImageData(0, 0, w, h), u = bild.data;
  const skiss = DRAKT[id][p] && draktBild[DRAKT[id][p]];
  // Skisserna framifrån är ritade en bildpixel till vänster om gubbens mitt, så de flyttas en åt
  // höger (ägarens filer är orörda). Hoppet är dessutom stand en pixel åt höger, och bredare.
  let fram = null;
  if (p === 'hopp') { const t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d', SRGB).drawImage(draktBild[DRAKT[id].stand], 2, 0); fram = pixlar(t); }
  const satt = (i, farg) => { [1, 3, 5].forEach((s, j) => { u[i + j] = parseInt(farg.slice(s, s + 2), 16); }); u[i + 3] = 255; };
  const ben = [];                                    // [rad, kolumn] för benens pixlar (till kjolen)
  for (let rad = KLADRADER.fran; rad < h; rad++) for (let px = 0; px < w; px++) {
    const i = (rad * w + px) * 4; if (u[i + 3] !== 255) continue;
    const k = hex(u, i);
    const del = k === egen('vantar').farg ? 'vante' : k === egen('troja').farg ? 'skjorta' : morka.includes(k) ? (rad < byxRad(p) ? 'arm' : 'ben') : null;
    if (!del) continue;
    if (skiss) { u[i + 3] = 0; continue; }          // ägarens bild läggs på nedan
    const somFram = fram && del === 'skjorta' && fram[i + 3] === 255 ? hex(fram, i) : null;
    if (del === 'ben') ben.push([rad, px]);
    if (id === 'frack') satt(i, del === 'vante' ? '#ffffff' : del === 'ben' ? (rad === h - 2 ? '#606060' : '#887b8f') : somFram || '#000000');
    else {
      const balte = del === 'skjorta' && rad === byxRad(p) - 2;
      satt(i, del === 'vante' ? '#ffe8b6' : balte ? ['#ad9f25', '#d7ca55', '#f4eb9d'][px % 3] : somFram || (del === 'arm' ? '#e495df' : '#ffc7fb'));
    }
  }
  if (!skiss && id === 'klanning' && ['sida', 'sidhopp', 'duck'].includes(p)) {
    // I sidoprofil hänger kjolen rakt, som Caesars toga: fyra pixlar bred och sex längst ner.
    const sista = Math.max(...ben.map(b => b[0]));
    for (let rad = byxRad(p); rad <= sista; rad++) {
      const x0 = rad === sista ? 3 : 4, x1 = rad === sista ? 8 : 7;
      ben.forEach(([r, px]) => { if (r === rad && (px < x0 || px > x1)) u[(r * w + px) * 4 + 3] = 0; });
      for (let px = x0; px <= x1; px++) { const i = (rad * w + px) * 4; if (!u[i + 3]) satt(i, '#ffc7fb'); }
    }
  } else if (!skiss && id === 'klanning') {
    const sista = Math.max(...ben.map(b => b[0]));
    for (let rad = byxRad(p); rad <= sista; rad++) {
      const kol = ben.filter(b => b[0] === rad).map(b => b[1]); if (!kol.length) continue;
      const vidd = rad === sista ? 1 : 0;           // kjolen vidgar sig längst ner
      for (let px = Math.max(0, Math.min(...kol) - vidd); px <= Math.min(w - 1, Math.max(...kol) + vidd); px++) {
        const i = (rad * w + px) * 4; if (!u[i + 3]) satt(i, '#ffc7fb');
      }
    }
  }
  // Frackskörten går ner bak, som i ägarens sidovy, även i luften och bakifrån (två skört).
  if (id === 'frack' && SKORT[p]) SKORT[p].forEach(([rad, px]) => satt((rad * w + px) * 4, '#000000'));
  g.putImageData(bild, 0, 0);
  if (skiss) g.drawImage(skiss, p === 'stand' ? 1 : 0, 0);
  // Guldet glimmar: guldpixlarna för sig, till byggGlitter
  // Bara dräktens pixlar: blont hår har samma färg som guldet och ska inte glittra.
  const alla = g.getImageData(0, 0, w, h).data, orig = pixlar(kropp), guld = new ImageData(w, h);
  let finns = false;
  for (let i = 0; i < alla.length; i += 4) if (alla[i + 3] === 255 && GULD.farger.includes(hex(alla, i)) && (orig[i + 3] !== 255 || hex(orig, i) !== hex(alla, i))) { guld.data.set(alla.subarray(i, i + 4), i); finns = true; }
  if (finns) {
    const d = document.createElement('canvas'); d.width = w; d.height = h;
    d.getContext('2d', SRGB).putImageData(guld, 0, 0);
    c.glitter = { bild: d, andel: GULD.andel };
  }
  return c;
}
// Gubben med kronan på: två bildpixlar över huvudet och en rad ner på det. Den sitter lite på sned
// bakåt, som i skissen. Bakifrån spegelvänds den.
const KRONA_PLATS = 2;
function paKrona(bild, kropp, p) {
  const k = draktBild.krona, c = document.createElement('canvas'); c.width = bild.width; c.height = bild.height + KRONA_PLATS;
  const g = c.getContext('2d', { ...SRGB, willReadFrequently: true }); g.drawImage(bild, 0, KRONA_PLATS);
  if (p === null) return c;
  const mitt = huvudMitt(kropp), x0 = p === 'bak' ? mitt : p === 'stand' || p === 'hopp' ? mitt - 5 : mitt - 3;
  if (p === 'bak') { g.translate(x0 + k.width, 0); g.scale(-1, 1); g.drawImage(k, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); }
  else g.drawImage(k, x0, 0);
  return c;
}
function byggFigur() {
  const f = FIGURER[val.figur], fb = figurbilder[val.figur];
  let standKropp = null;
  POSER.forEach(p => {
    const drakt = f.plagg.troja && DRAKT[val.troja] ? val.troja : null;   // hel dräkt ersätter färgvalen
    const lager = [drakt ? draktKropp(f, fb.kropp[p], p, drakt) : fargaKropp(f, fb.kropp[p], p)];
    if (p === 'stand') standKropp = lager[0];
    const glittrar = lager[0].glitter ? [lager[0].glitter] : [];   // discobyxor och glittermössa
    Object.entries(f.plagg).forEach(([pid, plagg]) => {
      const valt = !plagg.farga && val[pid] && fb.plagg[pid][val[pid]];
      if (!valt || valt.hatt || valt.krona) return;
      lager.push(valt[plaggPose(plagg, p)]);
      if (plagg.glitter && plagg.glitter.includes(val[pid])) glittrar.push({ bild: lager[lager.length - 1], andel: GLITTER.andel });
    });
    const medHatt = val.mossa === 'hatt' && !!f.plagg.mossa;
    const hojdKropp = lager[0];
    const medKrona = val.mossa === 'krona' && !!f.plagg.mossa;
    const liten = medHatt ? paHatt(komponera(lager), hojdKropp, hatt.bild, ['sida', 'duck', 'sidhopp'].includes(p)) : medKrona ? paKrona(komponera(lager), hojdKropp, p) : komponera(lager);
    if (medHatt) glittrar.forEach(g => { g.bild = paHatt(g.bild, hojdKropp, null); });
    if (medKrona) {
      glittrar.forEach(g => { g.bild = paKrona(g.bild, hojdKropp, null); });
      const tom = document.createElement('canvas'); tom.width = lager[0].width; tom.height = lager[0].height;
      glittrar.push({ bild: paKrona(tom, hojdKropp, p), andel: GULD.andel });   // bara kronan
    }
    figur[p] = forstora([liten]);
    figur[p].topp = medHatt ? HATT.plats : medKrona ? KRONA_PLATS : 0;   // så många bildpixlar över huvudet
    if (medHatt && p === 'stand') { figur.stand.utanHatt = forstora([paHatt(komponera(lager), hojdKropp, null)]); figur.stand.mitt = huvudMitt(hojdKropp); }
    figur[p].kontur = konturAv(liten);
    figur[p].liten = liten;            // samma bild 1:1, för volten som vrids pixel för pixel
    if (glittrar.length && !lugnt) figur[p].glitter = byggGlitter(liten, glittrar, POSER.indexOf(p) + 1);
    // Figurskärmen: stående gubben blinkar ibland (se ANIM)
    // Med täckande glasögon blinkar gubben inte: ögats svarta överkant ser ut som en del av
    // glasögonen (t.ex. solglasögonen), så det såg ut som att glasögonen blinkade. Bakom
    // genomskinligt glas (t.ex. de tonade) blinkar gubben; bågen ändras inte.
    if (p === 'stand' && (!val.glasogon || genomskinligt(fb.plagg.glasogon[val.glasogon]))) {
      const blink = komponera([blinkaKropp(lager[0], f.blinkOgon), ...lager.slice(1)]);
      figur.stand.anim = { blink: forstora([medHatt ? paHatt(blink, hojdKropp, hatt.bild) : medKrona ? paKrona(blink, hojdKropp, p) : blink]) };
    }
  });
  if (kanStyla()) byggIkoner(f, fb, standKropp); else figur.ikoner = {};
  byggVolt(figur.sidhopp.liten);
  ritaForhand();
}
// Bilderna i STYLA-rutorna: valt plagg (mössa, glasögon) och delar av gubbens kropp,
// alla i stand-bildens rutnät så att de hamnar som i ägarens gif.
// Varje bild får sin ram [x, y, bredd, höjd] i bildpixlar, så att den kan centreras i rutan.
function byggIkoner(f, fb, kropp) {
  const ik = {};
  const kd = pixlar(kropp), w = kropp.width, h = kropp.height;
  const ikon = (ut) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', SRGB), bild = g.createImageData(w, h); bild.data.set(ut); g.putImageData(bild, 0, 0);
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let i = 3; i < ut.length; i += 4) if (ut[i]) { const px = (i >> 2) % w, py = Math.floor((i >> 2) / w); x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
    return Object.assign(forstora([c]), { ram: x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1] });
  };
  const siluett = ut => { const m = [1, 3, 5].map(j => parseInt(FS.mork.slice(j, j + 2), 16)); for (let i = 0; i < ut.length; i += 4) if (ut[i + 3] >= 128) { ut[i] = m[0]; ut[i + 1] = m[1]; ut[i + 2] = m[2]; } };
  ['mossa', 'glasogon'].forEach(pid => {
    const vid = titt[pid] || val[pid], valt = f.plagg[pid] && vid && fb.plagg[pid][vid];
    if (!valt) { ik[pid] = null; return; }
    let bild_;
    if (valt.krona) {                    // kronan mitt i rutan
      const k_ = document.createElement('canvas'); k_.width = w; k_.height = h;
      k_.getContext('2d', SRGB).drawImage(draktBild.krona, 5, 5); bild_ = k_;
    } else if (valt.hatt) {                     // hattens nedre del, så att den får plats i rutan med luft runt
      const h_ = document.createElement('canvas'); h_.width = w; h_.height = h;
      h_.getContext('2d', SRGB).drawImage(hatt.bild, 0, 2, 14, 5, 1, 1, 14, 5); bild_ = h_;
    } else bild_ = valt[plaggPose(f.plagg[pid], 'stand')];
    const ut = new Uint8ClampedArray(pixlar(bild_));
    if (pid === 'glasogon') {
      // Vissa glasögon (t.ex. solglasögonen) har hål där ögats svarta överkant syns och
      // blir en del av bågen på gubben. Fyll hålen med kroppens svarta pixlar.
      for (let py = 0; py < h; py++) {
        const rad = []; for (let px = 0; px < w; px++) if (ut[(py * w + px) * 4 + 3]) rad.push(px);
        if (rad.length < 2) continue;
        for (let px = rad[0] + 1; px < rad[rad.length - 1]; px++) {
          const i = (py * w + px) * 4;
          if (!ut[i + 3] && kd[i + 3] === 255 && kd[i] + kd[i + 1] + kd[i + 2] === 0) { ut[i] = ut[i + 1] = ut[i + 2] = 0; ut[i + 3] = 255; }
        }
      }
    }
    if (titt[pid]) siluett(ut);
    ik[pid] = ikon(ut);
  });
  Object.entries(KROPPSDEL).forEach(([id, med]) => {
    const ut = new Uint8ClampedArray(kd.length);
    for (let i = 0; i < kd.length; i += 4) if (med((i >> 2) % w, Math.floor((i >> 2) / w))) for (let k = 0; k < 4; k++) ut[i + k] = kd[i + k];
    if (titt[id]) siluett(ut);
    ik[id] = ikon(ut);
  });
  figur.ikoner = ik;
}
// Glitterlägen för en pose (se GLITTER). Mössans färger sorteras efter hur många pixlar
// de har: grundfärgen är vanligast, den ljusa näst vanligast; vitt är prickarna.
// Slumpen har ett fast frö, så att glittret ser likadant ut efter en ny storlek.
function byggGlitter(liten, glittrar, fro) {
  const w = liten.width, h = liten.height;
  const bas = liten.getContext('2d', SRGB).getImageData(0, 0, w, h).data;
  let s = fro * 9973;
  const slump = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const rgb = k => [1, 3, 5].map(j => parseInt(k.slice(j, j + 2), 16));
  const N = GLITTER.bilder;
  // varje plagg har sina egna färger och sin egen andel
  const plan = glittrar.flatMap(({ bild, andel }) => {
    const m = pixlar(bild), pos = [], antal = {};
    for (let i = 0; i < m.length; i += 4) {
      if (m[i + 3] < 128) continue;
      if (bas[i] !== m[i] || bas[i + 1] !== m[i + 1] || bas[i + 2] !== m[i + 2]) continue;   // täcks av glasögonen
      const k = hex(m, i); antal[k] = (antal[k] || 0) + 1; pos.push([i, k]);
    }
    const farger = Object.keys(antal).filter(k => k !== '#ffffff').sort((a, b) => antal[b] - antal[a]);
    const ljus = farger[1] || '#ffffff';
    // varje pixel som är med får ett eget läge då den blixtrar (vit) eller slocknar (ljus)
    return pos.map(([i, k]) => ({ i, k, ljus, nar: Math.floor(slump() * N), med: slump() < andel }));
  });
  const bilder = [];
  for (let b = 0; b < N; b++) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', SRGB), ut = g.createImageData(w, h); ut.data.set(bas);
    plan.forEach(({ i, k, ljus, nar, med }) => {
      let ny = null;
      if (k === '#ffffff') { if (b === nar) ny = ljus; }                 // ägarens prick slocknar kort
      else if (med && b === nar) ny = '#ffffff';                          // blixt
      else if (med && b === (nar + 1) % N && k !== ljus) ny = ljus;       // och bleknar
      if (ny) { const [r, gg, bb] = rgb(ny); ut.data[i] = r; ut.data[i + 1] = gg; ut.data[i + 2] = bb; }
    });
    g.putImageData(ut, 0, 0);
    bilder.push(forstora([c]));
  }
  bilder[0] = null;                    // läge 0 = ägarens bild, som redan finns
  return bilder;
}
const glitterLage = () => Math.floor(performance.now() / 1000 * GLITTER.fps) % GLITTER.bilder;
// Figurens bild för en pose, med glittret i rätt läge
function figurBild(p) {
  const f = figur[p], gl = f.glitter && f.glitter[glitterLage()];
  return gl || f;
}
// Läs pixlarna i en bild (bilderna kommer från samma webbplats, så det är tillåtet)
function pixlar(bild) {
  const c = document.createElement('canvas'); c.width = bild.width; c.height = bild.height;
  const g = c.getContext('2d', SRGB); g.drawImage(bild, 0, 0);
  return g.getImageData(0, 0, c.width, c.height).data;
}
const hex = (d, i) => '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('');
// Bergen upprepas med varannan kopia spegelvänd: då möts kanterna alltid utan skarv.
function spegelrad(bild) {
  const c = document.createElement('canvas'); c.width = bild.width * 2; c.height = bild.height;
  const g = c.getContext('2d', SRGB); g.drawImage(bild, 0, 0);
  g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(bild, 0, 0);
  return c;
}
// Blanda två färger '#rrggbb' (andel 0–1 av den andra)
function blanda(a, b, andel) {
  const v = (f, i) => parseInt(f.substr(i, 2), 16);
  return '#' + [1, 3, 5].map(i => Math.round(v(a, i) + (v(b, i) - v(a, i)) * andel).toString(16).padStart(2, '0')).join('');
}
// Dela upp en av ägarens platta bakgrunder (128x60) i himmel, himlaljus, berg och mark
function lasEnBakgrund(bild) {
  const w = bild.width, h = bild.height, d = pixlar(bild);
  const f = (px, py) => hex(d, (py * w + px) * 4);
  const sc = {};
  // Marken: längst ner till vänster är snö; uppåt därifrån kommer kanten och sedan det främre berget
  let y = h - 1; sc.sno = f(0, y);
  while (y > 0 && f(0, y) === sc.sno) y--;
  sc.kant = f(0, y);
  sc.spar = blanda(sc.sno, sc.kant, 0.5);          // skidspåren i snön
  const vanligast = r => Object.keys(r).sort((a, b) => r[b] - r[a])[0];
  const lagg = (r, c) => { r[c] = (r[c] || 0) + 1; };
  // Det främre berget: vanligaste färgen precis ovanför markens kant
  const ovanMark = {};
  for (let px = 0; px < w; px++) {
    let py = h - 1; while (py > 0 && f(px, py) === sc.sno) py--;
    while (py > 0 && f(px, py) === sc.kant) py--;
    lagg(ovanMark, f(px, py));
  }
  const fram = vanligast(ovanMark);
  const forsta = (px, ok) => { let py = 0; while (py < h && !ok(f(px, py))) py++; return py; };
  const framTopp = []; for (let px = 0; px < w; px++) framTopp.push(forsta(px, c => c === fram));
  // Det bakre berget: vanligaste färgen precis ovanför det främre
  const ovanFram = {};
  framTopp.forEach((py, px) => { if (py > 0 && py < h) lagg(ovanFram, f(px, py - 1)); });
  const bak = vanligast(ovanFram);
  const bakTopp = []; for (let px = 0; px < w; px++) bakTopp.push(forsta(px, c => c === bak || c === fram));
  // Bergslagren: varje berg fylls ända ner, så att marken kan ritas ovanpå med kod
  const lager = (farg, topp) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', SRGB); g.fillStyle = farg;
    topp.forEach((ty, px) => g.fillRect(px, ty, 1, h - ty));
    return c;
  };
  sc.bakFarg = bak; sc.framFarg = fram; sc.bakMin = Math.min(...bakTopp); sc.framMin = Math.min(...framTopp);
  sc.bakRad = spegelrad(lager(bak, bakTopp)); sc.framRad = spegelrad(lager(fram, framTopp));
  // Himlen: vanligaste färgen på varje rad (bara ovanför bergen)
  sc.rader = [];
  for (let py = 0; py < h; py++) {
    const r = {};
    for (let px = 0; px < w; px++) if (py < bakTopp[px]) { const c = f(px, py); r[c] = (r[c] || 0) + 1; }
    const radFarg = vanligast(r);
    sc.rader.push(radFarg || sc.rader[py - 1]);
  }
  // Himlaljus: allt på himlen som inte är radens färg (sol med sken, måne, stjärnor).
  // Pixlar med en granne lyser stadigt, ensamma pixlar gnistrar.
  const ljus = (px, py) => px >= 0 && py >= 0 && px < w && py < bakTopp[px] && f(px, py) !== sc.rader[py];
  sc.stjarnor = [];
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    if (!ljus(px, py)) continue;
    const venus = ljus(px - 1, py) || ljus(px + 1, py) || ljus(px, py - 1) || ljus(px, py + 1);
    const n = sc.stjarnor.length;
    // fast "slump" per stjärna, så att de gnistrar i otakt men likadant varje gång
    sc.stjarnor.push({ x: px, y: py, farg: f(px, py), venus, fas: (n * 2.399) % (Math.PI * 2), takt: 1.6 + (n * 0.737) % 2.2 });
  }
  // Sol eller måne: den största sammanhängande klumpen på himlen. Den plockas bort
  // ur bilden (radens himmelsfärg syns där i stället) och ritas i stället i sin båge
  // efter klockan. Venus och andra små klumpar står kvar.
  const plats = new Map(sc.stjarnor.filter(s => s.venus).map(s => [s.x + ',' + s.y, s]));
  const sett = new Set(); let storst = [];
  for (const s of plats.values()) {
    if (sett.has(s.x + ',' + s.y)) continue;
    const klump = [], ko = [s]; sett.add(s.x + ',' + s.y);
    while (ko.length) {
      const p = ko.pop(); klump.push(p);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const k = (p.x + dx) + ',' + (p.y + dy), n = plats.get(k);
        if (n && !sett.has(k)) { sett.add(k); ko.push(n); }
      });
    }
    if (klump.length > storst.length) storst = klump;
  }
  if (storst.length > 20) {
    const bort = new Set(storst);
    sc.stjarnor = sc.stjarnor.filter(s => !bort.has(s));
    const r = {}; storst.forEach(p => lagg(r, p.farg));
    sc.kropp = { punkter: storst.map(p => ({ x: p.x, y: p.y, farg: p.farg, himmel: sc.rader[p.y] })), karna: vanligast(r) };
  }
  return sc;
}
// Solens form tas från dagbilden och månens från nattbilden. Solens sken sparas som
// genomskinlighet, så att det passar mot alla himlar. Solens färg tas från den bild
// som visas (orange i gryningen och solnedgången, gul på eftermiddagen).
let solForm = [], maneForm = [];
function form(kropp, sken) {
  const xs = kropp.punkter.map(p => p.x), ys = kropp.punkter.map(p => p.y);
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
  const v = (f, i) => parseInt(f.substr(i, 2), 16);
  const punkter = kropp.punkter.map(p => {
    let alfa = 1;
    if (sken && p.farg !== kropp.karna) {
      // hur långt pixeln ligger från himlen mot solens färg (0–1)
      let upp = 0, ner = 0;
      [1, 3, 5].forEach(i => { const d = v(kropp.karna, i) - v(p.himmel, i); upp += (v(p.farg, i) - v(p.himmel, i)) * d; ner += d * d; });
      alfa = Math.max(0.1, Math.min(1, ner ? upp / ner : 1));
    }
    return { dx: Math.round(p.x - mx), dy: Math.round(p.y - my), farg: p.farg, alfa };
  });
  if (!sken) return punkter;
  // Solen görs lika på båda sidor: i ägarens dagbild stack en liten pixel ut till vänster.
  // Varje pixel får högst den styrka som pixeln mitt emot har, och saknas den ritas ingen.
  return punkter.map(p => {
    const m = punkter.find(q => q.dx === -p.dx && q.dy === p.dy);
    return { ...p, alfa: m ? Math.min(p.alfa, m.alfa) : 0 };
  }).filter(p => p.alfa > 0);
}
function lasBakgrund() {
  Object.keys(BAKGRUNDER).forEach(bid => { scener[bid] = lasEnBakgrund(kallbilder['bg/' + bid]); });
  if (scener[HIMLAKROPPAR.solBild].kropp) solForm = form(scener[HIMLAKROPPAR.solBild].kropp, true);
  if (scener[HIMLAKROPPAR.maneBild].kropp) maneForm = form(scener[HIMLAKROPPAR.maneBild].kropp, false);
}
// Görs om varje gång skärmstorleken ändras, så att pixlarna alltid är hela skärmpixlar
function forstoraAlla() {
  const b = kallbilder;
  byggFigur();
  Object.values(TYPER).forEach(t => { hinderBild[t.bild] = forstora([b[t.bild]]); if (t.propeller) hinderBild[t.bild].lagen = dronarLagen(b[t.bild], t); });
  Object.values(scener).forEach(sc => { sc.bergBak = forstora([sc.bakRad]); sc.bergFram = forstora([sc.framRad]); });
  // hinderobjekt som redan finns pekar på de gamla bilderna
  hinder.forEach(o => { o.bild = hinderBild[o.typ.bild]; });
  starttext = forstora([byggLogga(b.starttext)]);
}

// ---------- Spelets tillstånd ----------
let tillstand = 'meny';               // meny | spel | slut
let vill = false;                     // spelaren har tryckt start men telefonen ligger stående
const ligger = () => window.innerWidth > window.innerHeight;
let t = 0, avstand = 0, stracka = 0, poang = 0, rekord = 0, jt = -1, last = 0, slutTid = 0, nastaAvstand = 0;
let snurr = -1;                       // tid i hoppet när 360 började, -1 = inget varv
let volt = -1;                        // tid i hoppet när volten började, -1 = ingen volt
let voltRiktning = 1;                 // 1 = framåt (medurs), -1 = bakåt
let voltBilder = { 1: [], '-1': [], info: null };  // färdiga voltbilder, se byggVolt
const hinder = [];
// Snöflingor (se FLINGA). flingor_denna_tur nollställs vid varje åk, spar.flingor_totalt aldrig.
const fangflingor = [];                   // { x, hojd, fas }: mitten i logiska pixlar, höjd över backen
const gnistor = [];                   // { x, y, tid, farger }: ringar av gnistor, mitten i logiska pixlar
let flingor_denna_tur = 0, nastaFlinga = 0;   // nastaFlinga: poängen då nästa flinga får dyka upp
let konturTid = 0;                    // sekunder kvar av den vita konturens blinkande
const konturLangd = ggr => ggr * (FLINGA.kontur.pa + FLINGA.kontur.av) - FLINGA.kontur.av;
// tänd just nu? Börjar och slutar tänd. Vid minska rörelse lyser den stadigt i stället
const konturSyns = () => konturTid > 0 && (lugnt || konturTid % (FLINGA.kontur.pa + FLINGA.kontur.av) <= FLINGA.kontur.pa);
const FLINGMONSTER = [                // B = armar, L = grenar (ägarens ritning, 9x9)
  '....B....', '...LBL...', '....B....', '.L.LBL.L.', 'BBBBLBBBB', '.L.LBL.L.', '....B....', '...LBL...', '....B....'];
const FLINGFARGER = { natt: { B: '#bfc5ff', L: '#d7dbff' }, dag: { B: '#6e8cff', L: '#aabeff' } };
const flingfarger = () => FLINGFARGER[arMorkt() ? 'natt' : 'dag'];
// Mätaren (se MATARE): antal 0–10, blink = sekunder sedan senaste fångsten, toms = sekunder
// kvar tills en full mätare töms
const MATMONSTER = ['..B..', '.BLB.', 'BLLLB', '.BLB.', '..B..'];
// Andra varvet (fångst 6–10): djup babyblå åt lila, som himlen och bergen (ägaren 2026-12-22)
const INTENSIVA = { natt: { B: '#6474f0', L: '#98a8ff' }, dag: { B: '#4c4ed0', L: '#7f8cf4' } };
const matare = { antal: 0, blink: 99, toms: 0 };
function nollaMatare() { matare.antal = 0; matare.blink = 99; matare.toms = 0; }
// Spåret glider bakåt från skidorna. vag: hur långt det har glidit sedan åkets start (bildpixlar),
// sist är samma tal i hela pixlar. Det följer med upp i hoppen: hojd minns hur högt skidorna var.
const skidspar = { typ: SKIDGLITTER, kvar: 0, fran: 0, till: -1, vag: 0, sist: 0, lossnat: 0, hojd: [] };
function nollaSkidspar() { Object.assign(skidspar, { kvar: 0, fran: 0, till: -1, vag: 0, sist: 0, lossnat: 0, hojd: [] }); }
function uppdateraSkidspar(dt, jy) {
  const s = skidspar;
  s.vag += farten() * dt / LCELL * s.typ.fart;
  const nu = Math.floor(s.vag);
  const slut = nu - (s.kvar > 0 && s.typ.start || 0);     // hit har spåret lossnat
  for (let i = s.lossnat + 1; i <= slut; i++) s.hojd[(i + 640) % 64] = Math.round(jy / LCELL);
  s.lossnat = Math.max(s.lossnat, slut);
  s.sist = nu;
  if (s.kvar > 0) { s.kvar -= dt; s.till = s.lossnat; }
}
function tandSkidspar(typ) {
  const s = skidspar, nu = s.sist - (typ.start || 0);
  if (s.kvar <= 0 || s.typ !== typ) { s.fran = nu; s.lossnat = nu - 1; }
  s.typ = typ;          // redan tänt: fortsätt bara längre
  s.kvar = SPAR_EFTER.tid; s.till = nu;
}
function ritaSkidspar(kamX) {
  const s = skidspar, M = s.typ.monster, B = M[0].length;
  const bak = Math.round((XC - 39 - kamX) / LCELL);     // skidornas bakände (39: se NY_MITT.sida)
  const langst = Math.min(63, bak + KANT.v);            // ända ut till skärmens kant (hojd minns 64)
  if (tillstand !== 'spel' || s.till < s.sist - langst) return;
  const F = s.typ === SKIDFLAMMA ? SKIDFLAMMA : null;
  if (F && (lugnt || s.kvar <= 0)) return;
  const nu = performance.now() / 1000, langd = F && F.langd * Math.min(1, s.kvar / F.slut);
  for (let d = 1; d <= langst; d++) {
    const plats = s.sist - d;
    if (plats < s.fran || plats > s.till) continue;
    const kol = ((plats - s.fran) % B + B) % B, px = bak - d;
    const svalt = F ? (d - F.start) / langd : 0;           // 0 = nyss lossnat, 1 = slocknat
    if (svalt >= 1) continue;
    const bas = Math.round((markY(px * LCELL) + 3) / LCELL) - 1 - (s.hojd[(plats + 640) % 64] || 0);
    M.forEach((rad, ry) => {
      let f = rad[kol];
      if (f === '.') return;
      if (F) {
        f = svalt < 0.35 ? 'G' : 'O';
        x.globalAlpha = Math.min(1, 1.6 * (1 - svalt));
      } else if (!lugnt) {
        const g = s.typ.glim[(Math.floor(nu / SPAR_EFTER.takt) + kol * 5 + ry * 3) % s.typ.glim.length];
        if (g === '.') return;
        if (g) f = typeof g === 'string' ? g : g[f];
      }
      fyll(px, bas + s.typ.under - (M.length - 1 - ry), 1, 1, s.typ.farger[f]);
    });
  }
  x.globalAlpha = 1;
}
// Flamman ritas i samma läge som figuren (lutad i backen, roterad i volten) och sitter fast i
// skidornas bakände: första kolumnen i figurens nedersta rad
const flamBilder = {};
const flammaPa = () => tillstand === 'spel' && skidspar.typ === SKIDFLAMMA && skidspar.kvar > 0;
function skidslut(b) {
  const w = b.width, d = pixlar(b), i = (b.height - 1) * w;
  for (let k = 0; k < w; k++) if (d[(i + k) * 4 + 3] >= 128) return k;
  return 0;
}
function ritaFlamma(pose, px, botten) {
  const f = figur[pose], F = SKIDFLAMMA;
  if (f.skidslut === undefined) f.skidslut = skidslut(f.liten);
  const n = lugnt ? 0 : Math.floor(performance.now() / 1000 / F.takt) % F.lagen.length, M = F.lagen[n];
  const id = n + '/' + cellDev;
  if (!flamBilder[id]) {
    const c = document.createElement('canvas'); c.width = M[0].length; c.height = M.length;
    const g = c.getContext('2d', SRGB);
    M.forEach((rad, ry) => [...rad].forEach((t, k) => {
      if (F.farger[t] && (lugnt || k >= F.kropp)) { g.fillStyle = F.farger[t]; g.fillRect(k, ry, 1, 1); }
    }));
    flamBilder[id] = forstora([c]);
  }
  const b = flamBilder[id];
  x.drawImage(b.c, px + (f.skidslut - M[0].length) * LCELL, botten - (F.mitt + 1) * LCELL, b.w, b.h);
}
function fyllMatare() {
  if (matare.antal >= 2 * MATARE.antal) nollaMatare();        // fångst medan den fulla visas: börja om direkt
  matare.antal++; matare.blink = 0;
  if (matare.antal === 2 * MATARE.antal) matare.toms = MATARE.toms;
}
function ritaMatare() {
  const vanlig = flingfarger(), intensiv = INTENSIVA[arMorkt() ? 'natt' : 'dag'], n = MATARE.antal;
  const senast = (matare.antal - 1) % n;
  const vit = matare.antal > 0 && matare.blink < MATARE.blink.tid && (lugnt || Math.floor(matare.blink / MATARE.blink.takt) % 2 === 0);
  for (let i = 0; i < n; i++) {
    const fylld = i < matare.antal, f = i < matare.antal - n ? intensiv : vanlig;
    x.globalAlpha = fylld ? 1 : MATARE.tom;
    MATMONSTER.forEach((rad, ry) => {
      for (let rx = 0; rx < 5; rx++) {
        if (rad[rx] === '.') continue;
        x.fillStyle = vit && i === senast ? '#ffffff' : fylld ? f[rad[rx]] : f.B;
        x.fillRect((MATARE.x + i * MATARE.steg + rx) * LCELL, (MATARE.y + ry) * LCELL, LCELL, LCELL);
      }
    });
  }
  x.globalAlpha = 1;
}
// Extra liv (katten): slumpen avgör vid starten av varje åk om det finns. Då blinkar figuren vid
// första kraschen i tid sekunder, kan inte krascha under tiden, och texten visas i snön.
const KRASCHBLINK = { tid: 1.2, takt: 0.1, text: 'ETT LIV KVAR', textTid: 2 };
let extraKvar = 0, kraschBlink = 0;    // krascher kvar att klara, sekunder kvar av blinkningen
let nyttRekord = false;               // senaste åket slog rekordet: konfetti och ett rekordcitat
const konfetti = [];                  // { x, y, vx, vy, fas, varv, farg } i bildpixlar
rekord = spar.rekord;

function visaPoang() { elPoang.textContent = tillstand === 'meny' ? '' : 'Poäng ' + poang + ' · Rekord ' + rekord + ' · Flingor ' + flingor_denna_tur; }
function nyttSpel() {
  stoppaMelodi(); slutaMjukt(); infart = W + 40 + KANT.h * LCELL;
  hinder.length = 0; fangflingor.length = 0; gnistor.length = 0; flingor_denna_tur = 0; konturTid = 0; nollaMatare(); nollaSkidspar(); nollaSkog(); extraKvar = Math.random() < (FIGURER[val.figur].extraLivChans || 0) ? 1 : 0; kraschBlink = 0; nastaFlinga = flingLucka(); planS = [[-99, -99]]; nastaTyp = null; Object.assign(foljd, { ducka: false, antal: 0, par: false }); avstand = 0; stracka = 0; poang = 0; jt = -1; snurr = -1; volt = -1; t = 0; replikTid = -99; lottaReplik(); duckKvar = 0; duckHall = null; fall.kvar = 0; hoppaSen = false; nastaAvstand = farten() * 1.5;   // första hindret efter ca 1,5 s
  tillstand = 'spel'; elInfo.textContent = ''; visaPoang();
  nyttRekord = false; konfetti.length = 0;
  if (upplast.length && upplast[0].liv) upplast.shift();   // hör till förra åket
  // en menyknapp som har fokus skulle annars ta emot mellanslaget som hopp
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  valjMusik();
}
let citat = '';                       // det som gubben säger efter den senaste kraschen
function valjCitat() {
  const sort = nyttRekord ? 'rekord' : 'krasch', egna = CITAT.egna[val.figur];
  citat = egna ? egna[sort] : slumpaText(CITAT[sort], citat);
}
const farSaga = c => !(c.inte || []).includes(val.figur) && (!c.bara || c.bara.includes(val.figur));
// En slumpad text som den valda figuren får säga, aldrig samma som förra
// (om det finns någon annan: katten har bara en)
function slumpaText(lista, forra) {
  const alla = lista.filter(c => c.text !== forra && farSaga(c));
  return alla.length ? alla[Math.floor(Math.random() * alla.length)].text : forra;
}
let replik = '', replikTid = -99;     // hoppets replik och när i åket (t) den ropades
let akReplik = '', senasteAkReplik = '', replikLangd = 0;   // åkets lottade replik, den förra, hur länge den som visas syns
function lottaReplik() {
  akReplik = HOPPREPLIK.egna[val.figur] ? HOPPREPLIK.egna[val.figur] : Math.random() < HOPPREPLIK.ibland ? slumpaText(HOPPREPLIK.repliker.filter(r => !r.flera), senasteAkReplik) : '';
}
function startReplik() {
  if (!akReplik || t < HOPPREPLIK.nar) return;
  replik = senasteAkReplik = akReplik; akReplik = ''; replikTid = t; replikLangd = Math.max(HOPPREPLIK.startTid, replik.length * HOPPREPLIK.perTecken);   // långa hinner läsas
}
function kanskeReplik() {
  if (HOPPREPLIK.egna[val.figur] || t - replikTid < HOPPREPLIK.vila || Math.random() >= HOPPREPLIK.chans) return;
  const wihoo = HOPPREPLIK.repliker.filter(r => r.flera && farSaga(r));
  if (wihoo.length) { replik = slumpaText(wihoo, ''); replikTid = t; replikLangd = HOPPREPLIK.tid; }
}
// Var solen eller månen står just nu (bildpixlar), eller null. Sätts när himlen ritas.
let himmelRuta = null;
// Repliken står centrerad högt upp i bilden (ägaren). Den får aldrig hamna på solen eller månen,
// och inte på gubbens huvud: är mitten upptagen tas den lediga plats som ligger närmast.
// w, h: textens storlek i bildpixlar. Ger null om den inte ryms någonstans.
const REPLIKPLATS = { y: DATOR ? 22 : 12, over: 3 };   // over: plats för prickar och cirkumflex ovanför bokstäverna
// På telefonen delas långa repliker på två rader, så lika breda som möjligt: då ryms de i mitten
// även när solen eller månen står där
const REPLIKRAD = 9;                   // radavstånd i textens egna pixlar
function replikRader(s) {
  if (textBredd(s) < (DATOR ? 150 : 50)) return [s];
  const ord = s.split(' '), delat = ord.slice(1).map((_, i) => [ord.slice(0, i + 1).join(' '), ord.slice(i + 1).join(' ')]);
  const bredast = r => Math.max(...r.map(textBredd));
  return delat.sort((a, b) => bredast(a) - bredast(b))[0] || [s];
}
function replikLage(w, h, iHopp) {
  const k = himmelRuta, { y, over } = REPLIKPLATS, mark = Math.round(markY(XC) / LCELL);
  const lagst = Math.round(markY(W / 2) / LCELL) - 5 - h;               // en bit ovanför snön i mitten
  const fri = (ax, ay) => (!k || ax + w < k.x0 || ax > k.x1 || ay + h < k.y0 - 0.9 || ay - over > k.y1)   // minst en bildpixels luft
    && (ax >= (iHopp ? 48 : 47) || (!iHopp && ay + h < mark - 18));                    // gubben: hela vägen upp när den hoppar
  const mitt = (BRED - w) / 2;
  let bast = null, minst = Infinity;
  for (let ay = y; ay <= lagst; ay++) for (let dx = 0; dx <= mitt - 2; dx++) for (const ax of [mitt + dx, mitt - dx]) {
    const langt = 2 * dx + (ay - y);   // hellre lite längre ner än åt sidan
    if (langt < minst && fri(ax, ay)) { minst = langt; bast = [ax, ay]; }
  }
  return bast;
}
// Platsen räknas ut en gång per replik, så att texten står still medan den syns
let replikPlats = { nyckel: '' };
function ritaReplik(sc) {
  if (tillstand !== 'spel' || t - replikTid > replikLangd) return;
  const s = replik.toUpperCase(), nyckel = s + replikTid + '/' + cellDev;
  if (replikPlats.nyckel !== nyckel) {
    let prick = Math.max(1, Math.round(cellDev * HOPPREPLIK.storlek)), lage = null;
    const rader = replikRader(s), bredd = Math.max(...rader.map(textBredd)), hojd = 5 + REPLIKRAD * (rader.length - 1);
    for (; !(lage = replikLage(bredd * prick / cellDev, hojd * prick / cellDev, jt >= 0)) && prick > 1; prick--);
    replikPlats = { nyckel, prick, lage, rader, bredd, hojd };
  }
  const { lage, prick, rader, bredd, hojd } = replikPlats;
  if (!lage) return;
  const farg = rubrikFarg(sc, Math.floor(lage[1]) - 2, Math.ceil(lage[1] + hojd * prick / cellDev));
  rader.forEach((rad, i) => skrivLiten(rad, lage[0] + (bredd - textBredd(rad)) / 2 * prick / cellDev, lage[1] + i * REPLIKRAD * prick / cellDev, farg, prick));
}
function slut() {
  vill = false; duckKvar = 0; duckHall = null;
  tillstand = 'slut'; slutTid = performance.now();
  if (poang > rekord && !FART_TEST) {
    rekord = poang;
    nyttRekord = true; startaKonfetti();
    spar.rekord = rekord; spara();
  }
  spelaKrasch(nyttRekord);
  valjCitat();
  visaPoang();
  elInfo.textContent = 'Krasch! ' + citat + ' Du fick ' + poang + ' poäng. Tryck ' + (PIXELKNAPPAR || MENYKNAPP ? 'i bilden ' : '') + 'för att åka igen.';
}
// ---------- Ducka ----------
// Telefon: svep nedåt, håll kvar fingret för att ducka längre. Dator: pil ner.
// Telefonens tryck väntar ett ögonblick (VANTA), så att ett svep nedåt duckar utan att hoppa först.
// Kommer svepet senare än så avbryts hoppet och figuren är snabbt nere igen. Högre upp i luften störtar figuren ner och duckar direkt.
let duckKvar = 0;                      // sekunder kvar att ducka
let duckHall = null;                   // det som håller kvar: fingrets id eller 'tangent'
const fall = { kvar: 0, hojd: 0, tid: 1 };
let hoppaSen = false;                  // tryckt strax före landningen, se FORTRYCK
const duckar = () => jt < 0 && (duckKvar > 0 || duckHall !== null);
function ducka(vem) {
  if (tillstand !== 'spel' || !ligger()) return;
  duckHall = vem;
  if (jt >= 0) {
    fall.hojd = hoppHojd(); fall.kvar = fall.tid = Math.max(0.05, DUCK.fall * Math.sqrt(fall.hojd / HOPPHOJD));
    jt = -1; snurr = -1; volt = -1;
  }
  hoppaSen = false; duckKvar = DUCK.tid;
  angraHoppljud(); spelaEffekt('duck');
}
function slappDuck(vem) { if (duckHall === vem) duckHall = null; }
function uppdateraDuck(dt) {
  fall.kvar = Math.max(0, fall.kvar - dt);
  if (fall.kvar <= 0) duckKvar = Math.max(0, duckKvar - dt);            // räknas från när den är nere
  const fart = farten(), nara = o => { const mitt = (o.x + o.bild.w / 2 - XC) / fart, halv = (o.typ.traffB + FIGUR_TRAFFB) / 2 / fart; return o.typ.ducka && mitt + halv > 0 && mitt - halv < DUCK.vantar; };
  if (jt < 0 && duckKvar > 0 && hinder.some(nara)) duckKvar = Math.max(duckKvar, 0.05);
}
function hoppa() { jt = 0; hoppSkala = hoppSkalan(); duckKvar = 0; duckHall = null; fall.kvar = 0; hoppaSen = false; snurr = -1; volt = -1; spelaEffekt('hopp'); kanskeReplik(); }
function tryck() {
  if (!laddat || (!DATOR && !ligger())) return;   // stående telefon: bara Rotera telefonen
  if (tillstand === 'spel') {
    if (!ligger()) return;
    if (jt < 0) hoppa();                                                   // första trycket: hoppa
    else if (jt >= TID_HOPP - FORTRYCK / hoppSkala) hoppaSen = true;                   // strax före landning: hoppa igen direkt
    else if (snurr < 0 && volt < 0 && jt <= SISTA_SNURR) { snurr = jt; spelaEffekt('hopp'); }   // andra tryck i luften: 360, med hoppljudet en gång till (ägaren)
    return;
  }
  if (tillstand === 'figur') { if (pratar()) tystna(); return; }   // figurskärmen stängs med KLAR
  // I menyn startar bara SHRED-knappen banan (ägarens önskan)
  if (tillstand === 'meny' && PIXELKNAPPAR) return;
  if (tillstand === 'slut' && performance.now() - slutTid <= 500) return;
  startaBanan();                                   // efter krasch: tryck i bilden = åk igen
}
// Volt i luften: riktning 1 = framåt (höger), -1 = bakåt (vänster).
// Ett 360 som just började (trycket i ett svep) byts mot volten.
function startaVolt(riktning) {
  if (tillstand !== 'spel' || jt < 0 || volt >= 0) return;
  if (snurr >= 0 && jt - snurr < 0.4) { volt = snurr; snurr = -1; }
  else if (snurr < 0 && jt <= SISTA_VOLT) volt = jt;
  else return;
  voltRiktning = riktning;
}
// Banan körs bara liggande; står telefonen väntar vi tills den vrids
function startaBanan() { if (ligger()) nyttSpel(); else vill = true; }
// Start- och slutskärmen har samma lägen (ägaren 2026-12-22): rubriken (loggan eller
// pratbubblan) slutar på samma rad, underrubriken står direkt under och MENY nere i snön.
// fri: andel av bildens höjd som loggan och underrubriken centreras i. under: bildpixlar
// mellan rubriken och underrubriken. knapp: MENY-knappens överkant, andel av höjden.
const START = { fri: 0.62, under: 2, knapp: 0.78, meny: true };
const INFO_MENY = PIXELKNAPPAR
  ? 'Välj kläder och tryck på SHRED för att börja. Banan åks med telefonen liggande.'
  : 'Tryck i bilden för att börja. Byt figur och kläder under MENY' + (START.meny ? '' : ', som visas efter en krasch') + '. Banan åks med telefonen liggande.';
elShred.hidden = !PIXELKNAPPAR;
elForhand.hidden = true;                           // figurskärmen visar gubben stort i stället
// Tryck i menyn eller på MENY-knappen ska inte starta banan
const iMenyn = e => e.target instanceof Element && e.target.closest('#meny, #menyknapp, #musikknapp, #latknapp, #figurknappar');
// Telefon: tryck för att hoppa, svep sedan åt höger (volt framåt) eller vänster
// (volt bakåt). Svepet kan också göras direkt: trycket hoppar och svepet gör volten.
const SVEP = { minst: 30, tid: 350 };  // skärmpunkter åt sidan, millisekunder
// Under åket avgörs ett finger på skärmen inom tid ms: lyfts det eller ligger det still blir det ett hopp, rör
// det sig nedåt blir det en duckning, utan skutt först (ägaren 2026-12-23). Är fingret redan på väg nedåt (borjan
// skärmpunkter) väntar vi till langst. svep: så långt nedåt räcker för att ducka medan vi väntar.
const VANTA = { tid: 70, langst: 150, borjan: 3, svep: 8 };
// Så att ett svep nedåt inte blir ett hopp (ägaren 2026-12-24), utan att trycket blir trögare. knyck: ett finger som lyfts
// efter ett kort svep nedåt duckar. angra: hoppade figuren nyss av samma finger (inom angraTid ms) räcker det här för att
// ångra hoppet. Annars gäller DUCK.svep, när som helst så länge fingret ligger kvar, räknat på de senaste takt ms.
// snett: så stor del av sidorörelsen räcker för att svepet ska räknas som nedåt.
const NER = { knyck: 6, angra: 10, angraTid: 250, takt: 250, snett: 0.75 };
let svep = null;                       // { id, x, y, dx, dy, tid, klar, vantar }
function slappVantan() {               // det blev inget svep nedåt: hoppa nu
  if (!svep || !svep.vantar) return;
  clearTimeout(svep.vantar); svep.vantar = 0; svep.hopp = performance.now(); tryck();
}
// På iPhone kunde ett tryck på MENY eller musiken efter ett åk hamna på bilden bakom och starta ett nytt åk (ägaren).
// Därför avgör fingrets plats, med marginal, om det är en knapp som trycks, och då startar banan aldrig.
// Markeringen runt en knapp syns bara när man styr med tangenterna, inte efter ett tryck eller klick (ägaren), se stil.css
document.addEventListener('keydown', () => document.documentElement.classList.add('tangent'), true);
document.addEventListener('pointerdown', () => document.documentElement.classList.remove('tangent'), true);
const KNAPPMARGINAL = 12;              // skärmpunkter runt knappen (som redan har 10 i luft)
let knapptryck = null, knappKlickad = null;   // { id, knapp } medan fingret ligger på knappen, { knapp, tid } efteråt
function knappVid(e, m = KNAPPMARGINAL) {
  let bast = null, minst = Infinity;
  [elMenyknapp, elMusikknapp, elLatknapp].forEach(k => {
    if (k.hidden) return;
    const r = k.getBoundingClientRect(), dx = Math.max(r.left - e.clientX, e.clientX - r.right, 0), dy = Math.max(r.top - e.clientY, e.clientY - r.bottom, 0);
    const langt = Math.max(dx, dy) * 1000 + Math.abs(e.clientX - (r.left + r.right) / 2);   // överlappar två knappar: den vars mitt är närmast
    if (dx <= m && dy <= m && langt < minst) { minst = langt; bast = k; }
  });
  return bast;
}
// Kommer webbläsarens eget klick också fram till knappen ska det inte räknas en gång till
document.addEventListener('click', e => {
  if (!e.isTrusted || !knappKlickad || performance.now() - knappKlickad.tid > 700) return;
  if (e.target instanceof Element && e.target.closest('.pixelknapp, .fsknapp')) { e.stopImmediatePropagation(); e.preventDefault(); }
  knappKlickad = null;
}, true);
document.addEventListener('pointerup', e => {
  if (!knapptryck || e.pointerId !== knapptryck.id) return;
  const k = knapptryck.knapp; knapptryck = null;
  if (knappVid(e, 30) !== k) return;   // fingret drogs bort från knappen: ångrat
  knappKlickad = { tid: performance.now() };
  k.click();
});
document.addEventListener('pointercancel', e => { if (knapptryck && e.pointerId === knapptryck.id) knapptryck = null; });
document.addEventListener('pointerdown', e => {
  const knapp = e.pointerType !== 'mouse' && tillstand !== 'spel' && !(e.target instanceof Element && e.target.closest('#figurknappar button')) && knappVid(e);
  if (knapp) { knapptryck = { id: e.pointerId, knapp }; return; }
  if (iMenyn(e)) return;
  slappVantan();                       // ett finger till: det förra trycket gäller direkt
  svep = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, tid: performance.now(), klar: false, vantar: 0, hopp: 0, nx: e.clientX, ny: e.clientY, nt: performance.now() };
  if (tillstand !== 'spel' || e.pointerType === 'mouse') { tryck(); return; }
  const s = svep;
  s.vantar = setTimeout(() => {
    if (svep !== s || !s.vantar) return;
    if (s.dy >= VANTA.borjan && s.dy > Math.abs(s.dx)) s.vantar = setTimeout(() => { if (svep === s) slappVantan(); }, VANTA.langst - VANTA.tid);
    else slappVantan();
  }, VANTA.tid);
});
document.addEventListener('pointermove', e => {
  if (!svep || svep.klar || e.pointerId !== svep.id || tillstand !== 'spel') return;
  const dx = svep.dx = e.clientX - svep.x, dy = svep.dy = e.clientY - svep.y;
  const nu = performance.now(), s = svep;
  if (e.clientY < s.ny || nu - s.nt > NER.takt) { s.nx = e.clientX; s.ny = e.clientY; s.nt = nu; }   // svepet nedåt räknas härifrån
  const ner = e.clientY - s.ny, racker = s.vantar ? VANTA.svep : s.hopp && nu - s.hopp < NER.angraTid ? NER.angra : DUCK.svep;
  if (ner >= racker && ner >= NER.snett * Math.abs(e.clientX - s.nx)) {
    clearTimeout(svep.vantar); svep.vantar = 0;
    svep.klar = true; ducka(e.pointerId); return;
  }
  // mer åt sidan än nedåt (snett uppåt går bra)
  if (performance.now() - svep.tid > SVEP.tid || Math.abs(dx) < SVEP.minst || dy > Math.abs(dx)) return;
  svep.klar = true; slappVantan();     // svep åt sidan: hoppa och volta
  startaVolt(Math.sign(dx));
});
['pointerup', 'pointercancel'].forEach(h => document.addEventListener(h, e => {
  slappDuck(e.pointerId);
  if (!svep || e.pointerId !== svep.id) return;
  if (h !== 'pointerup') clearTimeout(svep.vantar);
  else if (svep.vantar && e.clientY - svep.y >= NER.knyck && e.clientY - svep.y >= NER.snett * Math.abs(e.clientX - svep.x)) {
    clearTimeout(svep.vantar); ducka(e.pointerId); slappDuck(e.pointerId);   // ett kort knyck nedåt
  } else slappVantan();
  svep = null;
}));
document.addEventListener('keyup', e => { if (e.code === 'ArrowDown') slappDuck('tangent'); });
window.addEventListener('blur', () => { duckHall = null; });
// Dator: mellanslag eller pil upp hoppar. I luften: höger pil = volt framåt,
// vänster pil = volt bakåt. Att hålla in en tangent upprepar inte.
document.addEventListener('keydown', e => {
  // M stänger av och sätter på musiken, även under åket
  if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { vaxlaMusik(); return; }
  if (e.code === 'KeyN' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { nastaLat(); return; }   // nästa låt
  // Figurskärmen: pilarna byter gubbe, Escape = KLAR
  if (tillstand === 'figur') {
    if (!styla && (e.code === 'ArrowRight' || e.code === 'ArrowLeft') && !(e.target instanceof Element && e.target.closest('#meny'))) {
      e.preventDefault(); spelaEffekt('klick'); bytFigur(e.code === 'ArrowRight' ? 1 : -1);
    } else if (e.code === 'Escape') { e.preventDefault(); spelaEffekt('klick'); klar(); }
    return;
  }
  if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
    e.preventDefault(); if (!e.repeat) startaVolt(e.code === 'ArrowRight' ? 1 : -1); return;
  }
  if (iMenyn(e)) return;                         // mellanslag på en knapp väljer knappen
  if (e.code === 'ArrowDown') { e.preventDefault(); if (!e.repeat) ducka('tangent'); return; }
  if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); if (!e.repeat) tryck(); }
});

// ---------- Ljud (ägarens ljudfiler 2026-12-23, i mappen ljud) ----------
// Effekter: hopp och duck är filer med 16 korta varianter efter varandra; de delas vid tystnaden
// (delar: true) och en slumpas varje gång. Flera filer = en slumpas. volym: 0-1.
// Musik: låten går runt tills man själv byter med pilen eller N (ägaren). Själva låten hörs bara under åket. Annars, från
// startskärmen till figurskärmen, spelas låtens mjuka version, och nästa åk fortsätter låten där den var (ägaren). Tychos
// mellanspel spelas bara med Tycho (ägaren): en extra låt utöver de vanliga, som börjar direkt.
// Låtarna, var och en med en kod. spel: låten under åket. paus: den lugna versionen som hör till, spelas all annan tid
// (startskärm, meny, figurskärm, efter krasch och när telefonen står upp). paus.fran-till: avsnittet (sekunder) som går
// runt. styrka: starka filer dämpas så att alla låter ungefär lika högt. Funken har ingen egen lugn fil: första varvet, svagt.
// Dröm och Tycho har lugna avsnitt ur själva låten.
const LATAR = {
  breakdance: { spel: 'chip_breakdance_spel_lugn.wav', styrka: 0.8, paus: { fil: 'chip_breakdance_paus.wav', fran: 0, till: 49.655, volym: 0.35 } },
  synthwave: { spel: 'chip_dark_synthwave_arp.wav', styrka: 0.55, paus: { fil: 'chip_dark_synthwave_paus.wav', fran: 0, till: 52.364, volym: 0.35 } },
  vivaldi: { spel: 'vivaldi_skid.mp3', paus: { fil: 'bakgrund_vivaldi2.mp3', fran: 15.5, till: 31.5, volym: 0.35 } },
  drom: { spel: 'drom_mellanspel_demo.mp3', paus: { fil: 'drom_mellanspel_demo.mp3', fran: 71.111, till: 106.667, volym: 0.12 } },
  funk: { spel: 'chip_funk_loop_x2.mp3', paus: { fil: 'chip_funk_loop_x2.mp3', fran: 0, till: 35.556, volym: 0.15 } },
  tycho: { spel: 'tycho_mellanspel_demo.mp3', paus: { fil: 'tycho_mellanspel_demo.mp3', fran: 34.286, till: 51.429, volym: 0.12 } },
};
const latfiler = (...koder) => koder.map(k => LATAR[k].spel);   // ordningen när man bläddrar med pilen
const LJUD = {
  effekter: {
    klick: { filer: ['fx_klick.wav'], volym: 0.5, langd: 0.07, ut: 0.035 },   // langd: slutar efter så många sekunder (filen är 0,14), ut: tonas bort under de sista
    flinga: { filer: ['fx2_snoflinga_kort1.wav', 'fx2_snoflinga_kort2.wav'], volym: 0.5 },
    hopp: { filer: ['fx5_demo.mp3'], delar: true, volym: 0.8 },
    duck: { filer: ['fx7_demo.mp3'], delar: true, volym: 0.8 },
    krasch: { filer: ['fx_krasch_a.wav'], volym: 0.6, langd: 0.38, ut: 0.12 },       // kortare (ägaren), filen låter 0,5
    seger: { filer: ['fx_seger_a.wav'], volym: 0.6 },       // nytt rekord
  },
  musik: {
    alla: latfiler('breakdance', 'synthwave', 'vivaldi', 'drom', 'funk'),
    tycho: latfiler('tycho', 'breakdance', 'synthwave', 'vivaldi', 'drom', 'funk'),
  },
  musikvolym: 0.35, tona: 0.5,         // tona: sekunder när musiken byts eller stängs av
  // per fil, hämtat ur LATAR
  styrka: Object.fromEntries(Object.values(LATAR).map(l => [l.spel, l.styrka || 1])),
  mjuk: Object.fromEntries(Object.values(LATAR).map(l => [l.spel, l.paus])),
  melodi: { efter: 0.38, paus: 0.6, in: 0.8 },   // sekunder: från smällen till melodin, från melodin till den mjuka musiken, och hur mjukt den tonas in
  angra: 0.15,                         // ett svep nedåt börjar som ett hopp: hoppljudet tystas om det är yngre än så (sekunder)
};
// Webbläsaren släpper fram ljud först när man har tryckt någonstans. Går något inte att ladda
// eller spela fungerar spelet ändå, utan det ljudet.
const ljudet = (() => { try { return new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } })();
const effektLjud = {};                 // namn -> [{ buffert, start, langd }]
async function lasLjud(fil) {
  const svar = await fetch('ljud/' + fil); if (!svar.ok) throw new Error(fil);
  return ljudet.decodeAudioData(await svar.arrayBuffer());
}
// Delar en fil i sina ljud: allt över en låg gräns, med minst 0,12 s tystnad emellan
function delaLjud(buffert) {
  const d = buffert.getChannelData(0), sr = buffert.sampleRate, ruta = Math.round(sr * 0.005), delar = [];
  let start = -1, sist = 0;
  const klar = () => { if (start >= 0) { const s = Math.max(0, start / sr - 0.003); delar.push({ buffert, start: s, langd: (sist + ruta) / sr - s + 0.01 }); } start = -1; };
  for (let i = 0; i < d.length; i += ruta) {
    let topp = 0; for (let k = i; k < Math.min(d.length, i + ruta); k++) topp = Math.max(topp, Math.abs(d[k]));
    if (topp > 0.004) { if (start < 0) start = i; sist = i; } else if (start >= 0 && i - sist > sr * 0.12) klar();
  }
  klar(); return delar;
}
function laddaEffekter() {
  if (!ljudet) return;
  Object.entries(LJUD.effekter).forEach(([namn, e]) => { effektLjud[namn] = []; e.filer.forEach(fil => lasLjud(fil).then(b => {
    effektLjud[namn].push(...(e.delar ? delaLjud(b) : [{ buffert: b, start: 0, langd: b.duration }]));
  }).catch(() => {})); });
}
let hoppljud = null;                   // { volym, tid } för det senaste hoppljudet
function spelaEffekt(namn, om = 0) {   // om: sekunder att vänta
  const val_ = effektLjud[namn];
  if (!ljudet || ljudet.state !== 'running' || !val_ || !val_.length) return;
  const l = val_[Math.floor(Math.random() * val_.length)], kalla = ljudet.createBufferSource(), v = ljudet.createGain();
  kalla.buffer = l.buffert; v.gain.value = LJUD.effekter[namn].volym;
  kalla.connect(v); v.connect(ljudet.destination);
  const nu = ljudet.currentTime + om, { langd: kort, ut } = LJUD.effekter[namn], langd = kort ? Math.min(kort, l.langd) : l.langd;
  if (kort) { v.gain.setValueAtTime(v.gain.value, nu + kort - ut); v.gain.linearRampToValueAtTime(0, nu + kort); }   // mjukt slut, utan knäpp
  kalla.start(nu, l.start, langd);
  if (namn === 'hopp') hoppljud = { v, tid: ljudet.currentTime };
  return { kalla, v, slut: nu + langd };
}
// Krasch: låten tonas ut, först smällen, sedan segermelodin om det blev nytt rekord och därefter
// låtens mjuka version. Ingen melodi utan rekord (ägaren tog bort den). Börjar man ett nytt åk innan melodin är slut tonas den bort.
let melodi = null;
function spelaKrasch(medRekord) {
  const small = spelaEffekt('krasch');
  melodi = medRekord && spelaEffekt('seger', LJUD.melodi.efter) || null;
  musik.mjuk = true;
  if (ljudet && spar.musik) { const sist = melodi || small; spelaMusik(0, sist ? sist.slut + LJUD.melodi.paus : 0); }
}
function stoppaMelodi() {
  if (!melodi) return;
  const m = melodi, nu = ljudet.currentTime; melodi = null;
  if (nu >= m.slut) return;
  m.v.gain.setTargetAtTime(0, nu, 0.04); m.kalla.stop(nu + 0.25);
}
function angraHoppljud() {
  if (hoppljud && ljudet.currentTime - hoppljud.tid < LJUD.angra) hoppljud.v.gain.setTargetAtTime(0, ljudet.currentTime, 0.008);
  hoppljud = null;
}
// Musiken laddas en låt i taget (den som ska spelas), så att sidan öppnas snabbt. Den senaste sparas
// i minnet, så att den kommer igång direkt när ett nytt åk börjar.
// mjuk: den mjuka versionen ska spelas (alltid utom under åket). plats: var i låten man var.
const musik = { lista: null, nr: 0, kalla: null, v: null, fran: 0, plats: 0, byte: 0, mjuk: true, mjukSpelas: false };
const lat = { fil: null, lofte: null }, mjukLjud = {};
function hamtaLat(fil) {
  if (lat.fil !== fil) { lat.fil = fil; lat.lofte = lasLjud(fil); lat.lofte.catch(() => { if (lat.fil === fil) lat.fil = null; }); }
  return lat.lofte;
}
// Klipper ut den mjuka slingan. Skarven blandas under 20 ms med ljudet strax före starten, så att den inte knäpper.
async function hamtaMjuk(fil) {
  if (mjukLjud[fil]) return mjukLjud[fil];
  const m = LJUD.mjuk[fil], b = await (m.fil === fil ? hamtaLat(fil) : lasLjud(m.fil)), sr = b.sampleRate;
  const fran = Math.round(m.fran * sr), n = Math.min(Math.round((m.till - m.fran) * sr), b.length - fran), bland = Math.min(fran, Math.round(sr * 0.02));
  const ut = ljudet.createBuffer(b.numberOfChannels, n, sr);
  for (let k = 0; k < b.numberOfChannels; k++) {
    const d = b.getChannelData(k), u = ut.getChannelData(k); u.set(d.subarray(fran, fran + n));
    for (let i = 0; i < bland; i++) { const a = (i + 1) / bland; u[n - bland + i] = u[n - bland + i] * (1 - a) + d[fran - bland + i] * a; }
  }
  return mjukLjud[fil] = ut;
}
// Skarven när hela låten går runt. En del webbläsare lägger lite tystnad först och sist i mp3-filer: den hoppas över.
function skarv(b) {
  const d = b.getChannelData(0), sr = b.sampleRate, max = Math.round(sr * 0.12); let i = 0, k = 0;
  while (i < max && Math.abs(d[i]) < 0.0005) i++;
  while (k < max && Math.abs(d[d.length - 1 - k]) < 0.0005) k++;
  return { start: i / sr, slut: (d.length - k) / sr };
}
function stoppaMusik() {
  musik.byte++;                        // en låt som håller på att laddas ska inte börja
  if (!musik.kalla) return;
  const { kalla, v } = musik, nu = ljudet.currentTime; musik.kalla = null;
  if (!musik.mjukSpelas) {
    const p = nu - musik.fran, { loopStart: a, loopEnd: z } = kalla;
    musik.plats = p < z ? p : a + (p - a) % (z - a);   // låten kan ha gått runt flera varv
  }
  v.gain.cancelScheduledValues(nu); v.gain.setTargetAtTime(0, nu, LJUD.tona / 4); kalla.stop(nu + LJUD.tona);
}
// tid: när den mjuka versionen ska börja (ljudklockan)
async function spelaMusik(plats = 0, tid = 0) {
  stoppaMusik(); if (!musik.mjuk) musik.plats = plats;
  if (!musik.lista) return;
  const byte = musik.byte, fil = musik.lista[musik.nr], mjuk = musik.mjuk;
  let b; try { const hel = hamtaLat(fil); b = await (mjuk ? hamtaMjuk(fil) : hel); } catch (e) { return; }
  if (byte !== musik.byte || !spar.musik) return;
  const kalla = ljudet.createBufferSource(), v = ljudet.createGain(), fran = !mjuk && plats < b.duration ? plats : 0;
  kalla.buffer = b; kalla.connect(v); v.connect(ljudet.destination);
  if (mjuk) {
    const start = Math.max(tid, ljudet.currentTime);
    v.gain.value = 0; v.gain.setTargetAtTime(LJUD.mjuk[fil].volym, start, LJUD.melodi.in);
    kalla.loop = true; kalla.start(start);
  } else {
    const s = skarv(b); v.gain.value = LJUD.musikvolym * LJUD.styrka[fil];
    kalla.loop = true; kalla.loopStart = s.start; kalla.loopEnd = s.slut; kalla.start(0, Math.max(fran, s.start));
    hamtaMjuk(fil).catch(() => {});    // klar när man kraschar
  }
  Object.assign(musik, { kalla, v, fran: ljudet.currentTime - fran, mjukSpelas: mjuk });
}
function nastaLat() {
  if (!ljudet || !spar.musik || !musik.lista) return;
  stoppaMusik(); musik.plats = 0;
  musik.nr = (musik.nr + 1) % musik.lista.length; spelaMusik();
}
// Ett nytt åk börjar: från den mjuka versionen tillbaka till låten, där den var
function slutaMjukt() {
  if (!musik.mjuk) return;
  musik.mjuk = false; stoppaMusik();
  if (ljudet && spar.musik) spelaMusik(musik.plats);
}
// Står telefonen upp mitt i ett åk är det paus: den lugna versionen, och låten fortsätter sedan där den var.
function musikEfterLaget() {
  if (tillstand !== 'spel') return;
  if (ligger()) slutaMjukt();
  else if (!musik.mjuk) { musik.mjuk = true; if (ljudet && spar.musik) spelaMusik(); }
}
// Rätt låtar för figuren. Samma lista: musiken fortsätter där den är.
function valjMusik() {
  if (!ljudet) return;
  const lista = LJUD.musik[val.figur] || LJUD.musik.alla;
  if (lista === musik.lista) return;
  const nu = musik.lista && musik.lista[musik.nr], fortsatt = lista === LJUD.musik.alla ? lista.indexOf(nu) : -1;
  musik.lista = lista;
  if (fortsatt >= 0) { musik.nr = fortsatt; return; }
  stoppaMusik(); musik.nr = 0; musik.plats = 0;
  if (spar.musik) spelaMusik(); else stoppaMusik();
}
function vaxlaMusik() {
  spar.musik = !spar.musik; spara(); ritaMusikknapp();
  if (!ljudet) return;
  if (spar.musik) spelaMusik(musik.plats); else stoppaMusik();
}
// ---------- Skidljudet (SKIDLJUD högst upp) ----------
// De tre slingorna startas samtidigt och går hela åket. Varje lager har en egen volym, som tonar mellan dem efter farten,
// och alla går genom en gemensam volym som är noll när skidorna inte rör snön. Hörs när musiken är avstängd med musikknappen.
const skid = { ljud: {}, klar: false, kallor: null, v: null, lager: {}, hors: false, niva: '' };
async function laddaSkidljud() {
  if (!ljudet) return;
  await Promise.all(SKIDLJUD.lager.map(l => lasLjud(l.fil).then(b => { skid.ljud[l.namn] = b; }).catch(() => {})));
  skid.klar = Object.keys(skid.ljud).length > 0;
}
function tonaTill(gain, till, sek, om = 0) {   // rak toning från volymen just nu, om: sekunder att vänta först
  const nu = ljudet.currentTime, fran = gain.value;
  gain.cancelScheduledValues(nu); gain.setValueAtTime(fran, nu); gain.setValueAtTime(fran, nu + om); gain.linearRampToValueAtTime(till, nu + om + sek);
}
// Vilket lager farten ger. Saknas filen blandas de andra till ett mellanting.
function skidlager() {
  const k = (farten() - FART_START) / (SLUTSTEG.max - FART_START);
  return SKIDLJUD.lager.filter(l => k >= l.fran).pop() || SKIDLJUD.lager[0];
}
function lagervolym(namn, valt) { return skid.ljud[valt] ? (namn === valt ? 1 : 0) : 0.7; }
function startaSkidljud() {
  skid.v = ljudet.createGain(); skid.v.gain.value = 0; skid.v.connect(ljudet.destination);
  skid.niva = skidlager().namn; skid.hors = false; skid.lager = {};
  const start = ljudet.currentTime + 0.02;
  skid.kallor = Object.entries(skid.ljud).map(([namn, b]) => {
    const kalla = ljudet.createBufferSource(), v = ljudet.createGain();
    kalla.buffer = b; kalla.loop = true; v.gain.value = lagervolym(namn, skid.niva);
    kalla.connect(v); v.connect(skid.v); kalla.start(start); skid.lager[namn] = v; return kalla;
  });
}
function stoppaSkidljud() {
  if (!skid.kallor) return;
  const { kallor, v } = skid; skid.kallor = null; skid.hors = false;
  tonaTill(v.gain, 0, SKIDLJUD.ut);
  kallor.forEach(k => k.stop(ljudet.currentTime + SKIDLJUD.ut + 0.05));
  kallor[0].onended = () => v.disconnect();
}
// Körs varje bildruta. Byter man flik eller app pausas hela ljudet (visibilitychange nedanför) och fortsätter sedan.
function uppdateraSkidljud() {
  if (!ljudet || !skid.klar || ljudet.state !== 'running') return;
  if (tillstand !== 'spel' || (spar.musik && !SKIDLJUD.medMusik)) { stoppaSkidljud(); return; }   // meny, krasch eller musiken på
  if (!skid.kallor) startaSkidljud();
  const niva = skidlager().namn;
  if (niva !== skid.niva) {
    skid.niva = niva; Object.entries(skid.lager).forEach(([namn, v]) => tonaTill(v.gain, lagervolym(namn, niva), SKIDLJUD.byte));
  }
  const hors = ligger() && jt < 0 && fall.kvar <= 0;       // på snön, och inte pausad med telefonen stående
  if (hors === skid.hors) return;
  skid.hors = hors;
  if (hors) tonaTill(skid.v.gain, SKIDLJUD.volym, SKIDLJUD.in, SKIDLJUD.landa); else tonaTill(skid.v.gain, 0, SKIDLJUD.ut);
}
if (ljudet) {
  const vack = () => { if (ljudet.state !== 'running' && !document.hidden) ljudet.resume().catch(() => {}); };
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(h => document.addEventListener(h, vack, true));
  // tyst när man byter flik eller app, och vidare när man kommer tillbaka
  document.addEventListener('visibilitychange', () => { if (document.hidden) ljudet.suspend().catch(() => {}); else vack(); });
  document.addEventListener('click', e => { if (e.target instanceof Element && e.target.closest('.pixelknapp, .fsknapp:not(.hemlig)')) spelaEffekt('klick'); }, true);
}

// ---------- Väder: ibland snöar det och himlen blir disig ----------
// Snöfallet kommer och går av sig själv och tonas in och ut. ?sno=ja snöar hela
// tiden, ?sno=nej aldrig (för att testa).
const SNOVAL = params.get('sno');
const SNOFALL = {
  forsta: [60, 60],      // sekunder innan första snöfallet kan börja (minst, extra slump)
  paus:   [150, 150],    // uppehåll mellan snöfallen (ägaren: snöa mer sällan, förut 45–120 s)
  langd:  [20, 25],      // hur länge det snöar
  tona: 4,               // sekunder att tona in och ut
  flingor: 70,           // antal flingor på telefonens scen när det snöar som mest
  dis: 0.32,             // hur disig himlen blir (0–1)
  disFarg: '#e9e6f2',    // diset: ljust gråviolett
};
const lugnt = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const slump = ([min, extra]) => min + Math.random() * extra;
let snoar = SNOVAL === 'ja', vaderKlocka = 0, nastaVader = slump(SNOFALL.forsta);
let snomangd = snoar ? 1 : 0;          // 0 = uppehåll, 1 = fullt snöfall
const flingor = [];                    // { x, y, vy, drift, fas, nara } i bildpixlar
// Nya flingor kommer in uppifrån eller från höger kant, i proportion till hur mycket
// snö som faller in genom varje kant. Då blir hela bilden jämnt täckt även när det blåser.
let vindNu = 1.5;
function nyFlinga(overallt) {
  const nara = Math.random() < 0.18;   // några flingor är närmare: ljusare och lite snabbare
  const vy = (nara ? 6 : 3.5) + Math.random() * 2;
  const s = { vy, drift: 1 + Math.random() * 1.5, fas: Math.random() * 6.28, nara };
  const bredd = BRED + KANT.v + KANT.h, hojd = HOJD + KANT.o + KANT.n;
  if (overallt) { s.x = Math.random() * bredd - KANT.v; s.y = Math.random() * hojd - KANT.o; return s; }
  const uppifran = bredd * vy, franSidan = hojd * vindNu;
  if (Math.random() * (uppifran + franSidan) < uppifran) { s.x = Math.random() * (bredd + 2) - KANT.v; s.y = -KANT.o - 1 - Math.random() * 2; }
  else { s.x = BRED + KANT.h + Math.random() * 2; s.y = Math.random() * hojd - KANT.o; }
  return s;
}
function uppdateraVader(dt) {
  if (SNOVAL !== 'ja' && SNOVAL !== 'nej') {
    vaderKlocka += dt;
    if (vaderKlocka >= nastaVader) {
      snoar = !snoar; vaderKlocka = 0;
      nastaVader = slump(snoar ? SNOFALL.langd : SNOFALL.paus);
    }
  } else snoar = SNOVAL === 'ja';
  const mal = snoar ? 1 : 0;
  snomangd += Math.sign(mal - snomangd) * Math.min(Math.abs(mal - snomangd), dt / SNOFALL.tona);
  // Flingorna: fler när det snöar mer. Halva antalet för den som vill ha mindre rörelse.
  const antal = Math.round(SNOFALL.flingor * (BRED / 128) * (1 + (KANT.v + KANT.h) / BRED) * (1 + (KANT.o + KANT.n) / HOJD) * snomangd * (lugnt ? 0.5 : 1));
  // när snöfallet tilltar sprids de nya flingorna över hela bilden (annars tar det lång
  // tid innan snön når ner till backen); flingor som faller ut kommer tillbaka från kanterna
  while (flingor.length < antal) flingor.push(nyFlinga(true));
  // Fart i sidled: flingorna driver förbi åt vänster när figuren åker
  const vind = vindNu = (tillstand === 'spel' && ligger() ? farten() / LCELL * 0.3 : 0) + 1.5;
  for (let i = flingor.length - 1; i >= 0; i--) {
    const s = flingor[i];
    s.y += s.vy * dt * (lugnt ? 0.6 : 1);
    s.x -= (vind * (s.nara ? 1.2 : 1) + Math.sin(s.fas + s.y / 6) * s.drift) * dt;
    if (s.y > HOJD + KANT.n || s.x < -KANT.v - 2) {
      if (flingor.length > antal) flingor.splice(i, 1);   // färre flingor när snöfallet avtar
      else Object.assign(s, nyFlinga(false));
    }
  }
}
function ritaSno() {
  flingor.forEach(s => {
    x.fillStyle = s.nara ? '#ffffff' : 'rgba(255,255,255,0.75)';
    x.fillRect(Math.round(s.x) * LCELL, Math.round(s.y) * LCELL, LCELL, LCELL);
  });
}

// ---------- Nytt rekord: konfetti ----------
// Konfettibitarna startar ovanför bilden på olika höjd, så att de kommer i en ström under
// några sekunder, och faller sedan ut nedtill. Varje bit "vänder sig" mellan liggande
// (2x1) och stående (1x2) pixlar så att den ser ut att snurra.
function startaKonfetti() {
  konfetti.length = 0;
  const antal = Math.round(KONFETTI.antal * ((BRED + KANT.v + KANT.h) / 128) * (lugnt ? 0.5 : 1));
  for (let i = 0; i < antal; i++) {
    konfetti.push({
      x: Math.random() * (BRED + KANT.v + KANT.h) - KANT.v, y: -KANT.o - 2 - Math.random() * HOJD * 1.2,
      vx: (Math.random() - 0.5) * 6, vy: 14 + Math.random() * 12,
      fas: Math.random() * 6.3, varv: 4 + Math.random() * 6,
      farg: KONFETTI.fargar[i % KONFETTI.fargar.length],
    });
  }
}
function uppdateraKonfetti(dt) {
  for (let i = konfetti.length - 1; i >= 0; i--) {
    const k = konfetti[i];
    k.fas += k.varv * dt;
    k.y += k.vy * dt * (lugnt ? 0.6 : 1);
    k.x += (k.vx + Math.sin(k.fas * 0.5) * 4) * dt;
    if (k.y > HOJD + KANT.n + 2) konfetti.splice(i, 1);
  }
}
function ritaKonfetti() {
  konfetti.forEach(k => {
    const ligg = Math.cos(k.fas) > 0;
    x.fillStyle = k.farg;
    x.fillRect(Math.round(k.x) * LCELL, Math.round(k.y) * LCELL, (ligg ? 2 : 1) * LCELL, (ligg ? 1 : 2) * LCELL);
  });
}
// Mitt i bilden, i hela bildpixlar så att den blir skarp
function placeraMeny() {
  if (elMenyknapp.hidden) return;
  const r = scenRuta();
  placeraMenyknapp(r, r.width / BRED, Math.round(HOJD * START.knapp) * r.width / BRED);
}
// Rubrikernas lägen i bildpixlar. uy: underrubrikens överkant, prick: skärmpixlar per
// bokstavspixel (TRYCK FÖR ATT ÅKA blir lika bred som loggan), uh: dess höjd med prickarna.
function rubrikLage() {
  const tw = starttext.w / LCELL, th = starttext.h / LCELL;
  const prick = Math.max(1, Math.round(cellDev * tw / textBredd(RAD.meny))), uh = 7 * prick / cellDev;
  const py = Math.max(0, Math.round((Math.round(HOJD * START.fri) - th - START.under - uh) / 2));
  return { tw, py, uy: py + th + START.under, prick, uh };
}

// Pratbubblan med citatet, på rubrikens plats ovanför TRYCK FÖR ATT ÅKA IGEN och till höger om
// gubben. Texten blir så stor som ryms.
const BUBBLA = { topp: 10, bredd: DATOR ? 92 : 94, storlek: [0.7, 0.34], ram: '#3e0051', fyll: '#ffffff' };
const citatVisas = () => tillstand === 'slut' && citat;
// Bubblans spets, med hel ram runt om: # = ram, o = fyllning, punkt = rörs inte. SPETS_SIDA sitter
// på vänsterkanten (sista kolumnen är bubblans ram), SPETS_NER på underkanten (första raden).
const SPETS_SIDA = ['...#', '..#o', '.#oo', '.#oo', '#oo#', '#o#.', '##..'];
const SPETS_NER = ['..#ooo#', '.#ooo#.', '#oo##..', '###....'];
function radbryt(s, max) {
  const rader = [];
  s.split(' ').forEach(ord => {
    const sist = rader.length - 1, prov = sist < 0 ? ord : rader[sist] + ' ' + ord;
    if (sist >= 0 && textBredd(prov) <= max) rader[sist] = prov; else rader.push(ord);
  });
  return rader;
}
function bubbelLayout(text) {
  const nere = Math.floor(rubrikLage().uy) - 1, hogst = nere - BUBBLA.topp;   // bubblans nederkant och största höjd
  const minst = Math.max(1, Math.floor(cellDev * BUBBLA.storlek[1]));
  for (let prick = Math.max(minst, Math.round(cellDev * BUBBLA.storlek[0])); ; prick--) {
    const p = prick / cellDev, rader = radbryt(text, (BUBBLA.bredd - 6) / p);
    const w = 2 * Math.ceil((Math.max(...rader.map(textBredd)) * p + 6) / 2), h = Math.ceil((rader.length * 8 - 1) * p) + 4;
    if ((h <= hogst && w <= BUBBLA.bredd) || prick <= minst) return { prick, p, rader, w, h, nere };
  }
}
// Bubblans yta med spetsen och lite luft runt om. Där visas varken stjärnor, sol eller måne:
// de stack fram bakom hörnen och såg ut som lösa pixlar.
function bubbelYta() {
  if (!citatVisas()) return null;
  const { w, h, nere } = bubbelLayout(citat.toUpperCase());
  return { x0: SLUTLAGE.mitt - w / 2 - 5, x1: SLUTLAGE.mitt + w / 2 + 2, y0: nere - h - 2, y1: nere + 5 };
}
function ritaSpets(monster, px, py) {
  monster.forEach((rad, ry) => { for (let rx = 0; rx < rad.length; rx++) if (rad[rx] !== '.') fyll(px + rx, py + ry, 1, 1, rad[rx] === '#' ? BUBBLA.ram : BUBBLA.fyll); });
}
// Vit ruta med ram och avhuggna hörn
function ritaBubbla(bx, by, w, h) {
  fyll(bx + 1, by, w - 2, h, BUBBLA.ram); fyll(bx, by + 1, w, h - 2, BUBBLA.ram);
  fyll(bx + 1, by + 1, w - 2, h - 2, BUBBLA.fyll);
}
function ritaCitat() {
  const { prick, p, rader, w, h, nere } = bubbelLayout(citat.toUpperCase());
  const huvud = Math.round(markY(XC) / LCELL) - 17;
  const bx = SLUTLAGE.mitt - w / 2, by = nere - h;
  // en liten spets mot gubben: åt vänster, eller nedåt om huvudet är lägre
  ritaBubbla(bx, by, w, h);
  if (huvud < nere) {
    ritaSpets(SPETS_SIDA, bx - 3, nere - 7);
  } else {
    ritaSpets(SPETS_NER, bx + 1, nere - 1);
  }
  rader.forEach((s, i) => skrivLiten(s, bx + (w - textBredd(s) * p) / 2, by + 2 + (i * 8 + 1.5) * p, BUBBLA.ram, prick));
}
let infart = W + 40;                   // här kommer hindren in, precis utanför skärmens högra kant. Fast under hela åket
function uppdatera(dt) {
  if (vill && ligger()) { vill = false; nyttSpel(); return; }
  if (tillstand !== 'spel' || !ligger()) return;   // pausa när telefonen är stående
  t += dt;
  const fart = farten();
  avstand += fart * dt;
  uppdateraSkog(fart, dt);
  stracka = Math.floor(avstand / 48);
  poang = Math.floor(t * POANGTAKT + 1e-6);
  if (jt >= 0) { jt += dt / hoppSkala; if (jt >= TID_HOPP) { jt = -1; snurr = -1; volt = -1; if (hoppaSen) hoppa(); } }
  uppdateraDuck(dt);
  startReplik();
  if (avstand >= nastaAvstand) {
    const typ = nastaTyp || slumpaTyp();
    if (typ.ducka) visaDucktips();
    const bild = hinderBild[typ.bild];
    const o = { typ, bild, x: infart - Math.min(20, Math.max(0, avstand - nastaAvstand)) };   // exakt på pixeln
    hinder.push(o);
    // framme: åkets avstånd när hindret når gubben, ankomst: tiden, fartDa: farten då. Farten ökar medan
    // hindret är på väg, så luckan räknas med farten vid framkomsten.
    const framme = avstand + o.x + bild.w / 2 - XC, ankomst = t + restid(avstand, framme), fartDa = farten(Math.floor(framme / 48));
    planS = planSteg(planS, typ, ankomst, fartDa);
    if (!planS.length) planS = [[ankomst - 1, ankomst]];           // ska inte hända; börja om
    // dags för en flinga? Den hamnar mitt i luckan efter hindret, aldrig ovanför ett hinder:
    // man ska behöva hoppa enbart för att fånga den (ägaren)
    const flinga = stracka >= nastaFlinga;
    const efterPar = foljd.par;                                    // det här var andra hindret i ett par
    foljd.par = !flinga && !efterPar && stracka >= BANA.par.fran && Math.random() < motSlut(BANA.par.chans, SLUTSTEG.par) + EXTRA.par * extraSvart();
    let g = foljd.par ? lucka(BANA.par) : lucka() + (efterPar ? motSlut(BANA.par.paus, SLUTSTEG.paus) : 0);
    if (flinga) g = Math.max(motSlut(SVARIGHET.flinga, SLUTSTEG.flinga), g);
    nastaTyp = slumpaTyp(foljd.par);
    if (!typ.ducka && !nastaTyp.ducka) g = Math.max(g, motSlut(BANA.hopphopp, SLUTSTEG.hopphopp), TID_HOPP * hoppSkalan(fartDa) + SVARIGHET.efterhopp);
    if (!typ.ducka) g = Math.max(g, TID_HOPP * hoppSkalan(fartDa) / 2 + BANA.landa);
    // luckan är g sekunder från mitt till mitt; hindren är olika breda
    const steg = () => farten(Math.floor((framme + fartDa * g) / 48)) * g;
    const nasta = () => ankomst + restid(framme, framme + steg());
    while (g < 4 && !planSteg(planS, nastaTyp, nasta(), farten(Math.floor((framme + steg()) / 48))).length) g += 0.05;
    nastaAvstand = avstand + o.x - infart + steg() - (hinderBild[nastaTyp.bild].w - bild.w) / 2;
    if (flinga) { nyFangflinga(o.x + bild.w / 2 + steg() / 2); nastaFlinga = stracka + flingLucka(); }
  }
  hinder.forEach(o => { o.x -= fart * dt; });
  while (hinder.length && hinder[0].x < -120 - KANT.v * LCELL) hinder.shift();
  const jy = hoppHojd();
  kraschBlink = Math.max(0, kraschBlink - dt);
  uppdateraFlingor(dt, fart, jy);
  uppdateraSkidspar(dt, jy);
  hinder.forEach(o => {
    const mitt = o.x + o.bild.w / 2;
    if (Math.abs(mitt - XC) < (o.typ.traffB + FIGUR_TRAFFB) / 2 && (o.typ.ducka ? !(duckar() && jy < 6 * LCELL) : jy < o.typ.traffH) && tillstand === 'spel' && !o.traffad && kraschBlink <= 0) {
      if (extraKvar > 0) { extraKvar--; kraschBlink = KRASCHBLINK.tid; o.traffad = true; visaLivKvar(); }   // samma hinder räknas bara en gång
      else slut();
    }
  });
  if (tillstand === 'spel') visaPoang();
  if (!FART_TEST) visaUpplast(kollaUpplasning(poang));
}
const flingLucka = () => FLINGA.mellan[0] + Math.random() * (FLINGA.mellan[1] - FLINGA.mellan[0]);
function nyFangflinga(mitt) {
  const [lag, hog] = FLINGA.hojd;
  fangflingor.push({ x: mitt, hojd: (lag + Math.random() * (hog - lag)) * LCELL, fas: Math.random() * 6.3 });
}
// Flingans höjd över backen just nu: den gungar mjukt (still vid minska rörelse)
const flingHojd = f => f.hojd + (lugnt ? 0 : Math.sin(t / FLINGA.gung.tid * Math.PI * 2 + f.fas) * FLINGA.gung.px * LCELL);
function uppdateraFlingor(dt, fart, jy) {
  // gubbens ruta: ca 12 bildpixlar bred och 16 hög, flingan 9x9
  const nara = (12 + 9) / 2 * LCELL, halv = 4.5 * LCELL, topp = jy + 16 * LCELL;
  for (let i = fangflingor.length - 1; i >= 0; i--) {
    const f = fangflingor[i], hojd = flingHojd(f);
    f.x -= fart * dt;
    if ((jt >= 0 || fall.kvar > 0) && Math.abs(f.x - XC) < nara && hojd - halv < topp && hojd + halv > jy) { fangflingor.splice(i, 1); fangaFlinga(f, hojd); }
    else if (f.x < -60 - KANT.v * LCELL) fangflingor.splice(i, 1);
  }
}
function fangaFlinga(f, hojd) {
  spelaEffekt('flinga');
  flingor_denna_tur++; spar.flingor_totalt++; spara(); fyllMatare();
  if (flingor_denna_tur % SPAR_EFTER.var === 0) tandSkidspar(flingor_denna_tur % (2 * SPAR_EFTER.var) ? SKIDGLITTER : SKIDFLAMMA);
  visaUpplast(kollaUpplasning(0));
  konturTid = konturLangd(FLINGA.kontur.ggr);
  gnistor.push({ x: f.x, y: markY(f.x) - hojd, tid: 0, farger: ['#ffffff', ...Object.values(flingfarger())] });
}
// Något låstes upp: texten blinkar nere i snön, gubben får kontur och regnbågsgnistor.
// Kraschar man direkt väntar texten till nästa åk.
const UPPLAST = { tid: 3.5, takt: 0.25, farger: ['#3e0051', '#b3009b'], gnistor: ['#ff000d', '#ffaa00', '#00ff37', '#00d0ff', '#bf00ff', '#ff00dd'] };
const upplast = [];                   // { text, kvar } i sekunder
function visaUpplast(nya) {
  nya.forEach(l => {
    const text = l.figur ? FIGURTEXT : LASTEXT;
    upplast.push({ text: text.toUpperCase(), kvar: UPPLAST.tid });
    elInfo.textContent = text;   // för skärmläsare
    konturTid = konturLangd(FLINGA.kontur.ggr * 2);
    gnistor.push({ x: XC, y: markY(XC) - hoppHojd() - 8 * LCELL, tid: 0, farger: UPPLAST.gnistor });
  });
}
// Tipset nere till vänster i snön, bredvid MENY. Räknas som visat först när telefonen ligger,
// för på högkant är texten för liten att läsa.
function ritaHemtips() {
  if (!hemtips || tillstand !== 'meny' || !ligger()) return;
  const prick = Math.max(1, Math.round(cellDev * HEMTIPS.storlek));
  HEMTIPS.rader.forEach((s, i) => skrivLiten(s, HEMTIPS.x, (DATOR ? HOJD - 14 : HEMTIPS.y) + i * 8 * prick / cellDev, FS.mork, prick));
}
// Allra första gången ett hinder att ducka för kommer: tala om hur man gör. Visas bara en gång, sedan aldrig mer (ägaren)
const DUCKTIPS = DATOR ? 'PIL NER FÖR ATT DUCKA' : 'SVEP NER FÖR ATT DUCKA';
function visaDucktips() {
  if (spar.duckat || upplast.some(u => u.text === DUCKTIPS)) return;
  spar.duckat = true; spara();
  upplast.unshift({ text: DUCKTIPS, kvar: 4, liv: true });
  elInfo.textContent = DATOR ? 'Tryck pil ner för att ducka.' : 'Svep nedåt för att ducka.';
}
function visaLivKvar() {
  upplast.unshift({ text: KRASCHBLINK.text, kvar: KRASCHBLINK.textTid, liv: true });   // före en eventuell upplåsning
  elInfo.textContent = 'Katten klarade sig. Ett liv kvar!';                       // för skärmläsare
}
function ritaUpplast() {
  if (!upplast.length || tillstand !== 'spel') return;
  const u = upplast[0], prick = Math.max(1, Math.floor(cellDev * FS.radStorlek));
  const farg = lugnt ? UPPLAST.farger[0] : UPPLAST.farger[Math.floor(u.kvar / UPPLAST.takt) % 2];
  skrivLiten(u.text, BRED / 2 - textBredd(u.text) * prick / cellDev / 2, HOJD - 5, farg, prick);
}
// Konturen och gnistorna går klart även om man kraschar samtidigt
function uppdateraFangst(dt) {
  if (tillstand === 'spel' && !ligger()) return;   // pausad
  konturTid = Math.max(0, konturTid - dt);
  matare.blink += dt;
  if (upplast.length && tillstand === 'spel' && (upplast[0].kvar -= dt) <= 0) upplast.shift();
  if (matare.toms > 0 && (matare.toms -= dt) <= 0) nollaMatare();
  gnistor.forEach(g => { g.tid += dt; });
  while (gnistor.length && gnistor[0].tid >= FLINGA.gnistor.tid) gnistor.shift();
}
function ritaFlingor(kamX) {
  const farger = flingfarger();
  fangflingor.forEach(f => {
    const fx = Math.round(f.x - kamX - 4.5 * LCELL), fy = Math.round(markY(f.x - kamX) - flingHojd(f) - 4.5 * LCELL);
    FLINGMONSTER.forEach((rad, ry) => {
      for (let rx = 0; rx < 9; rx++) if (farger[rad[rx]]) { x.fillStyle = farger[rad[rx]]; x.fillRect(fx + rx * LCELL, fy + ry * LCELL, LCELL, LCELL); }
    });
  });
}
// Ringen sprider sig snabbt först och bromsar in; på slutet slocknar varannan gnista
function ritaGnistor(kamX) {
  const G = FLINGA.gnistor;
  gnistor.forEach(g => {
    const del = g.tid / G.tid, r = (G.fran + (G.till - G.fran) * (1 - (1 - del) * (1 - del))) * LCELL;
    for (let i = 0; i < G.antal; i++) {
      if (del > 0.65 && i % 2) continue;
      const v = i / G.antal * Math.PI * 2, gx = g.x - kamX + Math.cos(v) * r, gy = g.y + Math.sin(v) * r;
      x.fillStyle = g.farger[i % g.farger.length];
      x.fillRect(Math.round(gx / LCELL - 0.5) * LCELL, Math.round(gy / LCELL - 0.5) * LCELL, LCELL, LCELL);
    }
  });
}
function hoppHojd() { return jt < 0 ? fall.hojd * (1 - (1 - fall.kvar / fall.tid) ** 2) : Math.max(0, VY * jt - 0.5 * G * jt * jt); }

// ---------- Ritning ----------
function bildruta(b, cx, cy) { x.drawImage(b.c, cx * LCELL, cy * LCELL, b.w, b.h); }
function kant() {
  const fran = -KANT.v * LCELL, till = W + KANT.h * LCELL;
  if (BACKE === 'trappa') {
    const p = [];
    for (let px = 8 * LCELL * Math.floor(fran / (8 * LCELL)); px < till; px += 8 * LCELL) { const y = markY(px); p.push([px, y], [px + 8 * LCELL, y]); }
    return p;
  }
  return [[fran, markY(fran)], [till, markY(till)]];
}
function ritaBerg(b, rad, fart) {
  const bredd = b.w / LCELL;                        // bergraden (bild + spegelbild) i bildpixlar
  const forskjut = Math.floor(t * fart) % bredd;
  for (let k = Math.floor((forskjut - KANT.v) / bredd); (k * bredd - forskjut) < BRED + KANT.h; k++) bildruta(b, k * bredd - forskjut, rad);
}
// Små stjärnor gnistrar i otakt: starka, svaga eller släckta en kort stund. Venus lyser stadigt.
// De har en egen klocka, så att de gnistrar även i menyn och efter en krasch. Vid minska rörelse lyser de stadigt.
function ritaStjarnor(stjarnor) {
  const platser = [[0, 0], ...STJARNKOPIOR], nu = performance.now() / 1000;
  stjarnor.forEach(s => {
    let alfa = 1;
    if (!s.venus && !lugnt) {
      const v = Math.sin(nu * Math.PI * 2 / s.takt + s.fas);
      alfa = v > 0.2 ? 1 : (v > -0.6 ? 0.45 : 0);
    }
    if (alfa === 0) return;
    x.globalAlpha = alfa; x.fillStyle = s.farg;
    platser.forEach(([dx, dy], i) => {
      if (i > 0 && s.venus) return;                 // Venus finns bara en gång
      const px = s.x + OX + dx, py = s.y + OY + dy;
      const inne = px >= 0 && px < BRED && py >= 0;
      if (!DATOR && i > 0 && inne) return;
      if (px >= -KANT.v && px < BRED + KANT.h && py >= -KANT.o) x.fillRect(px * LCELL, py * LCELL, LCELL, LCELL);
    });
  });
  x.globalAlpha = 1;
}
// Rita ett mönster ('#' = pixel) med övre vänstra hörnet i bildpixel (bx, by)
function ritaMonster(m, bx, by, farg) {
  x.fillStyle = farg;
  m.forEach((rad, ry) => { for (let rx = 0; rx < rad.length; rx++) if (rad[rx] === '#') x.fillRect((bx + rx) * LCELL, (by + ry) * LCELL, LCELL, LCELL); });
}
// Relativ ljushet (WCAG) för en färg som '#rrggbb'
function ljushet(f) {
  const k = [1, 3, 5].map(i => parseInt(f.substr(i, 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2];
}
let siffraFarg = RUTA.siffra;
const talBredd = s => [...s].reduce((b, c) => b + SIFFROR[c][0].length, 0) + s.length - 1;
function ritaTal(s, bx, by) {
  for (const c of s) { ritaMonster(SIFFROR[c], bx, by, siffraFarg); bx += SIFFROR[c][0].length + 1; }
}
// Kant runt ett mönster: pixlarna bredvid (inte snett), så att kanten blir smal
function kantMonster(m) {
  const h = m.length + 2, w = m[0].length + 2, ut = [];
  const fylld = (rx, ry) => ry >= 0 && ry < m.length && rx >= 0 && rx < m[0].length && m[ry][rx] === '#';
  for (let ry = -1; ry < h - 1; ry++) {
    let rad = '';
    for (let rx = -1; rx < w - 1; rx++) {
      rad += (!fylld(rx, ry) && (fylld(rx - 1, ry) || fylld(rx + 1, ry) || fylld(rx, ry - 1) || fylld(rx, ry + 1))) ? '#' : '.';
    }
    ut.push(rad);
  }
  return ut;
}
const KRONA_KANT = kantMonster(KRONA);
// Poäng, krona, rekord. Diskret: direkt på himlen uppe till vänster.
// Ruta: ram 1, luft 1, innehåll, luft 1, ram 1, överst i mitten. Växer med antalet siffror.
function ritaStarttext() {
  const { tw, py } = rubrikLage(), px = Math.round((BRED - tw) / 2);
  x.drawImage(starttext.c, px * LCELL, py * LCELL, starttext.w, starttext.h);
  ritaLoggaGlitter(px, py);
}
// MENY-knappen: under loggan på startskärmen, till höger på slutskärmen (stil.css)
let menyPlats = '';
function placeraMenyknapp(r, s, topp) {
  const y = elYta.getBoundingClientRect();
  // knappen har luft runt bilden: bildens överkant ska hamna på topp
  // (offsetTop påverkas inte av att bilden trycks ner 2 px när man trycker)
  const kn = elMenyknapp.getBoundingClientRect(), luft = elMenyknapp.querySelector('canvas').offsetTop;
  const left = Math.round(r.left - y.left + r.width * mittlinje() / BRED - kn.width / 2), top = Math.round(r.top - y.top + topp - luft);
  const nyckel = left + ':' + top;
  if (nyckel === menyPlats) return; menyPlats = nyckel;
  Object.assign(elMenyknapp.style, { left: left + 'px', top: top + 'px', right: 'auto', transform: 'none' });
}
function menyknappTillHoger() {
  if (!menyPlats) return; menyPlats = '';
  Object.assign(elMenyknapp.style, { left: '', top: '', right: '', transform: '' });
}
function ritaPoangruta() {
  const p = String(poang), r = String(rekord);
  const inre = talBredd(p) + 2 + KRONA[0].length + 2 + talBredd(r);
  let cx, cy;
  if (RUTA.bakgrund) {
    const w = inre + 4, h = 5 + 4;
    const bx = Math.round((BRED - w) / 2), by = RUTA.y;
    x.fillStyle = RUTA.ram; x.fillRect(bx * LCELL, by * LCELL, w * LCELL, h * LCELL);
    x.fillStyle = RUTA.bakgrund; x.fillRect((bx + 1) * LCELL, (by + 1) * LCELL, (w - 2) * LCELL, (h - 2) * LCELL);
    cx = bx + 2; cy = by + 2;
  } else {
    cx = BRED - RUTA.hoger - (inre + (RUTA.kant ? 2 : 0)); cy = RUTA.y;   // uppe till höger, växer åt vänster
  }
  const luft = RUTA.kant ? 3 : 2;        // kronans kant behöver en pixel extra luft på var sida
  ritaTal(p, cx, cy); cx += talBredd(p) + luft;
  const ky = cy + Math.floor((5 - KRONA.length) / 2);   // kronan i mitten av siffrornas höjd
  if (RUTA.kant) ritaMonster(KRONA_KANT, cx - 1, ky - 1, RUTA.kant);
  ritaMonster(KRONA, cx, ky, RUTA.krona); cx += KRONA[0].length + luft;
  ritaTal(r, cx, cy);
}
// Figurskärmen kan zoomas in så att ägarens 128x60-skiss fyller hela bilden även på datorn
// (FS_ZOOM = true). Ägaren tyckte att det blev för inzoomat, så den är avstängd.
const FS_ZOOM = false;
const fsZoom = () => FS_ZOOM && tillstand === 'figur' ? Math.min(BRED / FS.b, HOJD / FS.h) : 1;
// Skogen i bakgrunden (ägarens två träd 2026-12-25): man kommer nedanför trädgränsen. Från fran poäng kommer ett
// enstaka träd, och fram till full allt tätare, men aldrig tätt. lucka: avstånd mellan träden i logiska pixlar
// [minst, extra slump] vid fran och vid full. takt: träden rör sig så stor del av farten (de står längre bort).
// sjunk: så många bildpixlar ner i snön. dis: hur mycket de tonas mot himlen.
const SKOG = { fran: 300, full: 550, lucka: { fran: [1100, 600], full: [260, 420] }, 
  // två led: det bortre är blekare, rör sig långsammare och står djupare i snön, så att det ser mindre ut
  led: [{ takt: 0.09, sjunk: 6, dis: 0.6, tathet: 0.75 }, { takt: 0.15, sjunk: 2, dis: 0.22, tathet: 1 }] };
const skog = { trad: [], kvar: [0, 0], bilder: null };
async function laddaSkog() { skog.bilder = await Promise.all(['skog_liten', 'skog_stor'].map(n => ladda('bilder/skog/' + n + '.png'))); }
function nollaSkog() { skog.trad.length = 0; skog.kvar = [0, 0]; }
function uppdateraSkog(fart, dt) {
  SKOG.led.forEach((led, nr) => {
    const steg = fart * led.takt * dt;
    skog.trad.forEach(o => { if (o.led === nr) o.x -= steg; });
    if (poang < SKOG.fran || (skog.kvar[nr] -= steg) > 0) return;
    const k = Math.min(1, (poang - SKOG.fran) / (SKOG.full - SKOG.fran)), L = SKOG.lucka;
    skog.trad.push({ x: (BRED + KANT.h) * LCELL, led: nr, nr: Math.random() < 0.55 ? 0 : 1, spegel: Math.random() < 0.5 });   // hälften spegelvända
    skog.kvar[nr] = (L.fran[0] + (L.full[0] - L.fran[0]) * k + Math.random() * (L.fran[1] + (L.full[1] - L.fran[1]) * k)) / led.tathet;
  });
  skog.trad = skog.trad.filter(o => o.x > -(KANT.v + 40) * LCELL);
}
// Träden i bakgrundens ljus: färgerna gånger snöns (mörkare i skymning och natt) och lite mot himlens. Görs en gång per bakgrund.
function skogsBilder(sc) {
  if (sc.skog && sc.skogCell === cellDev) return sc.skog;
  const prov = document.createElement('canvas'); prov.width = prov.height = 1;
  const pg = prov.getContext('2d', { ...SRGB, willReadFrequently: true });
  const rgb = farg => { pg.fillStyle = farg; pg.fillRect(0, 0, 1, 1); return pg.getImageData(0, 0, 1, 1).data.slice(0, 3); };
  const sno = rgb(sc.sno), himmel = rgb(sc.rader[Math.min(sc.rader.length - 1, 30)]);
  sc.skog = SKOG.led.map(led => skog.bilder.map(b => {
    const c = document.createElement('canvas'); c.width = b.width; c.height = b.height;
    const g = c.getContext('2d', SRGB); g.drawImage(b, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), u = d.data;
    for (let i = 0; i < u.length; i += 4) for (let k = 0; k < 3; k++) u[i + k] = Math.round((u[i + k] * sno[k] / 255) * (1 - led.dis) + himmel[k] * led.dis);
    g.putImageData(d, 0, 0);
    return forstora([c]);
  }));
  sc.skogCell = cellDev;
  return sc.skog;
}
// Ritas före marken, så att backen täcker foten
function ritaSkog(sc) {
  if ((tillstand !== 'spel' && tillstand !== 'slut') || !skog.trad.length) return;
  const b = skogsBilder(sc);
  // Träden flyttas en skärmpunkt i taget, i sid- och höjdled samtidigt. Hela bildpixlar fick dem att hoppa uppåt i backen.
  const q = LCELL / cellDev, jamn = v => Math.round(v / q) * q;
  [...skog.trad].sort((p, r) => p.led - r.led).forEach(o => {      // bortre ledet först
    const t_ = b[o.led][o.nr], px = jamn(o.x);
    const py = jamn(markY(px + t_.w / 2) + SKOG.led[o.led].sjunk * LCELL - t_.h);
    if (!o.spegel) { x.drawImage(t_.c, px, py, t_.w, t_.h); return; }
    x.save(); x.translate(px + t_.w, py); x.scale(-1, 1); x.drawImage(t_.c, 0, 0, t_.w, t_.h); x.restore();
  });
}
function rita() {
  const z = fsZoom();
  if (z === 1) return ritaScen();
  x.save(); x.scale(z, z); x.translate(-fsX() * LCELL, -fsY() * LCELL);
  ritaScen();
  x.restore();
}
// Gubben, med den vita konturen runt hela figuren precis när en flinga fångats
function figurOchKontur(b, kontur, px, py, pose) {
  // efter en extra krasch blinkar figuren (halvt genomskinlig vid minska rörelse)
  if (kraschBlink > 0 && !lugnt && Math.floor(kraschBlink / KRASCHBLINK.takt) % 2) return;
  if (kraschBlink > 0 && lugnt) x.globalAlpha = 0.5;
  if (pose && flammaPa()) ritaFlamma(pose, px, py + b.h);
  if (konturSyns()) x.drawImage(kontur.c, px - LCELL, py - LCELL, kontur.w, kontur.h);
  x.drawImage(b.c, px, py, b.w, b.h);
  x.globalAlpha = 1;
}
function ritaScen() {
  x.imageSmoothingEnabled = false;
  const vk = -KANT.v * LCELL, hk = W + KANT.h * LCELL, ok = -KANT.o * LCELL, nk = H + KANT.n * LCELL;   // skärmens kanter
  // Klockan väljer bakgrund och var solen och månen står
  const h = timme(), sc = scener[dygnsdel(h).bakgrund];
  // Himlen rad för rad. På datorn förlängs den med översta och nedersta raden.
  for (let i = -KANT.o; i < HOJD + KANT.n; i++) {
    x.fillStyle = sc.rader[Math.max(0, Math.min(sc.rader.length - 1, i - OY))];
    x.fillRect(vk, i * LCELL, hk - vk, LCELL);
  }
  // Poängsiffrorna: mörklila på ljus himmel, vita på mörk (t.ex. natten)
  siffraFarg = RUTA.bakgrund ? RUTA.siffra : (ljushet(sc.rader[Math.max(0, Math.min(sc.rader.length - 1, RUTA.y + 2 - OY))]) < 0.3 ? '#ffffff' : RUTA.siffra);
  ritaStjarnor(sc.stjarnor);           // stjärnor och Venus
  const yta = bubbelYta();             // tom himmel runt pratbubblan
  if (yta) for (let i = yta.y0; i < yta.y1; i++) {
    fyll(yta.x0, i, yta.x1 - yta.x0, 1, sc.rader[Math.max(0, Math.min(sc.rader.length - 1, i - OY))]);
  }
  // Sol och måne i bågen, före bergen så att de går upp och ner bakom dem.
  // Bågen går över hela bredden; minuten avgör var, så rörelsen blir jämn.
  const { bage } = HIMLAKROPPAR;
  himmelRuta = null;
  const iBagen = (punkter, f, farg) => {
    const bx = Math.round(-10 - KANT.v + f * (BRED + KANT.v + KANT.h + 20));
    const by = Math.round(bage.botten - (bage.botten - bage.topp) * Math.sin(Math.PI * f)) + OY;
    // sticker den fram bakom pratbubblan göms hela, så att det inte blir en halv måne
    if (yta && punkter.some(p => bx + p.dx >= yta.x0 && bx + p.dx < yta.x1 && by + p.dy >= yta.y0 && by + p.dy < yta.y1)) return;
    const syns = punkter.filter(p => p.alfa === undefined || p.alfa > 0.3);   // utan solens svaga sken
    const xx = syns.map(p => bx + p.dx), yy = syns.map(p => by + p.dy);
    himmelRuta = { x0: Math.min(...xx), x1: Math.max(...xx) + 1, y0: Math.min(...yy), y1: Math.max(...yy) + 1 };
    punkter.forEach(p => {
      x.globalAlpha = p.alfa === undefined ? 1 : p.alfa; x.fillStyle = farg || p.farg;
      x.fillRect((bx + p.dx) * LCELL, (by + p.dy) * LCELL, LCELL, LCELL);
    });
    x.globalAlpha = 1;
  };
  const fMane = bagdel(h, HIMLAKROPPAR.mane), fSol = bagdel(h, HIMLAKROPPAR.sol);
  // På figurskärmen visas varken sol eller måne: de kunde stå bakom gubbens huvud och
  // sticka ut så att det såg ut som håret (A-S ljusa) var förskjutet.
  const himlakroppar = tillstand !== 'figur';
  if (himlakroppar && fMane >= 0) iBagen(maneForm, fMane);
  // solens färg från bilden som visas; saknar den en sol används dagbildens
  const solFarg = (sc.kropp && sc !== scener[HIMLAKROPPAR.maneBild] ? sc.kropp : scener[HIMLAKROPPAR.solBild].kropp || {}).karna;
  if (himlakroppar && fSol >= 0) iBagen(solForm, fSol, solFarg);
  // Bergen (står stilla när farten är 0)
  ritaBerg(sc.bergBak, OY, FART_BERG_BAK);
  ritaBerg(sc.bergFram, OY, FART_BERG_FRAM);
  ritaSkog(sc);
  // När det snöar blir himlen och bergen disiga
  if (snomangd > 0) {
    x.globalAlpha = SNOFALL.dis * snomangd; x.fillStyle = SNOFALL.disFarg;
    x.fillRect(vk, ok, hk - vk, nk - ok); x.globalAlpha = 1;
  }
  // Marken
  const kp = kant();
  x.fillStyle = sc.sno; x.beginPath(); x.moveTo(kp[0][0], kp[0][1]);   // snöns färg från ägarens bild
  kp.slice(1).forEach(p => x.lineTo(p[0], p[1]));
  x.lineTo(hk, nk); x.lineTo(vk, nk); x.closePath(); x.fill();
  x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = sc.kant; x.lineWidth = 3;
  x.beginPath(); x.moveTo(kp[0][0], kp[0][1]); kp.slice(1).forEach(p => x.lineTo(p[0], p[1])); x.stroke();
  if (BACKE !== 'trappa') {
    x.strokeStyle = sc.spar; x.lineWidth = 2;
    const sv = t * 45;
    // fler spår om skärmen fortsätter långt nedanför scenen (surfplatta)
    for (let n = 0; n < 3 + Math.ceil(KANT.n * LCELL / 20); n++) {
      const k = 18 + n * 20;
      x.setLineDash([22 + n * 8, 66]); x.lineDashOffset = sv * (1 + k / 70);
      x.beginPath(); x.moveTo(vk, markY(vk) + k); x.lineTo(hk, markY(hk) + k); x.stroke();
    }
    x.setLineDash([]);
  }
  if (tillstand === 'figur') { ritaSno(); ritaFigurskarm(); return; }
  // Hinder
  const kamX = kameraX();
  hinder.forEach(o => {
    const b = hinderbild(o), px = Math.round(o.x - kamX);
    // hinder att ducka för hänger strax över den duckande figuren (katten är lägre än gubbarna)
    const lyft = o.typ.ducka ? figur.duck.h + LCELL : 0;
    const py = Math.round(markY(o.x - kamX + b.w / 2) + 3 - b.h - lyft);
    if (o.typ.stang) { x.fillStyle = o.typ.stang.farg; x.fillRect(px + o.typ.stang.x * LCELL, ok, LCELL, py + 1 - ok); }
    x.drawImage(b.c, px, py, b.w, b.h);
  });
  ritaFlingor(kamX);
  ritaSkidspar(kamX);
  // Figuren
  const jy = hoppHojd();
  // I backen har figuren alltid skidor: sida när den åker, hopp i luften.
  // Under ett 360 visas fyra bilder lika länge: sida, bak, sida spegelvänd, fram.
  let pose = duckar() ? 'duck' : jt < 0 ? 'sida' : 'hopp', spegel = false;
  if (snurr >= 0 && jt - snurr < TID_SNURR) {
    const fjardedel = Math.floor((jt - snurr) / TID_SNURR * 4);
    pose = ['sidhopp', 'bak', 'sidhopp', 'hopp'][fjardedel];
    spegel = fjardedel === 2;
  }
  const iVolt = volt >= 0 && jt - volt < TID_VOLT;
  // Efter volten stannar figuren i sidoprofilen tills den landar (vänder sig inte framåt)
  if (volt >= 0) pose = 'sidhopp';
  const FX = XC - kamX;
  const f = figurBild(pose), fy = markY(FX) + 3;
  x.fillStyle = 'rgba(120,80,150,0.22)'; x.beginPath();
  x.ellipse(FX, fy + 2, Math.max(12, 30 - jy / 5), 3, VINKEL, 0, Math.PI * 2); x.fill();
  if (iVolt) {
    // Volt: färdiga bilder (byggVolt), en per steg och riktning. Mittpunkten ligger
    // på samma ställe i bilden som i den vanliga sidhopp-bilden, så figuren snurrar på stället.
    const steg = Math.min(VOLT_STEG - 1, Math.floor((jt - volt) / TID_VOLT * VOLT_STEG));
    const v = voltBilder[voltRiktning][steg], vb = voltBilder.info;
    const vx = Math.round(FX - figurMitt('sidhopp') + (vb.px - vb.n / 2) * LCELL);
    const vy = Math.round(fy - jy - f.h + (vb.py - vb.n / 2) * LCELL);
    if (flammaPa()) {                   // flamman följer med runt, i samma vinkel som skidorna
      x.save(); x.translate(vx + vb.n / 2 * LCELL, vy + vb.n / 2 * LCELL); x.rotate(voltRiktning * steg / VOLT_STEG * Math.PI * 2);
      ritaFlamma('sidhopp', -vb.px * LCELL, f.h - vb.py * LCELL); x.restore();
    }
    figurOchKontur(v, v.kontur, vx, vy);
  } else if ((pose === 'sida' || pose === 'duck') && VINKEL !== 0) {
    x.save(); x.translate(FX, fy - jy); x.rotate(VINKEL); x.imageSmoothingEnabled = true;
    figurOchKontur(f, figur[pose].kontur, -figurMitt(pose), -f.h, pose); x.restore();
  } else if (spegel) {
    // spegelvänd runt figurens mittlinje, så att den snurrar på stället
    x.save(); x.translate(FX, 0); x.scale(-1, 1);
    figurOchKontur(f, figur[pose].kontur, -figurMitt(pose), Math.round(fy - jy - f.h), pose); x.restore();
  } else {
    figurOchKontur(f, figur[pose].kontur, Math.round(FX - figurMitt(pose)), Math.round(fy - jy - f.h), pose);
  }
  ritaGnistor(kamX);
  if (tillstand === 'meny' && starttext) ritaStarttext();
  ritaSno();                            // snöflingorna framför allt utom poängen
  if (citatVisas()) ritaCitat();
  if (starttext && RAD[tillstand]) ritaUnderrubrik(RAD[tillstand], sc);
  if (konfetti.length) ritaKonfetti();  // konfettin regnar över texten
  ritaReplik(sc); ritaUpplast(); ritaHemtips();
  // mätaren och poängen sist, så att de ligger överst. Inte på startskärmen (ägaren)
  if (tillstand === 'spel' || tillstand === 'slut') { ritaMatare(); ritaPoangruta(); }
}
function slinga(ms) {
  const dt = Math.min(0.05, (ms - last) / 1000 || 0); last = ms;
  uppdatera(dt); musikEfterLaget(); uppdateraSkidljud(); uppdateraFangst(dt); uppdateraVader(dt); uppdateraKonfetti(dt); rita(); visaVrid(); visaMeny(); glittraForhand();
  requestAnimationFrame(slinga);
}
document.addEventListener('visibilitychange', () => { last = 0; });

// Visa "vrid telefonen" när spelaren vill åka eller åker, men telefonen står
// På telefon och surfplatta visas den alltid i stående läge (ägaren 2026-12-23). Åket pausas så länge.
function visaVrid() {
  const dold = ligger() || (DATOR && !vill && tillstand !== 'spel');
  if (elVrid.hidden !== dold) {
    elVrid.hidden = dold;
    // Stående i webbläsaren är det en vanlig sida som rullar, så att Safaris menyrad går att nå (ägaren).
    // Liggande är sidan låst igen.
    const rulla = !dold && !DATOR && !FRAN_HEMSKARMEN;
    document.documentElement.classList.toggle('rulla', rulla);
    window.scrollTo(0, 0);
    if (dold) { anpassa(); ritaKnappar(); }
    document.querySelector('meta[name="theme-color"]').content = dold ? '#1c2876' : VRIDFARGER[0];   // Safaris fält i sidans rosa
  }
  if (!dold) { ritaVridbakgrund(); glittraJul(); }
}
// Ett tryck på ROTERA TELEFONEN tar fram Safaris menyrad (ägaren). En sida kan inte visa raden själv, men Safari fäller ut den
// när en sida laddas, så sidan laddas om. Mitt i ett åk görs det bara om raden verkligen är hopfälld, för åket går förlorat:
// lagret är 100svh högt (skärmen med raden utfälld), så är fönstret högre än så är raden hopfälld.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
elVrid.addEventListener('click', () => {
  if (!document.documentElement.classList.contains('rulla')) return;
  if (tillstand === 'spel' && window.innerHeight - elVrid.offsetHeight < 8) return;
  location.reload();
});
// Bakgrunden till ROTERA TELEFONEN: en stor mörklila yta med en kort uttoning i raka ränder till sidans ljusrosa
// både uppåt och nedåt (ägaren), så att det inte blir någon kant mot Safaris fält. Första färgen = bakgrunden i stil.css.
const VRIDFARGER = ['#f3e2ed', '#ebd1ee', '#e3bfee', '#d6a5ec', '#c98bea', '#b26dd7', '#9a4fc4', '#8532aa', '#70148f', '#570a70', '#3e0051'];
const VRIDTON = 0.13;                  // andel av höjden som tonar ut, uppe och nere
let vridMatt = '';
function ritaVridbakgrund() {
  const c = document.getElementById('vridbakgrund'), bredd = elVrid.clientWidth, hojd = elVrid.clientHeight, matt = bredd + 'x' + hojd;
  if (matt === vridMatt || !bredd) return; vridMatt = matt;
  const n = VRIDFARGER.length - 1, rand = Math.max(4, Math.round(hojd * VRIDTON / n)), g = c.getContext('2d', SRGB);   // alla ränder är lika höga
  c.width = 1; c.height = hojd; c.style.width = bredd + 'px'; c.style.height = hojd + 'px';
  VRIDFARGER.forEach((f, i) => { g.fillStyle = f; g.fillRect(0, i * rand, 1, hojd - 2 * i * rand); });
}
// ROTERA TELEFONEN i ägarens pixelbokstäver, två rader. Storleken sätts i stil.css.
// Under julhelgen, 24–26 december efter enhetens klocka, står det GOD JUL överst (ägaren). ?datum=12-25 för att testa.
const DATUM = params.get('datum') || (d => d.getMonth() + 1 + '-' + d.getDate())(new Date());
const JULHELG = ['12-24', '12-25', '12-26'].includes(DATUM);
// Hälsningen glittrar som glittermössorna: några pixlar blixtrar till vitt i varje läge. Stilla vid minska rörelse.
let julPixlar = null, julLage = -1;
function julensPixlar(c) {
  const d = c.getContext('2d', SRGB).getImageData(0, 0, c.width, c.height).data, ut = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]) ut.push([i / 4 % c.width, Math.floor(i / 4 / c.width)]);
  return ut;
}
function glittraJul() {
  if (!JULHELG || !julPixlar || lugnt) return;
  const lage = Math.floor(performance.now() / (1000 / GLITTER.fps));
  if (lage === julLage) return; julLage = lage;
  const g = document.getElementById('vridjul').getContext('2d', SRGB);
  julPixlar.forEach(([px, py]) => {
    const r = Math.random(); g.fillStyle = r < 0.12 ? '#ffffff' : r < 0.3 ? '#fff0a8' : r < 0.4 ? '#ffb822' : '#ffd94a';
    g.fillRect(px, py, 1, 1);
  });
}
function ritaVridtext() {
  const jul = document.getElementById('vridjul');   // saknas om telefonen har en äldre index.html i minnet
  if (jul) { jul.hidden = !JULHELG; if (JULHELG) ritaVridrader('vridjul', ['GOD JUL!'], '#ffd94a'); julPixlar = julensPixlar(jul); }
  ritaVridrader('vridtext', ['ROTERA', 'TELEFONEN'], '#ffffff');
  const tips = document.getElementById('vridtips'); tips.hidden = !hemtips;
  if (hemtips) ritaVridrader('vridtips', ['SPARA PÅ HEMSKÄRMEN', 'FÖR FULLSKÄRM'], '#e3bfee');
}
function ritaVridrader(id, rader, farg) {
  const over = 3, c = document.getElementById(id), g = c.getContext('2d', SRGB), bredd = Math.max(...rader.map(textBredd));
  c.width = bredd; c.height = over + 5 + 10 * (rader.length - 1); g.fillStyle = farg;
  rader.forEach((s, i) => {
    let px = Math.floor((bredd - textBredd(s)) / 2);
    for (const ch of s) {
      if (ch === ' ') { px += MELLANSLAG; continue; }
      const t_ = GLYFER[ch], rad1 = (rad, ry) => { for (let rx = 0; rx < rad.length; rx++) if (rad[rx] === '#') g.fillRect(px + rx, over + i * 10 + ry, 1, 1); };
      if (t_.over) t_.over.forEach((rad, j) => rad1(rad, j - 1 - t_.over.length));
      t_.rader.forEach(rad1);
      px += t_.rader[0].length + 1;
    }
  });
}

let laddat = false;
anpassa(); ritaKnappar(); ritaVridtext(); visaVrid();
laddaAllt().then(() => {
  laddat = true; visaPoang(); byggMeny();
  elInfo.classList.add('tyst');       // texten ritas nu i pixlar; den här är kvar för skärmläsare
  elInfo.textContent = INFO_MENY;
  requestAnimationFrame(slinga);
  laddaEffekter(); valjMusik(); laddaSkidljud();
}).catch(e => { elInfo.classList.remove('tyst'); elInfo.textContent = 'Något gick fel: ' + e.message; });
