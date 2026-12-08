# Ricerca: beat e bozze di beat (8/12/2026)

App studiate: FL Studio Mobile, Koala Sampler, Ableton Note, Groovebox, BandLab, Auxy, iMPC Pro 2, Splice Create/Bridge, HumBeatz/VoxBeat.

Per un'idea in 2 minuti servono: suoni pronti, griglia da 1-2 battute, riempimenti rapidi ("ogni 2 step"),
swing con un cursore, tempo calcolato da solo. Frustrano: latenza dei pad, niente annulla, suoni a pagamento,
condivisione legata a un solo programma.

## Idee da adattare
1. **Griglia a 16 step** come strumento principale (kick, snare, hi-hat, open hat, clap, 808): le note partono dal
   clock audio, aggira la latenza del tocco in Safari. (medio)
2. **Due kit essenziali: trap e boom bap**, campioni prodotti da Amit = identità dello studio. (basso, servono i campioni)
3. **808 con le note**: riga dove ogni step ha altezza (scorri su/giù) e durata; `playbackRate`. (medio)
4. **Swing con un cursore + rullate hi-hat**: pressione lunga sullo step → ripete 2/3/4 volte. (basso)
5. **Tap tempo e BPM grande**; ricavare il tempo da un provino vocale. (basso)
6. **Annulla sempre disponibile + salvataggio automatico.** (basso)
7. **Memo vocale nella bozza**: 10-20 s di melodia canticchiata o ritmo a voce allegati al pattern; NON convertirlo
   in note (precisione scarsa). Il producer ascolta e rifà. (basso)
8. **"Manda al producer" come file**: WAV del loop (OfflineAudioContext) + MIDI + nota con BPM/swing/kit/riferimenti,
   via `navigator.share`. Il producer non deve avere l'app. (medio)

## Rischi Safari
- Web Audio muto con l'interruttore silenzioso: `navigator.audioSession.type = 'playback'` (WebKit 221334).
- iOS 26: PWA sulla Home muta al ritorno dallo sfondo (WebKit 291892, forse risolto in 26.2). Provare presto sull'iPhone.

## Errori da evitare
1. Pad a dito come unico input (latenza).
2. Niente annulla, cancellazioni con un gesto accidentale.
3. Suoni a pagamento e librerie enormi: si passa il tempo a scegliere.
4. Diventare una DAW (mixer, scene, AI che genera): la bozza serve solo a comunicare l'idea.
5. Condivisione chiusa (formato proprietario, cloud con account).
