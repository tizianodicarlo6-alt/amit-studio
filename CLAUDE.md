# Amit Studio — istruzioni per Claude

**Un laboratorio artistico virtuale** per il rapper che non ha un posto fisico dove stare ogni giorno a esprimersi:
nel telefono ha tutto il suo studio personale (scrivere, trovare ispirazione, registrare la voce, abbozzare beat,
seguire i suoi pezzi). PWA mobile-first, pensata per iPhone/Safari, di Amit Studio. È **totalmente personale**:
i dati restano sul telefono dell'artista.
Online su https://tizianodicarlo6-alt.github.io/amit-studio/ — si pubblica da sola a ogni push su `main`
(GitHub Actions `.github/workflows/pubblica.yml`: `npm ci` → `npm test` → build con `BASE_PATH=/<nome repo>/`).

Rifatta da zero a dicembre 2026 partendo dalla V2 (`tizianodicarlo6-alt/amit`, cartella `Documents\amit`).
La V2 non va modificata, ma le sue funzioni erano buone: il problema era che erano **troppe e in disordine**, non brutte.
Le riportiamo qui una alla volta, riprogettate e ordinate; la logica che funziona (audio, mix, drum machine, test) si riusa.
Idea per dopo (non adesso): un'app sorella dello stesso tipo per altre arti (manga, disegno).

## Con chi lavori
- Il proprietario è **Kraken**: rapper, principiante col codice, prova tutto sull'iPhone.
  Parla con lui **in italiano semplice**, passo per passo, senza gergo.
- Prima di cambiare qualcosa digli cosa vuoi fare. Quando hai finito: test, pubblica su main, e digli cosa provare sul telefono.
- **Ricca ma ordinata**: "minimale" vuol dire pulita e chiara, NON povera o banale. Kraken ha bocciato la prima
  versione troppo spoglia ("la V2 era 10 spanne sopra"). Rubare il meglio di ogni app (Note, BandLab, ecc.),
  non copiare e non fare cose banali. Prima di aggiungere qualcosa di grosso, chiedi.
- Niente emoji nell'interfaccia; testi dell'interfaccia in italiano.

## Identità (richiesta di Kraken)
- L'app **non deve sembrare generata da un'IA**: niente aspetto da modello generico (sfumature, card arrotondate tutte
  uguali, icone di serie, frasi da marketing tipo "libera la tua creatività"). Deve sembrare fatta da chi il rap lo vive.
- Deve essere **utile alla creatività artistica**: ogni funzione deve aiutare a scrivere meglio o a chiudere pezzi.
- Deve trasmettere l'**identità di Amit Studio**. Il logo "AMS" è in stile gotico/blackletter, bianco su nero
  (`public/icon-512.png`): l'app parte da lì, quindi niente colori a caso.
