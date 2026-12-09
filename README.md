# Gadget RMI

Web app (e app per iPhone/Android con Expo) per gestire il magazzino dei gadget della Rappresentanza Militare Italiana a Eglin AFB. I dati stanno su **Supabase**; la web app è pubblicata su **GitHub Pages**.

## Funzioni

- **Catalogo acquirenti** (pubblico, nessun login): foto, prezzo e disponibilità. Gli acquirenti possono inviare una richiesta d'acquisto. Costi, margini e quantità esatte non vengono mai mostrati.
- **Area amministratore** (login con email e password):
  - **Magazzino:** giacenze con foto e filtri.
  - **Movimenti:** carico, vendita, prestito/reso, omaggio, rettifica, con data, quantità e destinatario.
  - **Guadagni:** ricavi, margine sul venduto, utile netto al netto delle spese di realizzazione ed extra.
  - **Destinatari:** chi ha ricevuto cosa.
  - **Esportazione CSV**, per la relazione annuale.
  - **Avvisi scorta bassa.**
  - **Richieste:** compaiono subito sullo schermo dell'amministratore (Supabase Realtime) e si evadono con un tocco, registrando la vendita.

## Sicurezza

- Le regole RLS di Supabase impediscono a chi non è amministratore di leggere o modificare i dati.
- I movimenti passano solo da funzioni SQL, che bloccano il gadget e controllano le scorte sul server.
- **Chi è amministratore:** utenti con email confermata presente nella tabella `admin_email`. Da Impostazioni → Amministratori si abilitano altri indirizzi; quella persona poi sceglie "Primo accesso" e crea la sua password.
- **Il catalogo pubblico** usa solo le funzioni `catalogo()`, `valuta()` e `invia_richiesta()`.

## Struttura

```
supabase/
  migrations/0001_gadget_rmi.sql       tabelle, RLS, viste, funzioni
  migrations/0002_storage_realtime.sql bucket foto, Realtime sulle richieste
  tests/schema.test.mjs                test dello schema su PostgreSQL (PGlite): npm test
src/
  app/                 schermate (Expo Router)
  data/supabase.ts     client Supabase (URL e chiave da .env)
  data/api.ts          tutte le operazioni sui dati
  providers/           sessione e impostazioni
  hooks/use-avvisi-richieste.ts  popup e notifiche per le nuove richieste
.github/workflows/pages.yml        pubblicazione su GitHub Pages
```

## Configurazione

1. **Database.** Su Supabase applica in ordine i file di `supabase/migrations`, poi abilita il primo amministratore:
   ```sql
   insert into public.admin_email (email) values ('tua.email@esempio.com');
   ```
2. **Autenticazione** (Supabase → Authentication → URL Configuration):
   - *Site URL:* `https://<account>.github.io/rmi-gadget/`
   - *Redirect URLs:* lo stesso indirizzo.
   - Lascia attiva la conferma email: serve per la sicurezza degli amministratori.
3. **`.env`:** compila `EXPO_PUBLIC_SUPABASE_URL` ed `EXPO_PUBLIC_SUPABASE_KEY`, la chiave *publishable*, pensata per stare nell'app.
4. **GitHub Pages:** in Settings → Pages scegli *Source: GitHub Actions*. Ogni push su `main` pubblica la web app.

## Sviluppo

```bash
npm install
npx expo start      # web: premi "w"; telefono: Expo Go
npm test            # test dello schema del database
```

Nell'app per telefono le notifiche di sistema richiedono una development build (`npx eas-cli@latest build --profile development`).
