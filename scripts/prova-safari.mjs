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
  // un testo scritto con l'app, come fa Kraken
  await pagina.getByRole('button', { name: 'Nuovo testo' }).click();
  await pagina.locator('.campo-titolo').fill('Prova Safari');
  await pagina.locator('textarea').first().fill('prima barra della prova');
  await pagina.waitForTimeout(1200);
  await pagina.locator('button.tasto-testo', { hasText: 'Testi' }).click();
  await partita(pagina);
  // riaperta da capo: il testo deve esserci ancora
  await pagina.goto(indirizzo + '#/');
  await pagina.reload();
  await partita(pagina);
  await pagina.getByText('Prova Safari').first().waitFor({ timeout: 8000 });
}

async function bozza(pagina) {
  await pagina.goto(indirizzo + '#/beat');
  await partita(pagina);
  await pagina.getByRole('tab', { name: 'Fai un beat' }).click();
  await pagina.getByRole('button', { name: /Nuova bozza/ }).click();
  await pagina.locator('.groove-tasto').first().click();
  // i fogli delle scelte si aprono sullo schermo anche in fondo alla pagina (20/12/2026 finivano fuori vista)
  await pagina.locator('.tonalita-tasto').click();
  const foglio = await pagina.getByRole('dialog', { name: 'Tonalità' }).boundingBox();
  const alto = pagina.viewportSize().height;
  await pagina.waitForTimeout(600);
  const dopo = await pagina.getByRole('dialog', { name: 'Tonalità' }).boundingBox();
  if (!foglio || !dopo || dopo.y > alto - 100) throw new Error('il foglio Tonalità non si vede sullo schermo');
  await pagina.getByRole('dialog', { name: 'Tonalità' }).locator('.foglio-annulla').click();
  // accordi, 808 e suono (tappa 2)
  await pagina.getByRole('button', { name: 'Dark' }).click();
  await pagina.getByRole('button', { name: 'Segui gli accordi' }).click();
  await pagina.getByRole('button', { name: 'Suona' }).click();
  await pagina.waitForTimeout(1500);
  await pagina.getByRole('button', { name: 'Ferma' }).click();
  // melodia e Manda al producer (tappa 3): i file .wav e .mid si preparano
  await pagina.locator('.griglia-melodia .passo').first().click();
  await pagina.getByRole('button', { name: 'Manda al producer' }).click();
  await pagina.getByText('File pronti').waitFor({ timeout: 20000 });
  await pagina.getByRole('dialog', { name: 'File pronti' }).locator('.foglio-annulla').click();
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
