# Amit Studio — istruzioni per Claude

App per far **scrivere** i rapper (PWA mobile-first, pensata per iPhone/Safari), di Amit Studio.
Online su https://tizianodicarlo6-alt.github.io/amit-studio/ — si pubblica da sola a ogni push su `main`
(GitHub Actions `.github/workflows/pubblica.yml`: `npm ci` → `npm test` → build con `BASE_PATH=/<nome repo>/`).

Questa è la versione rifatta da zero (dicembre 2026). La vecchia app (`tizianodicarlo6-alt/amit`) è solo una demo
di riferimento: non va modificata.

## Con chi lavori
- Il proprietario è **Kraken**: rapper, principiante col codice, prova tutto sull'iPhone.
  Parla con lui **in italiano semplice**, passo per passo, senza gergo.
- Prima di cambiare qualcosa digli cosa vuoi fare. Quando hai finito: test, pubblica su main, e digli cosa provare sul telefono.
- L'app deve restare **minimale**: la scrittura viene prima di tutto. Niente funzioni non richieste; prima di aggiungere qualcosa di grosso, chiedi.
- Niente emoji nell'interfaccia; testi dell'interfaccia in italiano.

## Cosa deve fare (in ordine)
1. **Scrivere** — fatto il passo 1: Note (la prima riga è il titolo, come l'app Note), Testi finiti
   ("Segna come finito"), blocchi separati da una riga vuota, ricerca (anche `-ore` per le finali), Salva su File, backup/ripristino.
2. Prossimo: sillabe per riga e rimario dentro il testo.
3. Poi: "Analizza" (rime, assonanze, incastri, schema delle quartine, con la spiegazione delle tecniche e le parole evidenziate).
   Solo regole sull'italiano, niente AI, funziona offline. Dire chiaramente cosa non si può riconoscere (punchline, metafore).
   La logica rime della demo (`amit/src/lib/italiano.js`) è una base, ma sbaglia l'accento delle sdrucciole e dei dittonghi finali.
4. Dopo, solo se la scrittura funziona: provino vocale (si salva come file sul telefono, NON si manda allo studio),
   tasto per prenotare una sessione in studio, bozze di beat da mandare ai producer di Ombre Sonore.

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
- Dati **sul telefono**: Dexie/IndexedDB (`src/db/db.js`, tabella `note`: testo, finita 0/1, creata, modificata).
  Se cambi lo schema: nuova `db.version(n)`, mai modificare le vecchie. Aggiorna anche `src/lib/backup.js`.
- Logica pura e testata in `src/lib/` (`testo.js`: titolo, blocchi, ricerca, nome file; `backup.js`).
- Pagine in `src/pages/` (`ListaPage` per Note e Finiti, `NotaPage` editor). Foglio dal basso in `src/components/Foglio.jsx`
  (su iPhone non usare `confirm()`/`alert()`).
- Le note vuote si cancellano quando si torna alla lista (`eliminaVuote`).

## Regole
- Su iPhone i campi di testo devono avere almeno 16px di carattere, altrimenti Safari fa lo zoom.
- Nei `useEffect` usa sempre le graffe (niente return implicito).
- Messaggi di commit in italiano, brevi.
- Dopo il push servono 2-3 minuti; a volte sull'iPhone va chiusa e riaperta l'app.
