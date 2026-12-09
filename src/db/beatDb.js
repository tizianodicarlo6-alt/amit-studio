// Importa un file audio come beat: titolo e produttore dal nome, BPM e tonalità li trova da solo.
import { nuovoBeat } from './db.js';
import { analyzeAudio, guessMime, parseBeatName } from '../lib/audio.js';

/** Apre la scelta di un file audio e restituisce il File (null se annullato). */
export function scegliAudio() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'audio/*,.mp3,.wav,.m4a,.aac,.aif,.aiff,.flac,.ogg';
    input.style.display = 'none';
    // Su alcune versioni di iOS il campo deve stare nella pagina, altrimenti la scelta non arriva.
    document.body.appendChild(input);
    const fine = (f) => {
      input.remove();
      resolve(f);
    };
    input.addEventListener('change', () => fine((input.files && input.files[0]) || null));
    input.addEventListener('cancel', () => fine(null));
    input.click();
  });
}

export async function importaBeat(file) {
  const mime = guessMime(file);
  const nome = parseBeatName(file.name);
  let info = { duration: 0 };
  try {
    info = await analyzeAudio(file);
  } catch (e) {
    console.error('Analisi del beat non riuscita', e);
  }
  const blob = new Blob([await file.arrayBuffer()], { type: mime });
  return nuovoBeat({
    blob,
    mime,
    titolo: nome.title,
    produttore: nome.producer,
    bpm: nome.bpm || (info.bpm ? Math.round(info.bpm) : null),
    tonalita: info.key || '',
    durata: info.duration || 0,
  });
}
