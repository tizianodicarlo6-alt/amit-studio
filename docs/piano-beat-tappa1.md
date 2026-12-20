# Piano — Beat, tappa 1: pad e griglia (20/12/2026, da approvare)

Scelte di Kraken (20/12): suoni della V2 per partire; pad dal vivo messi a tempo sul passo più vicino, poi si sistemano a mano;
tappa 1 = pad + griglia 16 passi + BPM + swing + annulla. 808 con le note e "Manda al producer" nella tappa 2.

## Cosa vede Kraken
- Stanza Beat: sotto la libreria, la sezione **Bozze** (lista + "Nuova bozza") al posto del cartello "In costruzione".
- Pagina bozza (`#/bozza/:id`): titolo, BPM grande (tocca per scrivere, o tap tempo), Play/Stop, swing con un cursore, Annulla.
- **6 pad grandi** (Cassa, Rullante, Clap, Hi-hat, Open hat, Perc): li tocchi e suonano subito.
- **REC**: col loop che gira, ogni colpo sui pad finisce nella griglia sul passo più vicino.
- **Griglia 6 × 16** sotto i pad: tocchi un quadratino per accendere o spegnere; il passo che suona si illumina.
- **Groove pronti** (Trap, Drill, Boom bap, R&B, Lo-fi, dalla V2) per partire da qualcosa. Svuota con il Foglio dal basso, non con confirm().
- Tutto si salva da solo; bianco e nero, Bebas per BPM e titoli.

## Come è fatto
1. `src/lib/bozza.js` — logica pura, **test prima** (`bozza.test.js`): bozza nuova, accendi/spegni passo,
   passo da un tempo (passo più vicino, con lo swing e il giro del loop), tempi dei passi con lo swing, annulla (storia), groove pronti.
2. `src/lib/suoniBatteria.js` — i 6 suoni della V2 (`synth.js`) preparati una volta come audio pronto;
   il loop suona con l'orologio dell'audio (preciso), i pad partono subito; funziona anche col tasto silenzioso.
3. Database **versione 6** con la tabella `bozze` (le vecchie versioni non si toccano) + `backup.js` e il suo test.
4. `BozzaPage.jsx` + sezione Bozze in `BeatPage.jsx` + stili.
5. Controlli: `npm test`, build come online, `/verifica` a misura di iPhone, `revisore`, poi push.

## Da provare sull'iPhone (non si vede dal computer)
Ritardo dei pad al tocco, suono col tasto silenzioso, l'app che torna dallo sfondo senza restare muta.
