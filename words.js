// Vārdu paketes Alias un Mēmajam šovam (latviešu valodā).
// nsfw: 0 — ģimenei, 1 — pikanti (18+), 2 — pikanti ar rupjībām (18+)
const list = (s, sep = /\s*[,\n]\s*/) => [...new Set(s.split(sep).map((w) => w.trim()).filter(Boolean))];

const ALIAS = [
  { id: 'viegli', name: 'Viegli vārdi', nsfw: 0, words: list(`
    māja, suns, kaķis, ābols, auto, galds, krēsls, logs, durvis, saule, mēness, lietus, sniegs, koks, puķe, jūra, upe, ezers, kalns, mežs,
    ceļš, tilts, vilciens, lidmašīna, kuģis, velosipēds, autobuss, telefons, televizors, dators, grāmata, zīmulis, pildspalva, skola, skolotājs,
    ārsts, slimnīca, veikals, maize, piens, siers, desa, ola, kartupelis, burkāns, tomāts, gurķis, zemene, banāns, apelsīns, kafija, tēja,
    ūdens, sula, kūka, torte, saldējums, šokolāde, konfektes, dāvana, balons, svece, dziesma, deja, ģitāra, klavieres, bungas, futbols,
    basketbols, hokejs, slēpes, slidas, pludmale, saulesbrilles, cepure, šalle, cimdi, zābaki, kleita, bikses, krekls, jaka, lietussargs,
    gulta, spilvens, sega, vanna, duša, zobu birste, ziepes, spogulis, pulkstenis, atslēga, soma, maks, nauda, zvaigzne, mākonis, vējš,
    varavīksne, zibens, ziema, vasara, pavasaris, rudens, Ziemassvētki, Jāņi, Lieldienas, eglīte, sniegavīrs, Salavecis, rūķis, pūķis,
    princese, karalis, pils, bruņinieks, pirāts, robots, citplanētietis, raķete, makšķere, zivs, putns, vista, govs, cūka, zirgs, aita,
    zaķis, lapsa, vilks, lācis, ezis, vāvere, stārķis, žirafe, zilonis, lauva, pērtiķis, krokodils, pingvīns, delfīns, haizivs, tauriņš,
    bite, ods, zirneklis, sniegpārsla, lāsteka, kamanas, ragavas, vārti, sēta, dīķis, laiva, airis, enkurs, bāka, sala, tuksnesis, kaktuss`) },
  { id: 'videji', name: 'Vidēji vārdi', nsfw: 0, words: list(`
    ugunsdzēsējs, policists, frizieris, pavārs, pilots, stjuarte, mūrnieks, santehniķis, elektriķis, programmētājs, žurnālists, fotogrāfs,
    mākslinieks, aktieris, režisors, dziedātājs, dīdžejs, bārmenis, viesmīlis, ekskursija, atvaļinājums, viesnīca, lidosta, pase, muita,
    čemodāns, kempings, telts, ugunskurs, pikniks, grils, šašliks, pirts, pirts slota, boulings, karuselis, atrakciju parks, zoodārzs, muzejs,
    teātris, kino, koncerts, festivāls, kāzas, līgava, līgavainis, laulības gredzens, šūpoles, smilšu kaste, lelle, puzle, šahs, kārtis,
    kauliņi, loterija, kazino, banka, kredītkarte, alga, nodokļi, kaimiņš, vīramāte, krusttēvs, dvīņi, pusaudzis, pensionārs, mazbērns,
    kāpnes, lifts, pagrabs, bēniņi, balkons, siltumnīca, zāles pļāvējs, putekļu sūcējs, veļas mašīna, ledusskapis, mikroviļņu krāsns,
    tosteris, kafijas automāts, austiņas, viedtālrunis, pašbilde, sociālie tīkli, parole, datorvīruss, e-pasts, video zvans, influenceris,
    podkāsts, spēļu konsole, virtuālā realitāte, drons, elektroauto, navigācija, sastrēgums, luksofors, gājēju pāreja, stāvvieta,
    degvielas uzpilde, riepu maiņa, ātruma kamera, kontrolieris, tramvajs, trolejbuss, glābējs, ekskavators, celtnis, traktors, kombains,
    dzirnavas, bāka, akvārijs, terārijs, vecmāmiņa, mantojums, dzimšanas apliecība, autovadītāja tiesības, eksāmens, izlaidums, diploms`) },
  { id: 'gruti', name: 'Grūti vārdi', nsfw: 0, words: list(`
    demokrātija, inflācija, birokrātija, nostalģija, ironija, sarkasms, intuīcija, sirdsapziņa, iedvesma, kompromiss, prokrastinācija,
    perfekcionisms, introverts, ekstraverts, déjà vu, horoskops, meditācija, joga, veģetārietis, vegāns, glutēns, kalorijas, diēta,
    maratons, triatlons, olimpiāde, rekords, tiesnesis, pendele, ofsaids, papildlaiks, līdzjutējs, autogrāfs, paparaci, skandāls, baumas,
    preses konference, vēlēšanas, prezidents, ministrs, opozīcija, referendums, konstitūcija, advokāts, liecinieks, alibi, detektīvs,
    aizdomās turētais, laupīšana, cietums, globālā sasilšana, ilgtspēja, atkritumu šķirošana, saules paneļi, vēja ģenerators,
    kodolenerģija, gravitācija, evolūcija, dinozaurs, fosilija, arheologs, piramīda, mūmija, vikingi, renesanse, impērija, revolūcija,
    mākslīgais intelekts, kriptovalūta, algoritms, hipnoze, telepātija, paralēlā pasaule, laika mašīna, melnais caurums, eklipse,
    ziemeļblāzma, vulkāns, cunami, zemestrīce, viesuļvētra, mirāža, eho, hologramma, placebo, vakcīna, imunitāte, alerģija, bezmiegs`) },
  { id: 'latvija', name: 'Latvija', nsfw: 0, words: list(`
    Brīvības piemineklis, Laimas pulkstenis, Melnais balzams, rupjmaize, pelēkie zirņi ar speķi, Jāņu siers, sklandrausis, kartupeļu pankūkas,
    aukstā zupa, kvass, Dziesmu svētki, Līgo, papardes zieds, ozollapu vainags, Lāčplēsis, Spīdola, Kurbads, Rundāles pils, Turaidas pils,
    Sigulda, Jūrmala, Liepāja, Ventspils, Daugavpils, Cēsis, Kuldīga, Ventas rumba, Gauja, Daugava, Vecrīga, Centrāltirgus, Rīgas Doms,
    Pēterbaznīca, Televīzijas tornis, Mežaparks, Raimonds Pauls, Prāta Vētra, Krišjānis Barons, dainas, Baltijas ceļš, 18. novembris,
    4. maijs, Lāčplēša diena, Mārtiņdiena, Meteņi, Ziemassvētku tirdziņš, basketbola izlase, hokeja izlase, Ķemeru purvs, Gaiziņkalns,
    kokle, Saeima, Kristaps Porziņģis, Imants Ziedonis, Rīgas Kinostudija, Emīla nedarbi, Limuzīns Jāņu nakts krāsā, Straume, airBaltic`) },
  { id: 'filmas', name: 'Filmas un seriāli', nsfw: 0, words: list(`
    Titāniks, Harijs Poters, Zvaigžņu kari, Gredzenu pavēlnieks, Šreks, Karalis Lauva, Ledus sirds, Terminators, Matrikss, Juras laikmeta parks,
    Džeimss Bonds, Indiana Džonss, Karību jūras pirāti, Avatars, Atriebēji, Betmens, Supermens, Zirnekļcilvēks, Simpsoni, Draugi, Troņu spēle,
    Dīvainās lietas, Kalmāru spēle, Mr. Bīns, Rokijs, Krusttēvs, Viens pats mājās, Mamma Mia, Barbija, Ledus laikmets, Rotaļlietu stāsts,
    Pelnrušķīte, Sniegbaltīte, Aladins, Mazā nāriņa, Minjoni, Kungfu panda, Madagaskara, Nemo meklējumos, Atpakaļ uz nākotni, Forests Gamps,
    Džokers, Spoku mednieki, Rozā pantera, Mumins, Pepa cūka, Teletūbiji, Smurfi, Toms un Džerijs, Bobs Būvnieks`) },
  { id: 'ballite', name: 'Ballīte', nsfw: 0, words: list(`
    karaoke, dzimšanas dienas kūka, konfeti, uguņošana, šampanietis, tosts, deju grīda, diskobumba, dāvanu karte, pārsteiguma ballīte,
    kostīmu ballīte, maska, hēlija baloni, piņata, picas piegāde, uzkodas, čipsi, kokteilis, salmiņš, ledus kubiņi, galda spēles, viktorīna,
    fotostūrītis, apsveikums, svinīgā runa, Lai dzīvo, sveču nopūšana, vēlēšanās, ballīšu karalis, kaimiņš sūdzas, pēdējais autobuss,
    taksometrs, rīta kafija, aizmigt uz dīvāna, deju konkurss, limbo, polonēze, dziesmu duelis, ballītes playlist, dzimšanas dienas cepure`) },
  { id: 'pikanti', name: 'Pikanti (18+)', nsfw: 1, words: list(`
    flirts, pirmais skūpsts, randiņš, aklais randiņš, Tinder, vienas nakts sakars, eksis, greizsirdība, kaislība, romantiskas vakariņas,
    masāža, burbuļvanna, apakšveļa, mežģīnes, striptīzs, striptīzklubs, stieņa deja, vecpuišu ballīte, vecmeitu ballīte, medusmēnesis,
    pohmelis, pēdējais šots, tekila, kauns no rīta, aizmirsts telefons taksī, slepena dēka, sānsolis, pikapa frāze, šķelmīgs skatiens,
    valentīndiena, kaisles zīme uz kakla, gultas brokastis, pidžamu ballīte, peldēšanās kailam, nūdistu pludmale, bikini, tetovējums,
    pīrsings, kāzu nakts, prezervatīvs, Kamasutra, erotiskā filma, sarkano lukturu kvartāls, rokudzelži, pūkainas rokudzelži, glāsts,
    čuksts ausī, saldais vārdiņš, zīmīte ar telefona numuru, nakts klubs, apsargs pie durvīm, viens kokteilis par daudz, deja uz galda,
    gaisa skūpsts, mīlas vēstule, mīlas trīsstūris, randiņš ar kolēģi, pirts ar slotu divatā, skūpsts zem āmuļa, karstā vanna, šampanietis vannā`) },
  { id: 'rupji', name: 'Pikanti ar rupjībām (18+)', nsfw: 2, words: list(`
    pakaļa, dirsa, sūds, pimpis, pupi, krūšturis, stringi, orgasms, vibrators, seksa rotaļlieta, vidējais pirksts, pirdiens, atraugas,
    vemšana pēc ballītes, piedzēries kā zeķe, ātrais numuriņš, trijatā, rīta sekss, skaļi kaimiņi aiz sienas, erotisks sapnis, kails selfijs,
    pornozvaigzne, Viagra, pagulēt kopā, gultas varonis, sekss mašīnā, sekss dušā, kāju masāža ar turpinājumu, bezkaunīgs kompliments,
    paģiras no elles, iedzert uz brāļiem, skūpstīties ar mēli, nepiedienīgs žests, peldkostīms nokrīt, nokrituši bikses, nokost lūpu,
    ložņāt pa naktīm, mest acis uz kaimiņieni, sūdīga diena, zaudēt bikses kārtīs, striptīza kārtis, pliks pirtī, uz ceļiem, pēriens`) },
];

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
