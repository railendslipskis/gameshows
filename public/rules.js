// Visu spēļu noteikumi vienā vietā (lapa /noteikumi.html?spele=<id>).
window.RULES = {
  jeopardy: {
    name: 'Viktorīna', icon: '🧠', meta: '2–30 spēlētāji · individuāli vai komandās · ar vai bez vadītāja · 20–40 min',
    intro: 'Uz TV ir laukums ar kategorijām un vērtībām. Jo lielāka vērtība, jo grūtāks jautājums. Kurš pirmais nospiež pogu telefonā — tas atbild.',
    sections: [
      ['Gaita', [
        'Spēlētājs, kuram ir kontrole, izvēlas kategoriju un vērtību.',
        'Jautājums parādās uz TV. Pēc īsa brīža telefonos atveras <b>poga</b> — kurš pirmais nospiež, tas atbild skaļi.',
        'Pareizi → <b>+vērtība</b> un kontrole pār nākamo izvēli. Nepareizi → <b>−vērtība</b>, un pārējie var mēģināt vēlreiz.',
        'Ja nospiedi pogu pirms tās atvēršanas — nekas nenotiek, tāpēc gaidi signālu.',
      ]],
      ['Komandu režīms', [
        'Vadītājs lobijā var ieslēgt <b>👥 Komandās</b>. Pievienojoties telefonā izvēlies komandu (lobijā to vēl var mainīt).',
        'Punkti pieder <b>visai komandai</b>. Pogu drīkst spiest jebkurš komandas biedrs — kurš pirmais nospieda, tas atbild komandas vārdā.',
        'Nepareiza atbilde bloķē <b>visu komandu</b> uz šo jautājumu — tad iespēja pārējām komandām.',
        'Divkāršajā likmē un finālā komanda vienojas: likmi un atbildi var ievadīt jebkurš biedrs, skaitās pēdējā iesniegtā.',
      ]],
      ['Bez vadītāja', [
        'Ja vadītāja nav, lobijā jebkurš spēlētājs telefonā ieslēdz <b>🤖 Spēlēt bez vadītāja</b> un, kad visi klāt, spiež <b>Sākt spēli</b>. Te var ieslēgt arī komandas.',
        'Kam ir kontrole, tas izvēlas jautājumu, pieskaroties vērtībai savā telefonā. Ja 30 sekundēs neviens neizvēlas, jautājumu izvēlas dators.',
        'Kurš pirmais nospiež pogu, tas <b>ieraksta atbildi telefonā</b>. Dators to pārbauda un piedod drukas kļūdas, garumzīmes un galotnes.',
        'Ja atbilde ir apšaubāma (piem., tikai daļa no vārda), pārējie redz pareizo atbildi un <b>nobalso</b> 👍/👎. Ja balsojums noraida atbildi, jautājums beidzas, jo pareizā atbilde jau redzēta.',
        'Pēc atbildes spēle pati pāriet uz laukumu, 2. raundu, finālu un beigām. Beigās var spiest <b>🔁 Spēlēt vēlreiz</b>.',
      ]],
      ['Divkāršā likme', [
        'Daži lauciņi slēpj <b>divkāršo likmi</b>. Uz to atbild tikai izvēlētājs, bet vispirms viņš izvēlas, cik punktu likt uz spēles.',
        'Drīkst likt līdz savam punktu skaitam (vai līdz lielākajai laukuma vērtībai, ja punktu ir mazāk).',
      ]],
      ['2. raunds (ja ir)', [
        'Ja jautājumu komplektā ir otrais raunds, vadītājs to sāk ar pogu — uz laukuma parādās jaunas kategorijas ar <b>dubultām vērtībām</b> (200–1000).',
        'Pirmo izvēli 2. raundā iegūst spēlētājs ar vismazāk punktiem — iespēja panākt pārējos!',
      ]],
      ['Fināls', [
        'Finālā piedalās visi ar pozitīvu punktu skaitu. Vispirms redzama tikai kategorija — katrs slepeni telefonā ievada likmi.',
        'Tad parādās jautājums, un katrs ieraksta atbildi telefonā. Pareizi → +likme, nepareizi → −likme.',
      ]],
    ],
    tips: ['Ātrums ir svarīgs, bet nepareiza atbilde maksā punktus — spied tikai tad, ja zini!', 'Finālā līderim der likt tik, lai otrās vietas ieņēmējs viņu nevarētu apsteigt.'],
    awards: 'Gudrinieks, Ātrākie pirksti (vidējais reakcijas laiks), Lielākais lēciens, Precizitāte, Atgriešanās no mīnusiem, Drosminieks.',
  },
  dziesmas: {
    name: 'Uzmini dziesmu', icon: '🎵', meta: '2–20 spēlētāji · komandās vai individuāli · 20–40 min',
    intro: 'Dziesma skan arvien garākos fragmentos. Jo ātrāk uzmini nosaukumu un izpildītāju, jo vairāk punktu.',
    sections: [
      ['Gaita', [
        'Uz TV atskan pirmais fragments (dažas sekundes). Ja zini — spied pogu telefonā.',
        'Kura komanda (vai spēlētājs) nospiež pirmā, tā telefonā ieraksta <b>nosaukumu</b> un <b>izpildītāju</b>.',
        'Vadītājs novērtē: par nosaukumu — pilni fragmenta punkti, par izpildītāju — puse.',
        'Ja uzminēta tikai daļa, pārējie var mēģināt uzminēt atlikušo. Katrā fragmentā ir ierobežots mēģinājumu skaits.',
        'Ja neviens neuzmin, skan nākamais, garāks fragments — bet par to ir mazāk punktu.',
      ]],
      ['Punkti', [
        'Pirmais fragments dod visvairāk punktu, katrs nākamais — mazāk. Precīzas vērtības redzamas uz TV.',
        'Pareizrakstība nav jāievēro perfekti — sistēma iesaka vadītājam, vai atbilde ir pietiekami tuvu.',
      ]],
      ['Režīmi (ja vadītājs ieslēdz)', [
        '<b>🗓️ Uzmini gadu</b>: pēc katras dziesmas visi telefonā min tās izdošanas gadu. Precīzi → <b>+300</b>, ±2 gadi → <b>+150</b>, ±5 gadi → <b>+50</b>. Komandā skaitās pēdējais iesūtītais minējums.',
        '<b>🕰️ Desmitgades / kategorijas</b>: vadītājs var atlasīt tikai, piem., 80. un 90. gadu dziesmas vai kādu kategoriju (piem. „Latviešu”).',
      ]],
    ],
    tips: ['Ja zini tikai izpildītāju — arī tas dod punktus!', 'Nesteidzies spiest, ja nezini: pēc kļūdas tava komanda šajā fragmentā vairs nevar minēt.'],
    awards: 'Muzikālā enciklopēdija, No pirmajām notīm, Ātrākā poga, Izpildītāju eksperts, Laika mašīna (gadu minēšana), Drosmīgākais minētājs un vakara dziesma, kuru neviens neuzminēja.',
  },
  alias: {
    name: 'Alias', icon: '🗣️', meta: '4–20 spēlētāji · komandās · 30–60 min',
    intro: 'Skaidro vārdus savai komandai, nesakot pašu vārdu. Katrs uzminētais vārds pavirza komandas figūriņu pa laukumu.',
    sections: [
      ['Gaita', [
        'Komandas skaidro pēc kārtas. Skaidrotājs mainās — telefonā viņš redz vārdu.',
        'Skaidrotājam ir ierobežots laiks (parasti 60 s). Uzminēts → <b>✓</b>, grūts → <b>izlaist</b>.',
        'Nedrīkst teikt pašu vārdu, tā daļas vai tulkojumu citā valodā.',
        'Pēc kārtas vadītājs pārskata vārdus, un figūriņa pavirzās: +1 par katru uzminēto, −1 par izlaisto (ja ieslēgts sods).',
      ]],
      ['Pēdējais vārds', [
        'Kad laiks beidzas, pēdējo vārdu drīkst minēt <b>visas</b> komandas. Punktu saņem tā, kura uzmin pirmā.',
      ]],
      ['Īpašie lauciņi', [
        '⚡ <b>Ātrā kārta</b> — tikai 30 sekundes.',
        '🤐 <b>Tikai žesti</b> — skaidrot drīkst tikai ar žestiem.',
        '✏️ <b>Zīmē</b> — skaidrot drīkst tikai zīmējot.',
        '🔄 <b>Visi pret visiem</b> — minēt drīkst visi, punktu saņem uzminētāju komanda.',
        '✖2 <b>Dubulti punkti</b> — katrs uzminētais vārds +2.',
      ]],
      ['Uzvara', ['Uzvar komanda, kuras figūriņa pirmā sasniedz finišu.']],
    ],
    tips: ['Izmanto pretstatus, asociācijas un „tas, ko dara ar…”.', 'Neiestrēgsti — izlaists vārds maksā mazāk nekā pazaudēts laiks.'],
    awards: 'Labākais skaidrotājs, Rekordkārta, Ātrākā mēle (vārdi minūtē), Precizitāte, Izlaišanas karalis.',
  },
  memais: {
    name: 'Mēmais šovs', icon: '🎭', meta: '4–20 spēlētāji · komandās · 20–45 min',
    intro: 'Aktieris telefonā redz vārdu un rāda to bez vārdiem. Komanda min.',
    sections: [
      ['Klasiskais režīms', [
        'Komandas rāda pēc kārtas. Aktieris telefonā redz vārdu un tā grūtības līmeni.',
        'Uz TV redzama kategorija un grūtība — tas palīdz minētājiem.',
        'Grūtāki vārdi dod vairāk punktu (1–3).',
      ]],
      ['Trīs raundi', [
        'Visa spēle notiek ar <b>vienu vārdu kaudzi</b>, kas tiek izspēlēta trīs reizes:',
        '1) skaidro ar vārdiem (nesakot pašu vārdu); 2) drīkst pateikt tikai <b>vienu</b> vārdu; 3) tikai rāda — bez vārdiem.',
        'Tā kā vārdi atkārtojas, katrs raunds kļūst grūtāks, bet arī smieklīgāks.',
      ]],
      ['Duelis', [
        'Divu komandu aktieri rāda <b>vienu un to pašu</b> vārdu vienlaikus. Punktu saņem komanda, kura uzmin pirmā.',
      ]],
      ['Aizliegts', ['Runāt, čukstēt, rādīt burtus vai norādīt uz priekšmetiem telpā (ja vien tas nav daļa no žesta).']],
    ],
    tips: ['Vispirms parādi kategoriju (filma, darbība…), tad detaļas.', 'Sadali garu vārdu daļās un parādi, cik daļu būs.'],
    awards: 'Mīmikas meistars, Rekordkārta, Zibens žesti (vārdi minūtē), Bez kļūdām, Kautrīgākais aktieris.',
  },
  tonis: {
    name: 'Tonis', icon: '🎨', meta: '2–20 spēlētāji · individuāli · 15–40 min',
    intro: 'Uz TV ir palete ar 480 toņiem. Viens dod mājienu, pārējie cenšas atrast tieši to krāsu.',
    sections: [
      ['Klasiskais režīms', [
        'Skaidrotājs telefonā izvēlas vienu no 4 krāsām un dod <b>viena vārda</b> mājienu (piem., „Avokado”).',
        'Pārējie telefonā velk pirkstu pa paleti — parādās lupa — un noliek savu žetonu.',
        'Tad skaidrotājs dod <b>divu vārdu</b> mājienu, un katrs noliek otru žetonu.',
        'Krāsu nosaukumi (sarkans, zils…) un cipari mājienos nav atļauti.',
      ]],
      ['Punkti', [
        'Par katru žetonu: tieši mērķī <b>+3</b>, blakus lauciņā <b>+2</b>, divu lauciņu attālumā <b>+1</b>.',
        'Skaidrotājs saņem +1 par katru žetonu baltajā 3×3 rāmī ap mērķi.',
      ]],
      ['Krāsu atmiņa', [
        'Krāsa uz dažām sekundēm piepilda TV ekrānu. Pēc tam katrs to atjauno telefonā ar krāsu izvēlni.',
        'Punkti pēc sakritības: 92%+ → 5, 84% → 4, 75% → 3, 65% → 2, 50% → 1.',
      ]],
      ['Jauktais', ['Pēc katrām 2 klasiskajām kārtām seko viena atmiņas kārta.']],
    ],
    tips: ['Labākie mājieni ir lietas, kuru krāsu visi iztēlojas vienādi: „Gurķis”, „Lavanda”, „Rūsa”.', 'Skaidrotājam palīdz ideju palīgs — tas iesaka asociācijas, kas ir tuvu izvēlētajam tonim.'],
    awards: 'Snaipers, Mājienu meistars, Fotogrāfiskā atmiņa, Vienmēr tuvumā.',
  },
  vs: {
    name: 'Vīrieši pret sievietēm', icon: '⚔️', meta: '2–30 spēlētāji · divas puses · 25–45 min',
    intro: 'Virves vilkšana starp dzimumiem. Uz TV ir virve ar mezglu — katrs uzvarēts mini-raunds pavelk to uz jūsu pusi. Kas pievelk mezglu līdz savam galam, uzvar.',
    sections: [
      ['🗺️ Svešā teritorija', ['Visi vienlaikus telefonā atbild uz jautājumu no <b>otras puses pasaules</b> (sievietes par sportu un auto, vīrieši par grimu un seriāliem).', 'Velk tā puse, kurā pareizi atbildēja lielāka daļa. Liela starpība (75%+) → velk divreiz.']],
      ['⚡ Duelis', ['Pa vienam no katras puses (pēc kārtas). Atbildes parādās telefonā — kurš pirmais nospiež pareizo, pavelk virvi.', 'Nepareizi nospiedi — vairs nedrīksti minēt.']],
      ['🔮 Prāta lasītāji', ['Viena puse anonīmi atbild, ko patiesībā domā (piem., „Kas pirmajā randiņā svarīgāks?”).', 'Otra puse min, ko izvēlējās vairākums. Uzminēja → pavelk.']],
      ['🔨 Izsole', ['Puse redz uzdevumu no otras pasaules (piem., „Formula 1 komandas”) un sola, cik nosauks noteiktajā laikā.', 'Pēc tam sauc skaļi, vadītājs skaita. Izdodas → velk 2 (solījums 8+ → 3). Neizdodas → pretinieki velk 2.']],
      ['🎯 Viens par visiem', ['No katras puses viens spēlētājs (pēc kārtas) atbild uz jautājumu no otras pasaules — viens pats, komanda klusē.', 'Ja pareizi atbild tikai viena puse, tā velk 2. Abi pareizi vai abi garām — virve nekustas.']],
      ['⏱️ Zibens', ['Viens no katras puses, 30 sekundes. Telefonā jautājumi no otras pasaules nāk cits pēc cita.', 'Kļūda — 2 sekundes sods. Kurš vairāk pareizi, velk 2.']],
      ['🧮 Komandas padome', ['Jautājums ar skaitli (piem., „Kurā gadā parādījās Barbija?”). Visa komanda apspriežas un iesūta vienu atbildi — skaitās pēdējā iesūtītā.', 'Tuvākā atbilde velk 1. Ja tuvāk bija puse, kurai tā ir svešā pasaule, — velk 2. Precīzi trāpīts → +1.']],
      ['🏓 Ping-pongs', ['Kategorija (piem., „Eiropas valstis”). Puses pēc kārtas skaļi sauc pa vienai lietai — 8 sekundes gājienam.', 'Atkārtojās, nepareizi vai laiks beidzās — zaudē, pretinieki velk 2. Vadītājs tiesā.']],
      ['🃏 Jokeri', ['Katrai pusei ir trīs vienreizēji jokeri telefonā — izmantot var jebkurš komandas biedrs:', '<b>×2 Dubultā virve</b> — ja šajā jautājumā pavelkat, pavelkat divreiz vairāk. <b>🛡️ Vairogs</b> — ja šajā jautājumā pavelk pretinieki, virve nekustas. <b>✂️ 50/50</b> — noņem divas nepareizās atbildes (svešajā teritorijā un „viens par visiem”).', 'Jokers derīgs tikai vienam jautājumam — izmantots velti ir izmantots.']],
      ['🔥 Sērija un otrā elpa', ['Trīs uzvaras pēc kārtas → karstā sērija, +1 bonusa solis. Pretinieku vairogs sēriju pārtrauc.', 'Kura puse pirmoreiz nonāk 3 soļu attālumā no zaudējuma, saņem papildu vairogu.']],
      ['🎲 Fināls „Viss vai nekas”', ['Ja pēc visiem raundiem neviens nav pievilcis virvi līdz galam, notiek fināls.', 'Katra puse liek likmi 0–3 soļi, tad kopā atbild uz jautājumu no otras pasaules. Pareizi — pavelk likmi, nepareizi — likmi pavelk pretinieki. Jokeri finālā nedarbojas.']],
      ['Uzvara', ['Kas pirmais pievelk mezglu līdz savam galam. Ja raundi beidzas agrāk — uzvar tā puse, uz kuru virve pavilkta.']],
    ],
    tips: ['Vairogu taupi brīdim, kad pretinieki ir spēcīgi — piemēram, viņu „mājas” jautājumam padomē.', 'Svešajā teritorijā skaitās katra balss — neatbildēts telefons velk jūsu procentu uz leju.', 'Izsolē nesoli par daudz: neizpildīts solījums dod virvi pretiniekiem.'],
    awards: 'Beigās: katras puses statistika visos astoņos raundu veidos.',
  },
};
