# 🎉 Dzimšanas dienas viktorīna (Jeopardy stilā)

Trīs lapas vienā serverī:

| Kas | Adrese | Kur atvērt |
|---|---|---|
| **Spēlētāji** | `/` | Viesu telefonos (TV ekrānā ir QR kods) |
| **TV ekrāns** | `/screen.html` | Televizorā / projektorā (spied "Pilnekrāns") |
| **Vadītājs** | `/host.html` | Tavā telefonā vai datorā (PIN, pēc noklusējuma `1234`) |

## Kā notiek spēle
1. Viesi pievienojas ar vārdu. Pirmais pievienotais izvēlas pirmo jautājumu.
2. Vadītājs nospiež "Sākt spēli" — ekrānā parādās laukums.
3. Spēlētājs, kurš izvēlas, nosauc kategoriju un vērtību — vadītājs uzklikšķina uz tā lauciņa.
4. Vadītājs nolasa jautājumu un spiež **Atvērt pogas**. Pirmais, kurš nospiež, atbild — visiem pārējiem poga bloķējas.
5. **Pareizi** → +punkti, un šis spēlētājs izvēlas nākamo. **Nepareizi** → −punkti, pogas atveras pārējiem.
6. **Uz laukumu** → atpakaļ pie laukuma.

Īsinājumtaustiņi vadītājam (datorā): `O` atvērt pogas, `P` pareizi, `N` nepareizi, `A` rādīt atbildi, `Esc` uz laukumu.

## Jautājumi
Rediģē `questions.json` vai tieši vadītāja lapā (sadaļa "Jautājumi (JSON)").
⚠️ Bezmaksas hostingā izmaiņas no vadītāja lapas pazūd pēc servera restarta — galīgos jautājumus ieraksti `questions.json` un augšupielādē GitHub.

## Palaist lokāli
```bash
npm install
npm start
```
Atver http://localhost:3000

## Bezmaksas hostings — Render.com
1. Ieliec šo mapi GitHub repozitorijā.
2. https://render.com → **New → Web Service** → izvēlies repozitoriju.
3. Iestatījumi: Runtime **Node**, Build command `npm install`, Start command `npm start`, Plan **Free**.
4. Sadaļā **Environment** pievieno `HOST_PIN` = tavs slepenais PIN.
5. Gatavs — saņemsi adresi, piem. `https://tava-viktorina.onrender.com`.

ℹ️ Render bezmaksas serveris "aizmieg" pēc ~15 min bez lietošanas, un pamošanās aizņem ~1 minūti. Pirms ballītes vienkārši atver lapu, lai to pamodinātu.
