# 🎉 Spēļu vakars

Galvenā adrese (`/`) ir sākuma lapa ar visām spēlēm. Tā ir aiz paroles, ko iestata Render vides mainīgajā `HUB_PASSWORD` (kodā paroles nav; ja mainīgais nav iestatīts, lapu nevar atvērt neviens). Pēc pareizas paroles pārlūks to atceras 60 dienas. Minēšana ir ierobežota: 5 kļūdas no vienas IP → 15 min bloķēts, kopā ne vairāk kā 20 kļūdas 15 minūtēs. Katra spēle ir savā saitē: **🧠 Viktorīna** `/jeopardy/`, **🎵 Uzmini dziesmu** `/dziesmas/`, **🗣️ Alias** `/alias/`, **🎭 Mēmais šovs** `/memais/`, **🎨 Tonis** `/tonis/`, **🕵️ Kurmis** `/kurmis/`, **🃏 Blefs** `/blefs/`, **🌘 Pilsētas noslēpums** `/pilseta/`.

**Sākuma lapa `/`:** visas spēles ar pogām „Atvērt uz TV”, „Vadīt” un vadītāja QR kodu, kā arī saraksts „Notiek tagad” (no `/api/status`), kur viesi var pievienoties aktīvajai spēlei. Visām spēlēm ir viens vadītāja PIN.

## 🧠 Viktorīna

| Kas | Adrese | Kur atvērt |
|---|---|---|
| **Spēlētāji** | `/jeopardy/` | Viesu telefonos (TV ekrānā ir QR kods) |
| **TV ekrāns** | `/jeopardy/screen.html` | Televizorā vai projektorā. Uzklikšķini vienreiz, lai ieslēgtu skaņu, un spied "Pilnekrāns" |
| **Vadītājs** | `/jeopardy/host.html` | Tavā telefonā vai datorā (PIN, pēc noklusējuma `1234`) |
| **Jautājumu redaktors** | `/jeopardy/editor.html` | Datorā, pirms ballītes (tas pats PIN) |

### 👥 Komandu režīms
Vadītāja panelī (sadaļa „Spēlētāji”) lobijā izvēlies **👥 Komandās**. Pēc noklusējuma ir 2 komandas (var pievienot līdz 8, pārdēvēt, sadalīt nejauši vai pārvietot spēlētājus). Spēlētāji komandu izvēlas telefonā; kas nav izvēlējies, sākot spēli tiek ielikts mazākajā komandā. Punkti pieder komandai, pogu spiež jebkurš biedrs, nepareiza atbilde bloķē visu komandu, divkāršās likmes un fināla likmi/atbildi var ievadīt jebkurš komandas biedrs.

### 🤖 Bez vadītāja
Ja vadītāja nav, vajag tikai TV ekrānu un telefonus. Lobijā jebkurš spēlētājs telefonā ieslēdz **🤖 Spēlēt bez vadītāja** (to var arī vadītāja panelī), pēc izvēles arī **👥 komandas**, un spiež **▶ Sākt spēli**. Kontroles turētājs izvēlas jautājumu savā telefonā. Kurš pirmais nospiež pogu, tas ieraksta atbildi, un serveris to pārbauda (`autojudge.js`, kas piedod drukas kļūdas, garumzīmes, galotnes un artikulus, saprot alternatīvas no iekavām un domuzīmes, un skaitļus vārdiem). Apšaubāmas atbildes izšķir pārējo spēlētāju balsojums. Atvēršana, laiki, atbildes rādīšana, 2. raunds, fināls (arī tā vērtēšana) un beigas notiek automātiski. Atbildei dots vismaz 20 sekunžu.

