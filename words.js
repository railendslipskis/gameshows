// Vārdu paketes Alias un Mēmajam šovam (latviešu valodā).
// nsfw: 0 — ģimenei, 1 — pikanti (18+), 2 — pikanti ar rupjībām (18+)
const list = (s, sep = /\s*[,\n]\s*/) => [...new Set(s.split(sep).map((w) => w.trim()).filter(Boolean))];

// Alias vārdi glabājas atsevišķos failos words/alias/<id>.txt (vārdi atdalīti ar komatu vai jaunu rindu) — viegli papildināt
const fs = require('fs');
const path = require('path');
const ALIAS_PACKS = [
  { id: 'viegli', name: 'Viegli vārdi', nsfw: 0 },
  { id: 'videji', name: 'Vidēji vārdi', nsfw: 0 },
  { id: 'gruti', name: 'Grūti vārdi', nsfw: 0 },
  { id: 'latvija', name: 'Latvija', nsfw: 0 },
  { id: 'filmas', name: 'Filmas un seriāli', nsfw: 0 },
  { id: 'ballite', name: 'Ballīte', nsfw: 0 },
  { id: 'pikanti', name: 'Pikanti (18+)', nsfw: 1 },
  { id: 'rupji', name: 'Pikanti ar rupjībām (18+)', nsfw: 2 },
];
const ALIAS = ALIAS_PACKS.map((p) => {
  let words = [];
  try { words = list(fs.readFileSync(path.join(__dirname, 'words', 'alias', p.id + '.txt'), 'utf8')); } catch (e) { console.error('Alias paka', p.id, e.message); }
  return { ...p, words };
});

// Mēmais šovs: level = grūtība (punkti)
const MEM = [
  { id: 'dzivnieki', name: 'Dzīvnieki', level: 1, words: list(`
    kaķis, suns, zirgs, gailis, govs, cūka, zilonis, pērtiķis, ķengurs, žirafe, čūska, krokodils, pingvīns, zaķis, lācis, varde, pūce,
    gliemezis, tauriņš, bite, zivs, haizivs, krabis, flamingo, strauss, delfīns, vāvere, ezis, lauva, astoņkājis, sikspārnis, papagailis,
    gulbis, kamielis, nīlzirgs, tīģeris, bebrs, dzenis, slieka, skudra`) },
  { id: 'darbibas', name: 'Darbības', level: 1, words: list(`
    peldēt, braukt ar velosipēdu, slēpot, slidot, dejot tango, cept pankūkas, mazgāt traukus, gludināt, krāsot sienu, zāģēt koku,
    makšķerēt, spēlēt ģitāru, spēlēt klavieres, bungot, fotografēt, uzņemt pašbildi, kāpt kalnā, iet pa virvi, žonglēt, burvju triks,
    celt svarus, boksēt, spēlēt golfu, spēlēt boulingu, šaut ar loku, jāt ar zirgu, slaukt govi, adīt, šūt, mainīt riepu, ēst spageti,
    pūst balonu, nopūst sveces, atvērt šampanieti, zvanīt pa telefonu, rakstīt īsziņu, dziedāt karaoke, meditēt, šķaudīt, žāvāties,
    tīrīt zobus, nest smagu kasti, mazgāt logu, ravēt dobi, cept šašliku, celt telti, airēt laivu`) },
  { id: 'sports', name: 'Sports', level: 1, words: list(`
    futbols, hokejs, basketbols, teniss, golfs, bobslejs, kamaniņas, šķēpmešana, lodes grūšana, augstlēkšana, kārtslēkšana,
    sinhronā peldēšana, daiļslidošana, sumo, karatē, paukošana, regbijs, volejbols, galda teniss, badmintons, sērfošana, skrituļdēlis,
    motokross, Formula 1, šahs, svarcelšana, airēšana, biatlons, kērlings, boulings, šautriņas, jāšana`) },
  { id: 'profesijas', name: 'Profesijas', level: 2, words: list(`
    ārsts, zobārsts, pavārs, pilots, ugunsdzēsējs, policists, frizieris, diriģents, gleznotājs, fotogrāfs, astronauts, ķirurgs, mehāniķis,
    pastnieks, zvejnieks, kovbojs, burvis, klauns, balerīna, futbola tiesnesis, bārmenis, skolotājs, programmētājs, ziņu diktors,
    sinoptiķis, dīdžejs, modele, apsargs, santehniķis, celtnieks, mežsargs, kurpnieks, šoferis, stjuarte, bibliotekāre, glābējs`) },
  { id: 'filmas', name: 'Filmas un tēli', level: 2, words: list(`
    Titāniks, Harijs Poters, Zvaigžņu kari, Šreks, Karalis Lauva, Ledus sirds, Terminators, Matrikss, Juras laikmeta parks, Džeimss Bonds,
    Karību jūras pirāti, Betmens, Supermens, Zirnekļcilvēks, Mr. Bīns, Rokijs, Viens pats mājās, Mamma Mia, Barbija, Pelnrušķīte,
    Sniegbaltīte, Aladins, Minjoni, Kungfu panda, Nemo meklējumos, Pinokio, Sarkangalvīte, Tarzāns, Robins Huds, Drakula, Frankenšteins`) },
  { id: 'slaveni', name: 'Slaveni cilvēki', level: 3, words: list(`
    Maikls Džeksons, Elviss Preslijs, Čārlijs Čaplins, Einšteins, Napoleons, Kleopatra, Mocarts, Fredijs Merkūrijs, Usains Bolts,
    Kristiānu Ronaldu, Kristaps Porziņģis, Raimonds Pauls, Mona Liza, Salavecis, Lieldienu zaķis, Madonna, Tarzāns,
    Šerloks Holmss, Indiana Džonss, Mērija Popinsa, Mikipele, Bobs Mārlijs`) },
  { id: 'izteicieni', name: 'Izteicieni', level: 3, words: list(`
    Kas otram bedri rok, pats iekrīt; Ar vienu šāvienu divi zaķi; Kā pa sviestu; Pakārt degunu; Sēdēt uz diviem krēsliem; Kur suns aprakts;
    Bērt sāli brūcē; Rīts gudrāks par vakaru; Ne zivs, ne gaļa; Kā zivs ūdenī; Mest plinti krūmos; Turēt īkšķus; Pūst pīlītes;
    Vilkt garumā; Uzkāpt uz grābekļa; Tukša muca skaļi skan; Kāds tēvs, tāds dēls; Pa kluso; Ar kāju pa durvīm; Iet kā pa diedziņu;
    Pirkt kaķi maisā; Mest acis; Ēst kā vilks; Gulēt kā nosists; Kā sniegs uz galvas`, /\s*[;\n]\s*/) },
];

module.exports = { ALIAS, MEM };