- Riferimento: Instagram @amitrecording, "AMIT Studio | Registrazione, Mix e Master", studio a Roma con eventi
  ogni mese (contest rap, live). Stile delle grafiche:
  - costanti del marchio: **nero e bianco**, logo e scritte "AMIT STUDIO" in gotico, titoli in un font condensato
    molto spesso in maiuscolo ("CONTEST RAP", "LISTINO PREZZI"), sottotitoli piccoli maiuscoli e spaziati;
  - **il colore cambia a ogni evento** (rosa per il contest #05, verde per il #04, rosso per il 30/10): non è un
    colore del marchio. L'app resta in bianco e nero; il colore arriva solo dai contenuti, per esempio ogni evento
    nella Bacheca con il colore della sua serata.
- **Tono: professionale**, da studio di registrazione. Niente slang forzato, niente frasi da marketing.

## Cosa deve fare (in ordine)
1. **Scrivere** — fatto: Note, Testi finiti ("Segna come finito"), blocchi separati da una riga vuota,
   ricerca (anche `-ore` per le finali), Salva su File, backup/ripristino. Tappa 1 della ripresa: titolo in un campo
   separato (le barre sono tutte le righe del testo), carattere di sistema dell'iPhone per i testi, tasto + piccolo e rotondo.
2. **Progetti e tracce** (dalla V2): ogni pezzo è un progetto con testo, beat e provini; profilo dell'artista.
3. **Ispirazione** (dalla V2): Catena, Parliamone, Nanana (melodie canticchiate), Butta.
4. **Studio vocale** (dalla V2): registrare sul beat con doppie, armonie, mix, testo che scorre. Il provino si salva
   come file sul telefono, NON si manda allo studio.
5. **Beat e bozze** (dalla V2): drum machine, bozza da mandare ai producer di Ombre Sonore.
6. Sillabe per riga e rimario dentro il testo.
7. "Analizza" (rime, assonanze, incastri, schema delle quartine, con la spiegazione delle tecniche e le parole evidenziate).
   Solo regole sull'italiano, niente AI, funziona offline. Dire chiaramente cosa non si può riconoscere (punchline, metafore).
   La logica rime della demo (`amit/src/lib/italiano.js`) è una base, ma sbaglia l'accento delle sdrucciole e dei dittonghi finali.
8. **Bacheca** (idea di Kraken, da progettare): lo studio pubblica le uscite degli artisti che hanno registrato
   da Amit e i propri eventi (contest, live), ognuno con il suo colore. Serve un modo semplice per i soci di pubblicare.
9. Tasto per prenotare una sessione in studio.

## Metodo di lavoro (per ogni funzione nuova)
1. **Ricerca**: agente `esploratore-app` (come fanno le altre app, idee da adattare); se si inizia una fase nuova,
   anche `cercatore-skill` (strumenti utili).
2. **Piano**: modalità Piano, poi Kraken approva prima che si scriva codice.
3. **Test prima del codice** per la logica in `src/lib/` (soprattutto rime e sillabe, con versi veri).
4. **Codice**, poi la skill `/verifica` (test, build, prova a misura di iPhone con screenshot).
5. **Revisione**: agente `revisore` sulle modifiche, poi push su main.
6. Kraken prova sull'iPhone: il suo giudizio conta più dei test.

Livello di ragionamento: medio per le cose normali, alto per la logica difficile (analisi delle rime).

## Comandi
- `npm install` — la prima volta
- `npm run dev` — prova in locale
- `npm test` — test della logica in `src/lib/*.test.js` (devono passare prima di ogni push)
- Build come online: `BASE_PATH=/amit-studio/ npx vite build`

## Com'è fatta
- React 19 + Vite + vite-plugin-pwa, HashRouter (`src/main.jsx`), stile in `src/styles.css`.
- Dati **sul telefono**: Dexie/IndexedDB (`src/db/db.js`, v5: `pezzi`, `idee`, `audio`, `beat`, `meta`, `take` (registrazioni dello Studio), `progetti` (EP/album: `tracce` = id dei pezzi in ordine); la vecchia `note` resta solo per la migrazione).
  Se cambi lo schema: nuova `db.version(n)`, mai modificare le vecchie. Aggiorna anche `src/lib/backup.js`.
- Logica pura e testata in `src/lib/` (`testo.js`, `backup.js`, `italiano.js` rime e sillabe, `rimario.js`, `audio.js`, `spunti.js`).
- Interfaccia (scelta da Kraken col sondaggio del 9/12/2026): **tre stanze in fila** Beat · Testi · Studio
  (`src/components/Stanze.jsx`, si scorre col dito o coi nomi in basso; si apre su Testi, come Note).
  Pagine in `src/pages/` (`TestiPage`, `BeatPage`, `StudioPage`, `PezzoPage` foglio di scrittura, `TuPage` profilo e backup dal logo).
  Titoli in Bebas Neue, testi col carattere dell'iPhone, niente scatole (linee sottili, angoli morbidi), tanto movimento.
  Testi ha tre sezioni: In lavorazione, Finiti, Progetti (`ProgettoPage`, tracklist). Titoli delle stanze piccoli, logo AMS soffuso dietro Testi.
  Studio = lo studio della V2 riportato (Kraken: "come Logic"): `src/studio/` (engine, fx, voices, MixEditor tracce con M/S/R,
  EffectsSheet plug-in, StructureSheet, StudioSettings ritardo/cuffie, MixSheet provino, StudioNotes, Teleprompter), stili in
  `src/studio/studio.css` ristretti a `.pannello-studio`/`.sheet-backdrop`. Ponte dati `src/studio/dati.js` (take in italiano ↔ nomi V2
  con `daTake`/`versoTake`); testo → sezioni con `sezioniDaTesto`. Le take tagliate condividono il file audio. Il provino sta in `pezzo.provino`.
  Rime colorate solo con "Analizza", sillabe solo se chieste; striscia attrezzi sopra la tastiera (`useSopraTastiera`). Foglio dal basso in `src/components/Foglio.jsx`
  (su iPhone non usare `confirm()`/`alert()`).
- Le note vuote si cancellano quando si torna alla lista (`eliminaVuote`).

## Regole
- Su iPhone i campi di testo devono avere almeno 16px di carattere, altrimenti Safari fa lo zoom.
- Nei `useEffect` usa sempre le graffe (niente return implicito).
- Messaggi di commit in italiano, brevi.
- Dopo il push servono 2-3 minuti; a volte sull'iPhone va chiusa e riaperta l'app.
