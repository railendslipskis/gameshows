// 🎨 Tonis — mājienu ideju vārdnīca: lieta/parādība + tās tipiskā krāsa.
// Skaidrotājs redz idejas, kuru krāsa ir vistuvāk viņa izvēlētajam tonim. Krāsu nosaukumi šeit nav (tie mājienos aizliegti).
(function (root) {
  const IDEAS = [
    // ---- Sarkanie ----
    ['Tomāts', '#e0301e'], ['Ķirsis', '#9b111e'], ['Zemene', '#d53032'], ['Avene', '#e30b5c'], ['Asinis', '#8a0303'], ['Rubīns', '#9b111e'],
    ['Vīns', '#722f37'], ['Biete', '#7a1f3d'], ['Dzērvene', '#c0153a'], ['Brūklene', '#b3132f'], ['Paprika', '#d7261e'], ['Čili', '#c21807'],
    ['Magone', '#e03c31'], ['Mārīte', '#d1001f'], ['Lava', '#cf1020'], ['Lūpukrāsa', '#c41e3a'], ['Vēzis', '#c8381b'], ['Krabis', '#e14d2a'],
    ['Ievārījums', '#a2273b'], ['Granātābols', '#c0392b'], ['Arbūzs', '#fc6c85'], ['Greipfrūts', '#fd5956'], ['Koraļļi', '#ff7f50'], ['Tulpe', '#ff4f5e'],
    // ---- Rozīgie ----
    ['Flamingo', '#fc8eac'], ['Peonija', '#e8789c'], ['Cūciņa', '#f4a3b4'], ['Zefīrs', '#fadadd'], ['Marcipāns', '#f2d4c2'], ['Orhideja', '#da70d6'],
    ['Ziedlapiņa', '#f7c6d3'], ['Garneles', '#f4a383'], ['Roze', '#e6406b'], ['Zemeņu jogurts', '#f7b2c4'], ['Kokvilnas konfekte', '#ffbcd9'],
    ['Ķiršu ziedi', '#f6c6d0'], ['Ābeļu ziedi', '#f9dde3'], ['Košļene', '#ff85c0'], ['Konfekte', '#ff69b4'], ['Barbija', '#e0218a'], ['Pūderis', '#f5d5d8'],
    // ---- Oranžie un brūnie ----
    ['Apelsīns', '#ff8c1a'], ['Mandarīns', '#f28500'], ['Burkāns', '#ed9121'], ['Ķirbis', '#ff7518'], ['Lapsa', '#c9602a'], ['Rūsa', '#b7410e'],
    ['Ķieģelis', '#a3442e'], ['Lasis', '#fa8072'], ['Aprikoze', '#fbceb1'], ['Persiks', '#ffcba4'], ['Smiltsērkšķis', '#f6a21e'], ['Dzintars', '#ffbf00'],
    ['Medus', '#eba937'], ['Karamele', '#c68e3f'], ['Cepums', '#d9a066'], ['Kanēlis', '#a0522d'], ['Kafija', '#6f4e37'], ['Šokolāde', '#4b2c20'],
    ['Kakao', '#5c3a21'], ['Rieksts', '#8b5a2b'], ['Lācis', '#6b4423'], ['Augsne', '#4a3426'], ['Kartupelis', '#c8a165'], ['Ugunskurs', '#e25822'],
    ['Liesma', '#ff6a00'], ['Bronza', '#cd7f32'], ['Varš', '#b87333'], ['Mango', '#ffb347'], ['Saulriets', '#f28c51'], ['Rudens lapa', '#c2571a'],
    ['Vecs ķieģelis', '#8f3b2b'], ['Sarūsējusi dzelzs', '#8b3a1a'], ['Latte', '#c9a27e'], ['Karstā šokolāde', '#4b2a1d'], ['Apelsīnu sula', '#ffa62b'],
    ['Tomātu zupa', '#c8341f'], ['Kvēlojošas ogles', '#b22222'], ['Lāča ķepa', '#5a3d2b'], ['Āda', '#e8b796'], ['Maize', '#d2a265'], ['Kruasāns', '#e0a75e'],
    ['Pankūka', '#e6b873'], ['Piparkūka', '#a0612b'], ['Mežrozīte', '#e65c3c'], ['Tīģeris', '#e67e22'], ['Taksometrs', '#f7b500'], ['Cepti sīpoli', '#b5651d'],
    // ---- Dzeltenie ----
    ['Citrons', '#fff44f'], ['Banāns', '#ffe135'], ['Saulespuķe', '#ffc512'], ['Saule', '#ffd700'], ['Kukurūza', '#fbec5d'], ['Siers', '#ffd34e'],
    ['Pienene', '#f9d71c'], ['Sviests', '#fef3a0'], ['Vaniļa', '#f3e5ab'], ['Kanārijputniņš', '#ffef00'], ['Zelts', '#d4af37'], ['Smiltis', '#e2ca76'],
    ['Kāpas', '#e8d9a8'], ['Salmi', '#e4d96f'], ['Sinepes', '#e1ad01'], ['Kurkuma', '#e8a317'], ['Vecs zelts', '#b8902a'], ['Nogatavojies banāns', '#f0c419'],
    ['Citronu krēms', '#fbf3b0'], ['Vaniļas saldējums', '#f6ecc8'], ['Krējums', '#fffdd0'], ['Pilnmēness', '#f4f1c9'], ['Pīlēns', '#ffde4d'], ['Bite', '#f2b705'],
    ['Ananāss', '#f9d84a'], ['Šampanietis', '#f7e7b4'], ['Rapsis', '#f5d000'], ['Medus kāre', '#d9a520'],
    // ---- Dzeltenzaļie un zaļie ----
    ['Laims', '#bfff00'], ['Ābols', '#8db600'], ['Kivi', '#9ac434'], ['Olīva', '#808000'], ['Pistācija', '#93c572'], ['Sparģelis', '#87a96b'],
    ['Gurķis', '#4c8c2b'], ['Avokado', '#568203'], ['Purvs', '#5b5a2d'], ['Sūna', '#8a9a5b'], ['Skābene', '#6b8e23'], ['Zāle', '#4caf50'],
    ['Lapa', '#3a7d1e'], ['Egle', '#2e5e3e'], ['Priede', '#2b5233'], ['Mežs', '#1b4d2b'], ['Kaktuss', '#5b8c5a'], ['Pētersīļi', '#3a8a2a'],
    ['Dilles', '#6f9a3b'], ['Krokodils', '#4a5d23'], ['Varde', '#5ea33a'], ['Piparmētra', '#7fe0a8'], ['Smaragds', '#50c878'], ['Nefrīts', '#00a86b'],
    ['Spināti', '#2e5d1f'], ['Brokolis', '#4b7a2a'], ['Zirņi', '#8cbf5a'], ['Olīvas', '#5a5a1e'], ['Pavasara zāle', '#7ccf3c'], ['Jauna lapa', '#a3d955'],
    ['Purva sūna', '#6b7340'], ['Kamuflāža', '#4b5320'], ['Olīveļļa', '#b5b35c'], ['Skābs ābols', '#9acd32'], ['Ziemeļblāzma', '#4be3a1'],
    ['Egļu skujas', '#2d4f36'], ['Dziļš mežs', '#123d26'], ['Mētras saldējums', '#c7f0d8'], ['Pistāciju saldējums', '#c5e3b0'], ['Biljarda galds', '#0a6c3f'],
    ['Pudeles stikls', '#1f5c4f'], ['Aļģes', '#4a7a3a'], ['Ķirzaka', '#7cb342'], ['Tenisa bumbiņa', '#ccff00'], ['Neona vests', '#d4ff1f'], ['Brūkleņu lapa', '#3d5c2a'],
    ['Golfa laukums', '#3f9b0b'], ['Futbola laukums', '#3c8d2f'], ['Vītols', '#8fb35a'], ['Bambuss', '#7c9a3f'], ['Rasa', '#b5e5a0'], ['Ledus tēja', '#c9d98f'],
    // ---- Tirkīzie un zilganie ----
    ['Jūra', '#006994'], ['Okeāns', '#015571'], ['Lagūna', '#3fb6c1'], ['Akvamarīns', '#7fffd4'], ['Ledus', '#c8eef5'], ['Ledājs', '#a5dde8'],
    ['Pāvs', '#006a6a'], ['Baseins', '#4fc3d9'], ['Debesis', '#87ceeb'], ['Mākonis', '#dbe4ea'], ['Jūras putas', '#c8f2e8'], ['Kalnu ezers', '#2f8f9d'],
    ['Tropu jūra', '#1fc2c2'], ['Baseina ūdens', '#6ad1e3'], ['Dziļa jūra', '#0b3a53'], ['Pāva spalva', '#00585a'], ['Ledus kristāls', '#dff4fb'],
    ['Migla', '#d8dde6'], ['Ziemas rīts', '#c9d8e8'], ['Vētras mākonis', '#4f5b66'], ['Kolibri', '#1aa39a'], ['Patinēts varš', '#43b3ae'],
    ['Delfīns', '#5d8aa8'], ['Lietus', '#8fa8b5'], ['Ūdenskritums', '#9fe2e8'], ['Piparmētru konfekte', '#a8f0e0'], ['Akvārijs', '#2bb5b8'],
    // ---- Zilie ----
    ['Džinsi', '#3b5b8c'], ['Sapfīrs', '#0f52ba'], ['Kobalts', '#0047ab'], ['Tinte', '#1c2a5a'], ['Nakts', '#0c1445'], ['Kosmoss', '#1b1f3b'],
    ['Jūrnieks', '#1f3a68'], ['Rudzupuķe', '#6495ed'], ['Neaizmirstule', '#8fb8ff'], ['Hortenzija', '#9fb8f0'], ['Nakts debesis', '#0b1d3a'],
    ['Zvaigžņota nakts', '#1b2a5a'], ['Ultramarīns', '#3f00ff'], ['Mellene', '#464196'], ['Policija', '#1e3f8a'], ['Smurfs', '#3d8bff'],
    ['Zīdaiņa zeķes', '#cfe2ff'], ['Gāzes liesma', '#3366ff'], ['Lini', '#8ea6ef'], ['Sniega ēna', '#bcc8f0'], ['Elektrība', '#2e6bff'],
    ['Lapis lazulī', '#26619c'], ['Vakars', '#2c3e7a'], ['Pērle', '#eef0f5'], ['Porcelāns', '#e6ebf5'], ['Avots', '#5aa9e6'],
    // ---- Violetie un lillā ----
    ['Lavanda', '#b57edc'], ['Ceriņi', '#c8a2c8'], ['Baklažāns', '#3e2147'], ['Ametists', '#9966cc'], ['Vīnogas', '#6f2da8'], ['Plūme', '#8e4585'],
    ['Vijolīte', '#7f00ff'], ['Īriss', '#5a4fcf'], ['Glicīnija', '#c9a0dc'], ['Vizbulīte', '#b9a6e8'], ['Kazenes', '#4c2340'], ['Upenes', '#3b1c32'],
    ['Lavandas lauks', '#9c7bd1'], ['Ceriņu krūms', '#b896c9'], ['Melleņu jogurts', '#a58bd1'], ['Plūmju ievārījums', '#5d2340'], ['Vīna traips', '#6b1d2b'],
    ['Rozīnes', '#4a2b3a'], ['Biešu zupa', '#8b1c3a'], ['Dzērveņu sula', '#a8122b'], ['Ķēniņa mantija', '#6a1b9a'], ['Burvis', '#5b2c83'],
    ['Krēslas debesis', '#5b4b8a'], ['Lillija', '#f0e1f5'], ['Ziepju burbulis', '#e8d5f5'], ['Pūķis', '#7b3fbf'],
    ['Bugenvileja', '#b815bd'], ['Miglājs', '#940e98'], ['Virši', '#a64ca6'], ['Ehinācija', '#b01190'], ['Vienradzis', '#cb18d0'], ['Malva', '#c314a0'],
    ['Melleņu sula', '#37057c'], ['Kosmosa dzīles', '#280688'], ['Nakts klubs', '#3b0dbb'], ['Pildspalva', '#120baf'], ['Kobalta stikls', '#170fcb'],
    ['Okeāna dzīles', '#0d0794'], ['Aveņu sula', '#b61176'], ['Ķiršu sula', '#a30d69'], ['Hiacinte', '#8658fa'], ['Krokuss', '#9a6cf0'], ['Pūķa auglis', '#fa74fc'],
    ['Lāzers', '#29f563'], ['Slaims', '#6afe84'], ['Marķieris', '#e8ff3a'], ['Galaktika', '#430893'], ['Naktstauriņš', '#42046f'],
    ['Disko', '#c13cff'], ['Neona zīme', '#ff2bd6'], ['Gurķu salāti', '#7fb069'],
  ];
  const api = { IDEAS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Ideas = api;
})(typeof window !== 'undefined' ? window : globalThis);
