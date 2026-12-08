---
name: tecniche-rap
description: Tecniche della scrittura rap in italiano (rime, assonanze, incastri, multisillabiche, schemi delle quartine, metrica e sillabe) con le regole per riconoscerle in un testo. Usala quando lavori a sillabe, rimario, "Analizza" o a qualsiasi spiegazione di tecnica dentro Amit Studio.
---

# Tecniche rap in italiano

Riferimento per progettare e testare la logica di `src/lib/` (sillabe, rime, analisi) e per scrivere
le spiegazioni che l'app mostra all'artista. Le spiegazioni nell'app: brevi, tono da studio, un esempio
vero, niente slang forzato.

## Basi di fonetica italiana (servono a tutto il resto)

- **Vocale tonica**: la vocale accentata della parola. Tutto il riconoscimento delle rime parte da lì.
- **Parole piane** (accento sulla penultima: *strada*), **tronche** (ultima: *città*, *perché*),
  **sdrucciole** (terzultima: *lacrime*, *anima*), **bisdrucciole** (quartultima: *dimenticano*).
  L'italiano scritto non segna l'accento tranne sulle tronche: per le sdrucciole serve un elenco/regole
  (es. suffissi *-abile, -ibile, -ico/-ica, -issimo, -olo* atono, verbi alla 3ª plurale *-ano/-ono* su base
  sdrucciola). La logica della vecchia demo sbaglia qui: ogni regola va coperta da test con parole vere.
- **Dittonghi e iati**: *ie, uo, ia, iu* di solito una sillaba (*pie-de*, *cuo-re*); *mio, via, zio*
  hanno la tonica sulla *i* (iato: *mi-o*). Le finali *-ìa* (*poesìa*, *follìa*) sono piane con tonica *i*.
  Anche questo la demo lo sbaglia.
- **Coda di rima**: dalla vocale tonica alla fine della parola (*strAda* → `ada`, *città* → `à`,
  *lAcrime* → `acrime`).

## Sillabe e metrica

- **Sillabe grammaticali**: divisione da vocabolario (*ca-sa*, *for-te*, *ac-qua*, *gn/gl/sc* non si dividono).
- **Sillabe metriche** (quelle che contano nel flow): in più c'è la **sinalefe** — vocale finale + vocale
  iniziale della parola dopo si fondono (*vita amara* → *vi-ta‿a-ma-ra*, 5 sillabe metriche).
  Nel rap la sinalefe è opzionale: dipende da come lo dici. L'app deve mostrare il conteggio grammaticale
  e, se utile, indicare dove la sinalefe è possibile; non deve imporla.
- Uscita tronca/sdrucciola cambia il conto metrico del verso (tronca +1, sdrucciola −1 rispetto alla piana):
  utile solo come informazione, non come errore.
- A cosa serve all'artista: vedere se due barre che devono "starci" nello stesso spazio hanno lunghezze
  simili. Mostrare il numero, non giudicare.

## Tipi di rima (dal più forte al più debole)

1. **Rima perfetta**: coda identica dalla tonica in poi (*strada / spada*, *città / verità*).
2. **Rima ricca**: perfetta + anche la consonante prima della tonica coincide (*vento / avvento*).
3. **Rima multisillabica / plurisillabica**: più sillabe che rimano in fila, anche su più parole
   (*sto bene / vuoto pieno*: vocali `o-e-e` / `o-ie-o` → parziale; *mano a mano / piano piano*).
   È la tecnica più apprezzata nel rap: va evidenziata per prima.
4. **Rima composta / spezzata**: la rima è divisa tra più parole (*sono qua / so non va*).
5. **Assonanza**: uguali solo le vocali dalla tonica (*mare / pane*, *notte / porte*).
6. **Consonanza**: uguali solo le consonanti dalla tonica (*porta / parte*).
7. **Rima ipermetra / imperfetta**: una parola ha una sillaba in più (*canto / cantano*) — riconoscibile,
   segnalare come "quasi rima".

Rima **sdrucciola** e **tronca**: rare e di effetto, vale la pena segnalarle.

## Posizione delle rime

- **Rima finale**: a fine barra. La base dello schema.
- **Rima interna**: dentro la stessa barra (*ho perso il **sonno**, ma il **mondo** non dorme*).
- **Rima al mezzo**: a metà barra rima con la fine della barra.
- **Incastro**: rime (o assonanze) che si ripetono a catena dentro più barre, spesso in posizioni diverse,
  non solo alla fine. Per riconoscerlo: stessa coda vocalica che compare ≥3 volte in un blocco,
  almeno una non in fine riga. Mostrare le parole evidenziate con lo stesso segno.
- **Rima a catena / anafora sonora**: la rima finale di una barra riappare all'inizio della successiva.

## Schemi delle quartine (blocchi di 4 barre)

Per l'app un **blocco** è il testo tra due righe vuote (vedi `blocchi()` in `src/lib/testo.js`).
Lettera = gruppo di rima della parola finale:

- **AAAA** (monorima) — tipico del rap, martellante.
- **AABB** (baciata) — il più comune.
- **ABAB** (alternata).
- **ABBA** (incrociata).
- **AXAX / XAXA** — solo due barre rimano.
- Blocchi da 2, 6, 8 barre: calcolare lo schema allo stesso modo, senza forzare a 4.

## Altre tecniche da spiegare (ma da NON riconoscere in automatico)

- **Punchline**: chiusura a effetto, gioco di parole che "colpisce". Dipende dal senso: non riconoscibile.
- **Metafora, similitudine, doppio senso, storytelling, flow, cambio di flow**: non riconoscibili con regole.
  L'app lo dice chiaramente ("queste non le posso riconoscere, le senti tu").
- **Allitterazione**: stessa consonante a inizio di parole vicine (*sangue, sudore, soldi*) — questa SÌ è
  riconoscibile con regole semplici.
- **Ripetizione / ritornello**: righe uguali o quasi tra blocchi — riconoscibile.

## Regole per la logica (`src/lib/`)

- Prima i **test con versi veri** (italiani, rap), poi il codice. Ogni caso sbagliato trovato → nuovo test.
- Tutto deterministico, offline, niente AI. Normalizzare: minuscole, apostrofi (*dell'anima*), punteggiatura,
  numeri scritti in cifre (segnalare, non indovinare).
- Meglio non segnalare una rima che segnalarne una falsa: l'artista smette di fidarsi alla prima rima finta.
- Restituire sempre **dove** (riga, parola, posizione) oltre al **cosa**, così l'interfaccia può evidenziare.
- Accenti dubbi (omografi: *àncora/ancòra*, *prìncipi/princìpi*): scegliere il più comune e non andare in errore.
