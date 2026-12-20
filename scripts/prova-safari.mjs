// Prova con il motore di Safari (WebKit) prima di pubblicare: se l'app resta nera, non si pubblica.
// Uso: build fatta in dist/, poi `npm run prova-safari` (con lo stesso BASE_PATH della build).
// Nato il 20/12/2026: Beat pubblicato, sull'iPhone l'app restava nera ("Unable to open cursor").
import { preview } from 'vite';
import { webkit, devices } from 'playwright';

const base = process.env.BASE_PATH || '/';
const server = await preview({ preview: { port: 5199, strictPort: true }, logLevel: 'silent' });
const indirizzo = `http://localhost:5199${base}`;
const browser = await webkit.launch();
const errori = [];
let fallite = 0;

// Safari sull'iPhone a volte non apre i cursori del database: qui li rompiamo apposta.
const cursoriRotti = () => {
  for (const P of [IDBObjectStore.prototype, IDBIndex.prototype]) {
    for (const m of ['openCursor', 'openKeyCursor']) {
      P[m] = function () {
        throw new DOMException('Unable to open cursor', 'UnknownError');
      };
    }
  }
};

async function prova(nome, cosa, { rotti = false } = {}) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  if (rotti) await ctx.addInitScript(cursoriRotti);
  const pagina = await ctx.newPage();
  pagina.setDefaultTimeout(15000);
  const sbagli = [];
  pagina.on('pageerror', (e) => sbagli.push(e.message));
  pagina.on('crash', () => console.log('    (la pagina di WebKit si è chiusa da sola)'));
  try {
    // una prova bloccata non deve fermare tutto
    await Promise.race([cosa(pagina), new Promise((_, ko) => setTimeout(() => ko(new Error('bloccata oltre 60 secondi')), 60000))]);
    if (sbagli.length) throw new Error('errori nella pagina: ' + sbagli.join(' | '));
    console.log('  ok   ' + nome);
  } catch (e) {
    fallite++;
    errori.push(`${nome}: ${e.message.split('\n')[0]}`);
    console.log('  NO   ' + nome + ' -> ' + e.message.split('\n')[0]);
  } finally {
    await Promise.race([ctx.close(), new Promise((ok) => setTimeout(ok, 5000))]);
  }
}

// L'app è partita: si vedono le stanze e non c'è la pagina "non riesce a partire".
async function partita(pagina) {
  await pagina.getByRole('navigation', { name: 'Stanze' }).waitFor({ timeout: 10000 });
  if (await pagina.locator('#errore-avvio').count()) throw new Error(await pagina.locator('#errore-avvio').innerText());
}

async function conUnTesto(pagina) {
  await pagina.goto(indirizzo);
  await partita(pagina);
  // un testo nel database, come quelli di Kraken (scritto con l'app chiusa, come dopo un riavvio)
  await pagina.goto(indirizzo + 'manifest.webmanifest');
  await pagina.evaluate(
    () =>
      new Promise((ok, ko) => {
        const r = indexedDB.open('amit-studio');
        r.onerror = () => ko(r.error);
        r.onsuccess = () => {
          const tx = r.result.transaction('pezzi', 'readwrite');
          tx.objectStore('pezzi').add({ titolo: 'Prova Safari', testo: 'barra uno', finito: 0, beatId: null, creata: 1, modificata: 2 });
          tx.oncomplete = () => {
            r.result.close();
            ok();
          };
          tx.onerror = () => ko(tx.error);
        };
      }),
  );
  await pagina.goto(indirizzo);
  await partita(pagina);
  await pagina.getByText('Prova Safari').first().waitFor({ timeout: 5000 });
}

async function bozza(pagina) {
  await pagina.goto(indirizzo + '#/beat');
  await partita(pagina);
  await pagina.getByRole('tab', { name: 'Fai un beat' }).click();
  await pagina.getByRole('button', { name: /Nuova bozza/ }).click();
  await pagina.locator('.groove-tasto').first().click();
  await pagina.waitForTimeout(700);
  await pagina.locator('header button', { hasText: 'Beat' }).click();
  await pagina.locator('.riga-bozza').first().waitFor({ timeout: 5000 });
}

console.log(`Prova con Safari (WebKit) su ${indirizzo}`);
await prova("L'app si apre e mostra i testi", conUnTesto);
await prova("L'app si apre con i cursori rotti (come sull'iPhone)", conUnTesto, { rotti: true });
await prova('Beat: nuova bozza, groove, torna alla lista', bozza);
await prova('Beat con i cursori rotti', bozza, { rotti: true });

await Promise.race([browser.close(), new Promise((ok) => setTimeout(ok, 10000))]);
server.httpServer.close();
if (fallite) {
  console.log(`\n${fallite} prove fallite: NON pubblicare.\n` + errori.join('\n'));
  process.exit(1);
}
console.log('\nTutte le prove con Safari passate.');
process.exit(0);