## Kā notiek spēle
1. Viesi noskenē QR kodu un ievada vārdu. Pirmais pievienotais izvēlas pirmo jautājumu.
2. Vadītājs spiež **▶ Sākt spēli**, un ekrānā viļņveidīgi parādās laukums.
3. Spēlētājs nosauc kategoriju un vērtību, un vadītājs uzklikšķina uz lauciņa. Jautājums "izlido" no lauciņa pa visu ekrānu.
4. Pogas atveras automātiski 1,5 s pēc jautājuma parādīšanas (laiku var mainīt vai izslēgt redaktorā). Pirmais, kurš nospiež, atbild, un pārējiem poga bloķējas. Sāk skaitīt taimeris.
5. **✔ Pareizi**: spēlētājs saņem punktus un izvēlas nākamo jautājumu. **✘ Nepareizi**: punkti tiek atņemti, un pogas atveras pārējiem.
6. **⭐ Divkāršā likme**: spēlētājs, kurš izvēlas, telefonā ievada likmi, un atbild tikai viņš.
7. **2️⃣ 2. raunds** (neobligāts): redaktorā „+ Izveidot 2. raundu” — jaunas kategorijas ar dubultām vērtībām; vadītājs to sāk ar pogu „Sākt 2. raundu”, pirmā izvēle — spēlētājam ar vismazāk punktiem.
8. **🏁 Fināls**: spēlētāji ar vairāk par 0 punktiem telefonā liek likmi un ieraksta atbildi. Vadītājs pēc tam katru atbildi parāda ekrānā un novērtē.
8. **🏆 Apbalvošana**: goda pjedestāls ar konfeti.

Fonā TV ekrānā klusām skan mūzika, kas mainās līdz ar spēles brīdi: pievienošanās, laukums, jautājums, fināls un apbalvošana. Mūziku sacer pats dators, tāpēc tā katru reizi ir jauna: katrai dziesmai ir cita tonalitāte, temps, akordi, melodija, instrumenti un ritms, un tā ir veidota kā īsta dziesma ar ievadu, pantu, piedziedājumu un nobeigumu. Pēc ~1,5 min automātiski sākas nākamā dziesma. Vadītāja panelī ir ⏭ Nākamā dziesma, ieslēgšana/izslēgšana un skaļums. Redaktorā katram brīdim var ielikt vienu vai vairākus savus mp3.

Telefonā katrs redz savus punktus, vietu tabulā un visu spēlētāju rezultātus.

Īsinājumtaustiņi vadītājam: `O` atvērt pogas, `P` pareizi, `N` nepareizi, `A` rādīt atbildi, `Esc` atpakaļ uz laukumu.

## Jautājumu rediģēšana
Atver `/jeopardy/editor.html`. Tur var:
- pievienot, dzēst un pārkārtot kategorijas un jautājumus;
- mainīt vērtības, tekstus un atbildes;
- atzīmēt ⭐ divkāršo likmi;
- pievienot bildi, dziesmu vai video (📎 failu vai 🔗 saiti);
- iestatīt fināla jautājumu, krāsas, nosaukumu un taimerus.

Kad izmaiņas saglabātas, tās uzreiz redzamas spēlē.

### Vairākas viktorīnas
Redaktora augšā ir viktorīnu saraksts: **＋ Jauna** (tukša vai kopija no pašreizējās), **Dzēst** un **▶ Spēlēt šo viktorīnu**. Spēles dienā viktorīnu var izvēlēties arī vadītāja panelī (lauks „Viktorīna”, maināms lobijā). Serveris, pamostoties pēc miega, pats ielādē pēdējo ieslēgto viktorīnu.

### Telefons kā pults
- **Ekrāns neaizmieg** spēles laikā (Wake Lock). Android telefonā, nospiežot „Pievienoties”, lapa pāriet pilnekrānā; TV ekrānam pilnekrāns ar pogu vai taustiņu **F**.
- **Ātra atgriešanās:** telefonam atbloķējoties, savienojums atjaunojas uzreiz un spēlētājs paliek savā vietā ar saviem punktiem. Ja serveris pa to laiku restartējies, telefons pats pievienojas ar to pašu vārdu.
- **Godīga pogas spiešana** (Viktorīna, Uzmini dziesmu): serveris nepārtraukti mēra katra telefona tīkla aizturi un, kad kāds nospiež pogu, īsu brīdi (parasti 40–100 ms) pagaida, vai kāds nav nospiedis agrāk ar lēnāku savienojumu. Uzvar tas, kurš tiešām nospieda pirmais (kompensē līdz 250 ms aiztures).
- **Selfijs (pēc izvēles):** pievienojoties var uzņemt selfiju — tas redzams uz TV lobijā, rezultātos un uzvarētāju pjedestālā. Foto tiek samazināts telefonā, glabājas tikai servera atmiņā (ne diskā, ne GitHub) un pazūd pēc servera restarta; telefons to atceras nākamajām spēlēm.

