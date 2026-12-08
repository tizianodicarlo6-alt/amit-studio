# Progetto: il laboratorio Amit Studio (bozza da approvare, 8/12/2026)

Basato su: ricerche in `docs/ricerca/` (registrazione, beat, scrittura) e studio completo della V2.

## L'idea in una riga
Un laboratorio personale nel telefono: **ogni pezzo ha la sua stanza** (testo, beat, voce), e intorno ci sono
gli strumenti per trovare ispirazione e allenarsi. Tutto resta sul telefono dell'artista.

## Cosa non ripetiamo della V2 (il disordine)
- Scrivere in 3 posti diversi → **un solo editor**, sempre lo stesso.
- Nuova nota/vocale da 4 punti → **un solo tasto +** per catturare.
- Nanana in 3 posti → **uno solo**, dentro Ispirazione e dentro il pezzo.
- Tracce / Progetti / Finite su tre schede → **una lista di Pezzi** con lo stato.
- Pitch, registrazione e metronomo doppi in studio e bozza → **un solo motore audio**.
- Gamification (livelli, mana, classifica, fuoco) → **fuori**. Al suo posto un diario discreto.
- Due app in una (pubblico/soci) → **una sola app personale**. Messaggi tra soci fuori; la Bacheca arriverà dopo.

## Come ci si muove (barra in basso, 4 stanze + il +)

| Stanza | Cosa c'è |
|---|---|
| **Pezzi** | In alto "Riprendi da dove eri". Poi le **Idee** sciolte (note, vocali, melodie) e i **Pezzi** con lo stato (idea, scrittura, registrato, finito). |
| **Ispirazione** | Spunto del giorno (parola + tema + vincolo), Freestyle (parole italiane a tempo sul beat), Catena di rime, Butta tutto, Nanana. |
| **+** (al centro) | Cattura veloce: scrivi, vocale o melodia canticchiata. Finisce nelle Idee, poi la porti in un pezzo. |
| **Beat** | La tua libreria di beat (importi un file: BPM e tonalità li trova da solo) e le **bozze** fatte con la griglia. |
| **Tu** | Il tuo profilo d'artista, il diario (giorni in cui hai scritto nel mese), backup, impostazioni (cuffie, ritardo). |

## La stanza di un pezzo (il cuore)
Un pezzo ha tre schede: **Testo · Beat · Voce**.
- **Testo**: titolo a parte; blocchi con etichetta visibile (Strofa, Ritornello…) proposta dall'app;
  **sillabe accanto a ogni riga**; **rime colorate** con un tasto per spegnerle; **tocchi una parola → rimario**
  (perfette e imperfette separate, anche slang); **il beat gira sotto il testo** con play/stop/ripeti grandi;
  vocale legato a una riga (l'audio segue la strofa se la sposti).
- **Beat**: scegli dalla libreria o da una bozza; BPM e tonalità; mappa delle sezioni del beat.
- **Voce** (lo studio): testo grande che scorre con la riga evidenziata; conteggio prima di partire;
  **loop di una sezione con una take per giro**, poi scegli la migliore; **rifai solo le righe sbagliate** (punch-in);
  **doppie e ad-lib** come livelli; **mix con 4 manopole** (voce/beat, presenza, riverbero, livellatore);
  taratura del ritardo; avviso "AirPods/Bluetooth hanno troppo ritardo"; **salva WAV sul telefono** (voce sola o mix).
  Ogni take si salva a pezzi mentre registri: non si perde.

## La bozza di beat (per i producer)
Griglia a 16 step (kick, snare, hat, open hat, clap, 808), **808 con le note**, swing con un cursore,
rullate di hi-hat con pressione lunga, tap tempo, **annulla sempre**, **memo vocale** allegato (canticchi la melodia,
il producer ascolta), **"Manda al producer"**: WAV + MIDI + scheda con BPM/swing/kit, col foglio di condivisione.
Il producer non deve avere l'app.

## Cosa riusiamo dalla V2 (codice che funziona e ha test)
`italiano.js` (sillabe, rime), `rimario.js` + `words-it.txt`, `analysis.js` (BPM, tonalità), `pitch.js`, `wav.js`,
`studio/engine.js` (registrazione precisa su Safari, calibrazione, mix offline), `studio/fx.js` (effetti),
`studio/timeline.js` (testo che scorre, punch-in), `bozza/music.js`, `bozza/synth.js`, `bozza/midi.js`,
`bozza/pitchTrack.js` (melodia canticchiata), `useRecorder.js`, la parte di `db.js` che ricollega il database.
Prima di usarli: test sull'accento di sdrucciole e dittonghi (skill `tecniche-rap`).

## Grafica
Bianco e nero Amit; titoli Anton condensati; testo col carattere dell'iPhone; etichette mono piccole;
tasto + rotondo. Il colore solo dai contenuti (rime colorate, eventi). Niente card tutte uguali, niente emoji.

## Ordine di costruzione (ogni tappa la provi sull'iPhone)
- **A. Fondamenta**: nuova navigazione, Pezzi + Idee + cattura veloce, editor con sillabe, rime colorate,
  rimario e beat sotto il testo. I testi di adesso passano nelle Idee senza perdere nulla.
- **B. Voce**: lo studio di registrazione.
- **C. Beat**: libreria e bozza a griglia, "Manda al producer".
- **D. Ispirazione**: spunto del giorno, freestyle, catena, butta tutto, nanana.
- **E. Dopo**: Analizza, diario, Bacheca, prenota una sessione.

## Da decidere con Kraken
1. **Parliamone** (chat con un'intelligenza artificiale online, nella V2 con Groq/Supabase): tenerla o no?
   Le regole attuali dicono "niente AI, funziona offline".
2. **Suoni della bozza**: sintetizzati (come V2, pronti subito) o campioni registrati da Amit (più identità, servono i file)?
