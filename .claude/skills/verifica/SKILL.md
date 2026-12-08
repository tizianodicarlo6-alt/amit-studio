---
name: verifica
description: Controlla che Amit Studio funzioni prima di pubblicare - test automatici, versione per GitHub Pages e prova nel browser a misura di iPhone con screenshot. Usala dopo ogni modifica al codice e prima di ogni push.
---

# Verifica di Amit Studio

Esegui tutti i passi e mostra a Kraken le prove, non solo "fatto". Su Windows, nella shell Bash, Node non è nel PATH:
metti `export PATH="$PATH:/c/Program Files/nodejs"` davanti ai comandi npm/npx.

1. **Test**: `npm test`. Riporta quanti passano e quanti falliscono. Se uno fallisce, fermati e sistemalo.
2. **Versione da pubblicare**: `BASE_PATH=/amit-studio/ npx vite build`. Deve finire con "built" e senza errori.
3. **Prova nel browser**:
   - fai una build normale (`npx vite build`) e avvia l'anteprima in background:
     `npx vite preview --port 4317 --strictPort`;
   - apri http://localhost:4317/ nel browser integrato, con la dimensione "mobile" (375x812);
   - prova il percorso toccato dalla modifica, più quello base: tocca +, scrivi una quartina con un titolo,
     torna alla lista, cerca una parola, apri la nota;
   - controlla la console del browser: nessun errore rosso, a parte la registrazione del service worker,
     che nell'anteprima locale può fallire ed è normale;
   - fai uno screenshot delle schermate toccate e mostralo.
4. **Pulizia**: riporta il browser alla dimensione normale e ferma l'anteprima.
5. **Resoconto** in italiano semplice:
   - cosa hai provato e cosa funziona;
   - cosa NON hai potuto provare: tastiera vera dell'iPhone, "Salva su File", aggiunta alla schermata Home, audio.
     Quelle cose le prova Kraken sul telefono.

Se la modifica è grande, dopo la verifica fai rileggere il codice all'agente `revisore`.