### Gatavas viktorīnas (paraugi)
Mapē `viktorinas-paraugi/` ir gatavas viktorīnas ar asprātīgām kategorijām (piem., „Viktorīna ar odziņu”: 2 raundi pa 5 kategorijām + fināls). Redaktorā spied **＋ Jauna** → izvēlies paraugu — tas kļūst par tavu viktorīnu, ko vari brīvi mainīt. Jaunu paraugu pievieno, ieliekot mapē vēl vienu `.json` failu tādā pašā formātā.

### Pastāvīga glabāšana (privāts GitHub repozitorijs)
Render bezmaksas serveris pēc miega vai jaunas versijas izvietošanas aizmirst diskā saglabāto. Tāpēc viktorīnas un „Uzmini dziesmu” dziesmu saraksts (arī no Spotify playlistiem pievienotās dziesmas) glabājas tavā **privātajā** GitHub repozitorijā (ar visu izmaiņu vēsturi; dziesmas — failā `dziesmas/biblioteka.json`). Vienreizēja iestatīšana:

1. GitHub → **New repository** → nosaukums, piem., `gameshows-data`, izvēlies **Private** → Create.
2. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token:
   - Repository access: **Only select repositories** → `gameshows-data`;
   - Permissions → Repository permissions → **Contents: Read and write**;
   - derīguma termiņu izvēlies garu (piem., 1 gads) un ieliec atgādinājumu to atjaunot.
3. Render → tavs serviss → **Environment** → pievieno:
   - `GITHUB_TOKEN` = nokopētais tokens;
   - `DATA_REPO` = `tavsvārds/gameshows-data`.
   Saglabā — Render pārstartēs serveri.
4. Atver redaktoru: augšā jābūt „✔ Glabājas privātajā GitHub repozitorijā”. Pirmajā reizē tur automātiski tiek ielikti esošie jautājumi kā „pirmā viktorīna”.

Bez šiem iestatījumiem redaktors rāda brīdinājumu, un izmaiņas pēc servera miega pazūd (rezerve paliek tikai tajā pārlūkā, kurā rediģēji). `questions.json` šajā publiskajā repozitorijā ir tikai sākuma piemērs — savus īstos jautājumus glabā privātajā.

## 🎵 Uzmini dziesmu

| Kas | Adrese |
|---|---|
| **Spēlētāji** | `/dziesmas/` (QR kods TV ekrānā) |
| **TV ekrāns** (arī atskaņotājs) | `/dziesmas/screen.html` |
| **Vadītājs** | `/dziesmas/host.html` |
| **Dziesmu saraksts** | `/dziesmas/editor.html` |

**Kā spēlē:**
1. Vadītājs izvēlas režīmu: **👥 komandās** (spēlētāji telefonā izvēlas komandu) vai **👤 individuāli** (katrs par sevi).
2. Fragmenti skan arvien garāki: 2 s → 5 s → 10 s → 20 s. Punkti ir 500 / 300 / 200 / 100.
3. Kurš pirmais nospiež pogu, tas ieraksta telefonā dziesmas nosaukumu un izpildītāju. Serveris atbildi salīdzina pats, un vadītājs to apstiprina.
   - Par nosaukumu saņem fragmenta punktus, par izpildītāju pusi no tiem.
4. Katrā fragmentā ir **līdz 2 mēģinājumiem pēc kārtas**, un katru reizi min cits.
   - Ja kāds uzmin tikai vienu daļu, nākamie min tikai atlikušo.
   - Ja divos mēģinājumos dziesma nav uzminēta, automātiski skan nākamais, garākais fragments, un visi var minēt atkal.
5. Kad uzminēts viss vai beigušies fragmenti, TV parāda albuma vāciņu, un dziesma skan tālāk.

