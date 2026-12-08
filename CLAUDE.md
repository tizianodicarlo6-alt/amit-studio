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
1. **Scrivere** — fatto il passo 1: Note (la prima riga è il titolo, come l'app Note), Testi finiti
   ("Segna come finito"), blocchi separati da una riga vuota, ricerca (anche `-ore` per le finali), Salva su File, backup/ripristino.
2. Prossimo: sillabe per riga e rimario dentro il testo.
3. Poi: "Analizza" (rime, assonanze, incastri, schema delle quartine, con la spiegazione delle tecniche e le parole evidenziate).
   Solo regole sull'italiano, niente AI, funziona offline. Dire chiaramente cosa non si può riconoscere (punchline, metafore).
   La logica rime della demo (`amit/src/lib/italiano.js`) è una base, ma sbaglia l'accento delle sdrucciole e dei dittonghi finali.
4. **Bacheca** (idea di Kraken, da progettare): lo studio pubblica le uscite degli artisti che hanno registrato
   da Amit e i propri eventi (contest, live), ognuno con il suo colore. Serve un modo semplice per i soci di pubblicare.
5. Dopo, solo se la scrittura funziona: provino vocale (si salva come file sul telefono, NON si manda allo studio),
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
