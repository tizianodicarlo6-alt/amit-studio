# Ricerca: registrazione voce e mix (8/12/2026)

App studiate: GarageBand iOS, Logic Pro iPad, BandLab, Rapchat, Voloco, Ferrite, Koala.

## Idee da adattare
1. **Testo a schermo mentre registri**, grande, scorre da solo, riga corrente evidenziata. (Safari ok, costo basso)
2. **Count-in** di 1-2 battute sul BPM del beat. (ok, basso)
3. **Loop di una sezione, una take per giro**, poi scegli la migliore. (ok, medio)
4. **Punch-in semplice**: rifai solo le righe sbagliate, con 2 s di pre-roll. (ok, serve compensare la latenza)
5. **Taratura della latenza**: clic → microfono → misura scarto → sposta la voce. (ok, da provare per versione iOS)
6. **Mix con 3-4 manopole**: volume voce/beat, presenza, riverbero, limitatore finale; dosi regolabili. (Web Audio standard)
7. **Doppie e ad-lib come livelli** sotto la principale, più bassi. (ok, medio)
8. **Export WAV** della voce sola e del mix, con il foglio di condivisione. (ok, basso)

## Limiti Safari
- Autotune in tempo reale: costoso e incerto; al massimo dopo la take.
- Monitoraggio in cuffia con effetti: ritardo percepibile.
- Bluetooth/AirPods: troppo ritardo per registrare, dirlo all'utente.
- Comping a strisciate tipo Logic: troppo per un telefono.
- Registrare a schermo bloccato: probabilmente si interrompe (da verificare).
- getUserMedia con `echoCancellation`, `noiseSuppression`, `autoGainControl` a false (eco su iOS gracchia,
  WebKit 326286 / 225880). Per WAV meglio audio grezzo via AudioWorklet invece di MediaRecorder.

## Errori da evitare
1. Perdere la take (lamentela n.1 su Rapchat/BandLab): salvare a pezzi mentre si registra, recupero se l'app si chiude.
2. Separare scrittura e registrazione: il beat deve girare anche dentro la nota.
3. Effetti tutto-o-niente e autotune sempre acceso: partire con voce pulita.
4. Funzioni nascoste e troppi controlli.
5. Account/cloud/abbonamenti obbligatori.