**Režīmi** (vadītāja panelī pirms spēles, var kombinēt; nekas neatzīmēts — klasiskā spēle):
- **🗓️ Uzmini gadu** — pēc katras dziesmas 20 s visi telefonā min izdošanas gadu: precīzi +300, ±2 gadi +150, ±5 gadi +50. Dziesmām bez gada bonusa nav.
- **🕰️ Desmitgades** — spēlē tikai izvēlēto desmitgažu dziesmas (vajag zināmu gadu).
- **🏷️ Kategorijas** — dziesmu sarakstā katrai dziesmai var ierakstīt kategoriju (piem. „Latviešu”, „Eirovīzija”) un spēlē atlasīt tikai tās.

Lielākajai daļai dziesmu gads vēl nav ierakstīts. Dziesmu sarakstā poga **„Atrast Spotify + gadus”** to aizpilda no Spotify, un arī TV ekrāns gadu saglabā, kad dziesmu atrod spēles laikā. Spotify dažreiz atrod vēlāku izdevumu (remaster vai izlasi), tāpēc gadu ir vērts pārskatīt.

**Dziesmas:** sarakstā ir ~1900 dziesmu no 1950. gadiem līdz mūsdienām, gan zināmi hiti, gan mazāk zināmas dziesmas, tostarp latviešu dziesmas. Ja Spotify kādu dziesmu neatrod, spēle to automātiski izlaiž.

**Spotify iestatīšana (vienreiz):**
1. https://developer.spotify.com/dashboard → **Create app**.
2. Redirect URI: `https://TAVA-ADRESE.onrender.com/dziesmas/callback.html`.
3. Atzīmē **Web API** un **Web Playback SDK**.
4. Nokopē **Client ID** un ielīmē to `/dziesmas/editor.html` → Spotify. Saglabā.
5. TV ekrānā spied **Pieslēgties Spotify**. Vajag Premium kontu.

Ja TV pārlūks neatbalsta Spotify atskaņošanu, ekrāna iestatījumos var izvēlēties citu Spotify ierīci, piemēram, datoru vai skaļruni. Dziesmām var izmantot arī savus mp3 failus.

## 🗣️ Alias

Adreses: spēlētāji `/alias/`, TV `/alias/screen.html`, vadītājs `/alias/host.html`.

**Kārta:**
- Skaidrotājs telefonā redz vārdus un spiež **✓ Uzminēja** (+1) vai **✕ Izlaist** (−1).
- TV rāda taimeri un rezultātu.
- Kad laiks beidzies, pēdējo vārdu var minēt visas komandas.

**Pēc kārtas:**
- Vadītājs pārbauda vārdus, un var labot kļūdas.
- Uz TV ripo kauliņi komandu krāsās, un figūriņas virzās pa laukumu.
- Uzvar komanda, kas pirmā sasniedz finišu.

**Īpašie lauciņi:** ⚡ ātrā kārta (30 s), 🤐 tikai žesti, ✏️ zīmēšana, 🔄 visi pret visiem, ✖2 dubulti punkti.

**Vārdu paketes (~4000 vārdu):** viegli (787), vidēji (569), grūti (506), Latvija (548), filmas un seriāli (525), ballīte (523), **pikanti 18+** (277) un **pikanti ar rupjībām 18+** (220). Paketes vadītājs izvēlas pirms spēles.

Vārdi glabājas mapē `words/alias/`, katra pakete atsevišķā teksta failā (vārdi atdalīti ar komatu vai jaunu rindu). Lai pievienotu vārdus, papildini failu un iepušo GitHub.

## 🎭 Mēmais šovs

Adreses: spēlētāji `/memais/`, TV `/memais/screen.html`, vadītājs `/memais/host.html`.

Aktieris telefonā redz vārdu un rāda to bez vārdiem. TV rāda kategoriju, grūtību un taimeri. Režīmi:
- **Klasiskais:** min aktiera komanda, un punkti ir atkarīgi no grūtības (1–3).
- **Trīs raundi:** viena vārdu kaudze tiek izspēlēta trīs reizes:
  1. skaidro ar vārdiem;
  2. drīkst teikt tikai vienu vārdu;
  3. tikai rāda.
- **Duelis:** divu komandu aktieri vienlaikus rāda vienu vārdu, un punktu saņem ātrākā komanda.

