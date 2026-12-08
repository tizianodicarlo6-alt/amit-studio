---
name: marchio-amit
description: Guida al marchio di Amit Studio (colori, caratteri, tono dei testi, cosa fare e cosa evitare per non sembrare un'app fatta da un'IA). Usala prima di toccare grafica, testi dell'interfaccia, icone, schermate nuove o materiale di lancio.
---

# Marchio Amit Studio

Amit Studio è uno studio di registrazione, mix e master a Roma (Instagram @amitrecording), con eventi
ogni mese (contest rap, live). L'app deve sembrare uscita dallo studio, non da un generatore.

## Costanti

- **Bianco e nero.** Variabili in `src/styles.css`: `--nero #0a0a0a`, `--superficie #141414`,
  `--bordo #262626`, `--linea #1c1c1c`, `--panna #efe9df` (il bianco, leggermente caldo, come carta),
  `--tenue #8a857c`, `--spento #57534d`, `--pericolo #ff5c57` (solo per eliminare).
- **Logo AMS gotico/blackletter**, bianco su nero (`public/icon-512.png`). Non ridisegnarlo, non colorarlo,
  non metterci effetti.
- **Caratteri**:
  - titoli: **Anton** (`--titoli`), maiuscolo, condensato, grande — come "CONTEST RAP", "LISTINO PREZZI";
  - etichette: **IBM Plex Mono** (`--mono`) piccolo, maiuscolo, spaziato (classe `.etichetta`);
  - testo e scrittura: il **carattere di sistema dell'iPhone** (`--testo`, San Francisco come in Note), mai sotto
    16px nei campi di testo. IBM Plex Sans è stato bocciato da Kraken ("fa schifo").
- Tasto per creare: **+ piccolo e rotondo** in basso a destra, come in Note. Niente barre-tasto enormi.
- **Angoli vivi**, righe sottili come separatori, molto nero. Niente ombre morbide.
- **Il colore non è del marchio.** Ogni evento ha il colore della sua serata (rosa per il contest #05,
  verde per il #04, rosso per il 30/10). Il colore entra nell'app solo attraverso i contenuti
  (es. una card evento nella Bacheca), mai nell'interfaccia fissa.

## Tono dei testi

- Professionale, da studio di registrazione: chiaro, asciutto, rispettoso del lavoro dell'artista.
- Parole del mestiere quando servono (barra, blocco, provino, take, mix), spiegate se non ovvie.
- Niente slang forzato, niente emoji, niente punti esclamativi a raffica.
- Niente frasi da marketing: vietati "libera la tua creatività", "porta il tuo rap al livello successivo",
  "la tua musica, il tuo modo", "potenziato da…", "rivoluzionario".
- Messaggi vuoti/di aiuto brevi e concreti: "Il primo testo parte da qui." va bene.

## Per non sembrare fatta da un'IA

Da evitare (sono i segni tipici dei modelli generici):
- sfumature/gradienti, glassmorphism, bagliori, colori viola/blu "tech";
- card tutte uguali con angoli molto arrotondati e ombra;
- set di icone di serie (Heroicons, Lucide, Material) — le icone sono disegnate a mano in
  `src/components/Icona.jsx`, poche e semplici;
- emoji come icone;
- testi centrati ovunque, troppi titoletti, "hero" con slogan;
- animazioni decorative senza scopo.

Da fare:
- gerarchia forte: un titolo enorme in Anton, il resto piccolo e ordinato;
- dettagli da studio (etichette mono tipo nastro/scheda tecnica, numeri come contatori);
- densità giusta: la scrittura occupa lo spazio, i controlli si fanno da parte;
- ogni elemento deve servire a scrivere o a chiudere pezzi; se non serve, via.

## Controllo prima di consegnare una schermata

1. Solo bianco/nero/grigi del marchio (colore solo da contenuti)?
2. Titoli Anton maiuscoli, etichette mono spaziate, testo Plex Sans?
3. Nessuna frase da marketing, nessuna emoji?
4. Se la mostrassi a un rapper senza dire nulla, penserebbe "l'ha fatta uno studio" o "l'ha fatta un'IA"?
