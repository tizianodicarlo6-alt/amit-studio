// Salvataggio su file. Su iPhone usa il foglio di condivisione (da lì "Salva su File");
// dove non c'è, scarica il file.

export async function salvaFile(nome, contenuto, tipo = 'text/plain') {
  const blob = new Blob([contenuto], { type: tipo.startsWith('text/') ? `${tipo};charset=utf-8` : tipo });
  const file = new File([blob], nome, { type: tipo });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: nome });
      return 'condiviso';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'annullato';
      // se la condivisione fallisce per altri motivi, si prova a scaricare
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'scaricato';
}

/** Apre la scelta di un file e ne restituisce il testo (null se annullato). */
export function scegliFile(accetta = '.json,application/json') {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accetta;
    input.style.display = 'none';
    // Su alcune versioni di iOS il campo deve stare nella pagina, altrimenti la scelta non arriva.
    document.body.appendChild(input);
    const fine = (valore) => {
      input.remove();
      resolve(valore);
    };
    input.addEventListener('change', async () => {
      const f = input.files && input.files[0];
      fine(f ? await f.text() : null);
    });
    input.addEventListener('cancel', () => fine(null));
    input.click();
  });
}
