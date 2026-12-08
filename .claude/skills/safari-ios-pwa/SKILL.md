---
name: safari-ios-pwa
description: Regole e trappole di Safari su iPhone per la PWA Amit Studio (zoom dei campi, tastiera, file e condivisione, IndexedDB, service worker, safe-area, audio e microfono). Usala prima di scrivere o rivedere codice che tocca interfaccia, salvataggio, file, aggiornamenti o audio.
---

# Safari su iPhone: cosa sapere per Amit Studio

L'app si usa quasi solo da iPhone, spesso aggiunta alla schermata Home. Quello che funziona su Chrome
desktop non è una prova: verifica con la skill `verifica` e poi lo prova Kraken.

## Campi di testo e tastiera
- Campi con carattere **almeno 16px**, altrimenti Safari fa lo zoom al tocco.
- La tastiera non ridimensiona il layout: `100vh` resta alto quanto lo schermo. Per tenere visibile
  il punto in cui si scrive usare `window.visualViewport` (evento `resize`) e/o `100dvh`.
- Gli elementi `position: fixed` in basso possono finire sotto la tastiera o saltare: nascondere
  la barra in basso mentre si scrive se crea problemi.
- `autocorrect`, `autocapitalize`, `spellcheck`: decidere apposta sul campo dove si scrive il testo
  (il correttore può rovinare lo slang; Kraken decide).

## Dialoghi
- Niente `alert()`, `confirm()`, `prompt()`: nella PWA a schermo intero sono brutti o bloccati.
  Usare il foglio dal basso `src/components/Foglio.jsx`.

## File e condivisione
- `navigator.share({ files })` funziona solo **dentro il tocco dell'utente**: nessun `await` prima
  della chiamata (prepara i dati prima, come fa il backup con le note già caricate).
- Controllare `navigator.canShare({ files })`; altrimenti link di download.
- Annullare la condivisione lancia `AbortError`: non è un errore da mostrare.
- Scegliere un file: `<input type="file">` deve essere **attaccato al `document.body`** prima del `click()`,
  e va gestito l'evento `cancel` (vedi `src/lib/file.js`).

## Dati (IndexedDB / Dexie)
- Safari può cancellare i dati di siti non usati da giorni (circa 7) se l'app **non** è sulla Home.
  Chiedere `navigator.storage.persist()` (già in `main.jsx`) e ricordare all'utente di usare l'icona
  sulla Home e fare il backup.
- Dati del sito nel browser e dati dell'app sulla Home sono **separati**: sono due archivi diversi.
- Salvare quando l'app va in background: `visibilitychange` (stato `hidden`) e `pagehide`.
  `beforeunload` su iPhone non è affidabile.
- Cambi di schema: sempre una nuova `db.version(n)`, mai toccare le vecchie.

## Aggiornamenti (service worker)
- Con `vite-plugin-pwa` in `autoUpdate` la nuova versione arriva al riavvio; a volte serve chiudere
  l'app dal multitasking e riaprirla. Dirlo a Kraken dopo ogni pubblicazione.
- Mai mettere in cache risposte di API dinamiche senza pensarci (Bacheca, quando ci sarà).

## Schermo
- Usare `env(safe-area-inset-top/bottom)` per notch e barra Home (`viewport-fit=cover` in `index.html`).
- `theme-color` e `apple-mobile-web-app-status-bar-style` decidono il colore della barra in alto.
- Niente hover come unico modo di vedere una cosa: su iPhone non esiste.

## Audio (per il provino, passo 5)
- `getUserMedia` solo su HTTPS e dopo un tocco; il permesso del microfono nella PWA può essere richiesto
  di nuovo a ogni avvio.
- `MediaRecorder` su Safari registra in **mp4/AAC** (`audio/mp4`), non webm: controllare
  `MediaRecorder.isTypeSupported` e scegliere l'estensione `.m4a`.
- `AudioContext` parte sospeso: `resume()` dentro un tocco. Il tasto muto fisico dell'iPhone può
  silenziare l'audio web.
- Il file si salva con la condivisione (`navigator.share` con `File`) → "Salva su File". Non si manda
  allo studio.
- Un metronomo affidabile si fa con Web Audio programmando i colpi in anticipo (non con `setInterval`).