Kategorijas: dzīvnieki, darbības, sports, profesijas, filmas, slaveni cilvēki, izteicieni.

## 🎨 Tonis

Krāsu minēšanas spēle. Katrs spēlē par sevi. Adreses: spēlētāji `/tonis/`, TV `/tonis/screen.html`, vadītājs `/tonis/host.html`.

- **Klasiskais:** uz TV ir palete ar 480 toņiem (kolonnas 1–30, rindas A–P). Skaidrotājs telefonā izvēlas vienu no 4 krāsām un dod 1 vārda mājienu. Pārējie telefonā velk pirkstu pa paleti (rādās lupa) un noliek žetonu. Tad seko 2 vārdu mājiens un otrs žetons.
- **Punkti:** precīzi +3, blakus +2, divu lauciņu attālumā +1 (par katru žetonu). Skaidrotājs saņem +1 par katru žetonu 3×3 rāmī. Krāsu nosaukumi un cipari mājienos nav atļauti (to var izslēgt).
- **Ideju palīgs** (var izslēgt): skaidrotājs redz asociācijas, kuru krāsa ir vistuvāk izvēlētajam tonim (~270 vārdi un frāzes), un pie otrā mājiena — padomu, kur citi minēja (par gaišu/tumšu, uz kuru toni aizgāja).
- **Krāsu atmiņa:** krāsa uz dažām sekundēm piepilda TV ekrānu, un katrs to atjauno telefonā ar krāsu izvēlni. Punkti pēc sakritības procentiem (0–5).
- **Mikslis:** pēc katrām 2 klasiskajām kārtām seko viena atmiņas kārta.
- Beigās TV rāda „Vakara paleti” — visas spēles krāsas ar mājieniem.

## 🕵️ Kurmis

Slēpto lomu spēle 5–10 spēlētājiem. Adreses: spēlētāji `/kurmis/`, TV `/kurmis/screen.html`, vadītājs `/kurmis/host.html`, noteikumi `/kurmis/noteikumi.html`.

- **Lomas:** Aģenti (vairākums) pret Tīklu un tā slepeno vadoni Kurmi. Tīkls zina, kas ir Kurmis; Kurmis zina savējos tikai 5–6 spēlētāju spēlē.
- **Kārta:** Direktors izvēlas Vietnieku, visi atklāti balso „Uzticos/Pret”. Apstiprināta valdība slepeni izskata 3 kārtis no kavas (6 Protokoli, 11 Noplūdes): Direktors vienu iznīcina, Vietnieks no atlikušajām divām vienu pieņem.
- **Uzvara:** Aģenti — 5 Protokoli vai arestēts Kurmis. Tīkls — 6 Noplūdes vai Kurmis ievēlēts par Vietnieku pēc 3 Noplūdēm.
- **Pilnvaras** uz Noplūžu skalas (atkarībā no spēlētāju skaita): Drošības pārbaude, Ārkārtas iecelšana, Pārtverti dati, Arests. Pēc 5 Noplūdēm Vietnieks var pieprasīt veto. Trīs neizdevušās valdības pēc kārtas → Krīze: augšējā kārts tiek pieņemta automātiski.
- **Palīdzība** (vadītājs var izslēgt): TV un telefonos skaidrojums katrai fāzei un padomi lomai. **Žurnāls** (var izslēgt): balsojumu un valdību vēsture, kā arī Direktora/Vietnieka apgalvojumi par saņemtajām kārtīm.
- **Aizdomu atzīmes** (var izslēgt): katrs telefonā slepeni atzīmē līdz 2 aizdomīgiem; uz TV pie vārdiem redzams kopējais aizdomu līmenis.
- **Diskusiju taimeris** (neobligāts, 1–3 min): skaitās pirms Vietnieka izvēles un pēc lēmuma, beigās atskan signāls.
- Pēc katra lēmuma TV rāda „Aģentūras vēstis” virsrakstu; pilnvaru izmantošana tiek parādīta ar animāciju.
- **Beigu dosjē:** TV pārmaiņus rāda visu lomas un „Patieso vēsturi” — kādas kārtis katra valdība tiešām saņēma un kurš apgalvojums bija meli — kā arī apbalvojumus (Lielākais melis, Noplūžu kalējs, Protokolu sargs, Lētticīgais, Skeptiķis, Detektīvs, Šerifs).
- Spēles mehānika iedvesmota no [Secret Hitler](https://www.secrethitler.com/) (Mike Boxleiter, Tommy Maranges, Mac Schubert), kas licencēta ar [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Šī versija ir nekomerciāla, ar citu tēmu, tekstiem un grafiku, un tiek izplatīta ar to pašu licenci.

**Papildopcijas** (vadītāja panelī; var spēlēt arī klasiski): ⚡ ātrā spēle (4 Protokoli / 5 Noplūdes), 🎭 Dubultaģents (pārbaudē izskatās pēc Aģenta), 🎯 slepenie uzdevumi katram spēlētājam, 💬 arestētā pēdējie vārdi uz TV.

## 🃏 Blefs

Blefošanas kāršu spēle 2–8 spēlētājiem art deco kazino stilā. Adreses: spēlētāji `/blefs/`, TV `/blefs/screen.html`, vadītājs `/blefs/host.html`, noteikumi `/blefs/noteikumi.html`.

- Katram 2 slēptas lomu kārtis (redzamas tikai telefonā) un 2 Ls. Pēdējais ar ietekmi uzvar.
- **Lomas:** Baņķieris (Procenti +3 Ls, bloķē Ziedojumu), Algotnis (Pasūtījums par 3 Ls), Kontrabandists (Laupījums, bloķē Laupījumu), Advokāts (Honorārs +2 Ls, bloķē Pasūtījumu), Inspektors (Kratīšana — apskata mērķa kārti, bloķē Laupījumu), Viltvārdis (Maskarāde — apmaina kārtis ar kavu).
- Jebkuru lomas darbību var izmantot arī bez kārts. Ikviens var **apšaubīt** — TV kārts dramatiski apgriežas; kurš kļūdījies, zaudē ietekmi. Arī blokus var apšaubīt. Ar 10+ Ls obligāta Izrēķināšanās (7 Ls).
- Vadītāja iestatījumi: reakcijas laiks, sākuma nauda, +1 Ls balva par atmaskotiem meliem, palīdzība, lomu rādīšana vadītājam.
- Beigās vietas pēc izkrišanas secības un apbalvojumi (Lielākais blefotājs, Melu detektors, Pārāk aizdomīgs, Turīgākais, Bīstamākais, Mūris, Pieķerts); rezultāti nonāk turnīrā.

## 🌘 Pilsētas noslēpums

Dziļa slēpto lomu spēle 5–15 spēlētājiem ar automātisku stāstnieku. Adreses: spēlētāji `/pilseta/`, TV `/pilseta/screen.html`, stāstnieks `/pilseta/host.html`, noteikumi `/pilseta/noteikumi.html`.

- **Komandas:** labie (Pilsētnieki un Savādnieki) pret ļaunajiem (Ļaundari un Vilkacis). Labie uzvar, ja Vilkacis mirst; ļaunie — ja dzīvi paliek tikai divi.
- **16 lomas:** Zīlniece, Pastnieks, Arhivāre, Kaimiņiene, Kapracis, Ārsts, Atraitne, Mednieks, Tiesnese; Sapņotājs (domā, ka ir pilsētnieks, saņem sapņotas ziņas), Dīvainis (var izskatīties ļauns), Pilsētas mīlulis (ja sodīts — nākamajā naktī divi upuri); Ragana (saindē), Spiegs (redz lomas, izskatās labs), Sekotāja (kļūst par Vilkaci); Vilkacis. Lomu skaits atkarīgs no spēlētāju skaita.
- **Nakts:** visi telefoni vienlaikus prasa izvēli — arī tiem, kam nav darba, lai neviens nenojaustu lomas. Serveris pats atrisina indi, aizsardzību, nāves un nepatiesu informāciju. Pirmajā naktī ļaunie iepazīstas, Vilkacis saņem 3 drošus blefus.
- **Diena:** nominācijas (katrs dzīvais vienreiz dienā, katru var nominēt vienreiz dienā), slepena balsošana telefonos un balsu atklāšana uz TV ar rādītāju, kas iet pa apli. Mirušie turpina spēlēt un var vienreiz nobalsot. Mednieka šāviens un Tiesneses apžēlošana — publiski telefonā.
- **TV:** vecpilsētas siluets, debesis mainās (nakts ar mēnesi, rītausma, diena, saulriets balsojumā, asinssarkans vakars), kapakmeņi rītā, nakts atmosfēras skaņas.
- **Telefonā:** slēpjama lomas kārts, visu nakšu ziņu vēsture, privātas piezīmes par citiem (✓/✗/?).
- **Stāstnieka panelis:** grimuārs (visas lomas, inde, aizsardzība, nakts izvēles; var izslēgt, ja vadītājs spēlē), pogas nakts/dienas/balsojuma beigšanai, nakts/balsojuma/dienas laiki.
- Beigās visas lomas un apbalvojumi; uzvarētāju puse turnīrā saņem 1. vietas punktus.

## ⚔️ Vīrieši pret sievietēm

Virves vilkšana starp dzimumiem. Uz TV ir virve ar mezglu; katrs uzvarēts mini-raunds pavelk to uz uzvarētāju pusi, un kas pievelk līdz galam, uzvar. Raundi mainās pēc kārtas (vadītājs var izvēlēties nākamo):

- **🗺️ Svešā teritorija**: visi vienlaikus telefonā atbild uz jautājumu no otras puses pasaules; velk puse ar lielāku pareizo atbilžu daļu.
- **⚡ Duelis**: pa vienam no katras puses; kurš pirmais telefonā nospiež pareizo atbildi.
- **🔮 Prāta lasītāji**: viena puse anonīmi balso par savu viedokli, otra min vairākumu.
- **🔨 Izsole**: puse sola, cik lietas no otras pasaules nosauks 40 sekundēs (piem., F1 komandas, grima līdzekļi); vadītājs atzīmē nosauktos.
- **🎯 Viens par visiem**: no katras puses viens atbild viens pats, komanda klusē; ja pareizi tikai viena puse — velk 2.
- **⏱️ Zibens**: viens no katras puses, 30 s jautājumi cits pēc cita; kļūda — 2 s sods; vairāk pareizo velk 2.
- **🧮 Komandas padome**: visa komanda iesūta vienu skaitli; tuvākais velk (svešinieki — 2, precīzi — +1).
- **🏓 Ping-pongs**: puses pēc kārtas sauc lietas no kategorijas; kas aizķeras, zaudē; vadītājs tiesā.

Taktika: katrai pusei 3 vienreizēji jokeri (×2, 🛡️ vairogs, ✂️ 50/50), 🔥 karstā sērija (3 pēc kārtas → +1), otrā elpa (3 soļu attālumā no zaudējuma → papildu vairogs) un 🎲 fināls „Viss vai nekas” ar likmēm 0–3, ja raundi beigušies bez uzvarētāja. Abus var izslēgt iestatījumos.

Saturs: `vs-jautajumi.json` (`m` — vīriešu pasaule, uz to atbild sievietes; `f` — sieviešu pasaule). Vadītājs: `/vs/host.html`, TV: `/vs/screen.html`, spēlētāji: `/vs/`.

## 🛠️ Admin panelis (testa režīms ar botiem)

`/admin` (atveras tikai ar sākuma lapas paroli).

**📝 Viktorīnas jautājumi** — admin panelī redzams jautājumu kopsavilkums (kategorijas, tukšie lauki, fināls) un poga „Gatavot jautājumus”, kas atver redaktoru **bez PIN** (admin sīkdatne aizstāj PIN; tāpat arī Viktorīnas vadītāja panelī). „Rezerves kopija” lejupielādē `questions.json` (`/admin/questions.json`), ko vēlāk var ielādēt redaktorā ar „Importēt”.

Katrai spēlei:
- **🧪 Testa spēle** — atiestata spēli, ieslēdz ātros iestatījumus, papildina ar botiem līdz izvēlētajam skaitam un ieslēdz autopilotu;
- **+1 / +3 boti**, noņemt botus vai izmest jebkuru spēlētāju;
- **Autopilots** spēlē vadītāja lomu (sāk spēli, spiež „Tālāk”, vērtē atbildes); ātrums: Ātri / Normāli / Lēni;
- TV priekšskatījums un saites uz TV, vadītāja un telefona lapām — vari spēlēt kopā ar botiem.

Boti ir parasti spēlētāji („Bots Anna” u.c.), kas pieslēdzas tam pašam serverim. Spēles ar botiem vakara turnīrā netiek ieskaitītas. Uzmini dziesmu autopilota nav (mūziku atskaņo TV ar Spotify). Aizmirsti boti atvienojas paši pēc 3 h.

## 🏆 Vakara turnīrs

Visu vakara spēļu kopvērtējums vienā tabulā. Vadītājs atver `/turnirs/host.html` un spiež **Sākt turnīru**; tabula uz TV — `/turnirs/screen.html` (telefonā — `/turnirs/`).

- Katra spēle pēc beigām automātiski pievieno punktus: vietas dod 10 / 7 / 5 / 3, pārējie 1, par katru vakara apbalvojumu +2 (visu var mainīt panelī).
- Komandu spēlēs punktus par komandas vietu saņem katrs komandas biedrs; Kurmī uzvarētāju puse saņem 1. vietas punktus, zaudētāji — 4. vietas.
- Spēlētāji tiek sasaistīti pēc vārda. Ja kāds spēlēja ar citu vārdu, panelī tos var apvienot; punktus var arī labot vai izņemt visu spēli.
- Beigās **Paziņot čempionu** — uz TV pjedestāls, fanfaras un konfeti.
- Render bezmaksas serveris var pārstartēties — vadītāja pārlūks glabā rezerves kopiju, un panelī parādās poga „Atjaunot”.

## 📰 Vakara avīze
Lapa **/avize** — pēc katras pabeigtās partijas redakcija ieraksta uzvarētājus, punktus un apbalvojumus (arī tad, ja turnīrs nav ieslēgts). Vakara beigās saiti var nosūtīt draugiem vai saglabāt kā PDF. Ieraksti glabājas 14 stundas servera atmiņā (pēc pārstartēšanas pazūd); ar hub piekļuvi var sākt jaunu vakaru. Testa spēles ar botiem netiek ierakstītas.

## ✨ Visām spēlēm kopīgs

- **Vakara apbalvojumi** — spēles beigās uz TV (un telefonos) parādās apbalvojumi no spēles statistikas: ātrākā poga, labākais skaidrotājs, precizitāte, atgriešanās no mīnusiem u.c. Katrai spēlei savi.
- **Palīdzība uz TV** — vadītāja panelī ieslēdz „Palīdzība uz TV”, un TV augšējā kreisajā stūrī katrā spēles brīdī redzams īss paskaidrojums, kas notiek un kas jādara. Noderīgi pirmajai spēlei.
- **Noteikumi** — `/noteikumi.html?spele=<jeopardy|dziesmas|alias|memais|tonis>`; saite ir telefonos un vadītāja panelī.

## Palaist lokāli
```bash
npm install
npm start
```
Atver http://localhost:3000

## Bezmaksas hostings: Render.com
1. Ieliec šo mapi GitHub repozitorijā.
2. https://render.com: **New → Web Service** un izvēlies repozitoriju.
3. Iestatījumi: Runtime **Node**, Build command `npm install`, Start command `npm start`, Plan **Free**.
4. Sadaļā **Environment** pievieno `HOST_PIN` ar savu slepeno PIN. Ieteicams vismaz 6 cipari. Pēc 5 nepareiziem PIN no vienas ierīces (vai 30 kopā) PIN uz 15 min tiek bloķēts; kas ielogojies sākumlapā ar `HUB_PASSWORD`, vadītāja paneļos tiek ielaists bez PIN arī tad.
5. Gatavs. Saņemsi adresi, piemēram, `https://tava-viktorina.onrender.com`.

ℹ️ Render bezmaksas serveris "aizmieg" pēc ~15 min bez lietošanas, un pamošanās aizņem ~1 minūti. Pirms ballītes atver lapu, lai to pamodinātu, un tad atver vadītāja paneli, lai atjaunotu jautājumus.
