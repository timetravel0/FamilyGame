# AGENTS.md — Famiglia in Avventura (Family Adventure)

Repo gioco HiddenBytes. Queste regole sono permanenti e valgono per ogni
agente (umano o AI) che tocca questo repo, anche se non legge le istruzioni
globali di Daniele. In caso di conflitto con un prompt di lavoro, queste
regole vincono e il conflitto va segnalato, non aggirato in silenzio.

## Grafo sempre aggiornato

- Ogni versione, milestone o verdetto aggiorna **nella stessa passata** il
  Knowledge Graph Notion "Knowledge Graph — Software House": nodo Progetto
  (Stato, Evidenza con versione/commit/badge, Prossimo passo) e nodi
  collegati (Tecnica/Prompt/Decisione/Gate/Release). Mai duplicati:
  aggiornare il nodo esistente.
- Lavoro con il grafo indietro rispetto al repo **non è chiuso, è un
  difetto**. Prima di dichiarare fatto: repo, live e grafo dicono la
  stessa cosa.
- Lo stesso vale per la memoria: fatti durevoli, decisioni e correzioni si
  registrano nella stessa passata, senza duplicare gli argomenti.

## Codice modulare, documentazione consistente

- Moduli a responsabilità singola, confini espliciti, interfacce
  dichiarate: niente monolite dove una modifica ne rompe tre. (Nei giochi
  single-file: sezioni delimitate e nominate, stessa disciplina.)
- Ogni modulo è documentato dove vive: scopo, ingressi/uscite, decisioni,
  residuali. Un'unica fonte di verità, aggiornata **nella stessa passata**
  del codice.
- Codice senza documentazione allineata, o documentazione che descrive un
  codice che non esiste più, è un difetto da chiudere, non un dettaglio.

## Splash canonica HiddenBytes

- Il gioco si apre con la **stessa splash di tutti i giochi HiddenBytes**:
  logo HiddenBytes protagonista al centro, in basso il link toccabile
  `worlds.hiddenbytes.dev` per tornare allo store, stessa composizione,
  stessi tempi brevi (~1 s, tap per saltare). Nessuna eccezione per
  genere o collezione.
- Fonte unica: snippet versionato `docs/splash/hiddenbytes-splash.html`
  in `timetravel0/hiddenbytes-worlds` (versione corrente dichiarata in
  `data-hb-splash`). Si copia tale e quale come primo elemento in
  `<body>`: mai restyling, mai fork locali, mai tempi/testi propri.
- Splash assente, diversa o con link sbagliato è un **difetto di
  formato**. Quando lo snippet sale di versione, questo gioco si
  riallinea nella stessa passata e il grafo lo registra.

## Privacy sulle superfici servite

- **Zero** nome dell'autore, nomi di famiglia, luoghi reali riconoscibili
  (città, vie, posti) su tutto ciò che viene servito: HTML, JS (commenti
  inclusi), JSON, asset, metadati. Nomi inventati, sempre.
- Prima di dichiarare pulito: grep sul servito dei termini vietati, zero
  occorrenze. Il contenuto del repo (docs interne) è un'altra cosa, ma
  README pubblici seguono la stessa regola.

## Commit e deploy Cloudflare

- Questo repo è auto-deployato da Cloudflare Workers Builds a ogni merge
  su `master`: **commit puliti, mai `[skip ci]`** (Workers Builds lo
  onora e salta il deploy: merge ≠ live).
- La build vive nel repo (`wrangler.jsonc` / script di build), non nelle
  impostazioni dashboard: un clone fresco deve deployare da solo.
- Cambiamenti raggruppati in pochi commit; test locali prima del push.

## Badge = gate iPhone

- Ogni release aggiorna il badge di versione visibile in gioco (e
  `version.json`/`health` se presenti) nella stessa passata.
- **Merge ≠ live, badge ≠ qualità, Chromium ≠ iPhone.** Live si dichiara
  solo col badge giusto letto sul sito pubblico; chiuso si dichiara solo
  dopo che Daniele ha giocato su iPhone col badge giusto e dato il
  verdetto. Fino ad allora: residuali dichiarati, niente "fatto".
- Si gioca end to end, non si conta: audit e test non sostituiscono
  l'esperienza giocata. Difetti a classe, corretti in un colpo solo.

## Definition of done

Implementato · testato · badge live verificato · giocato end to end ·
residuali dichiarati · giudizio iPhone di Daniele · grafo e memorie
aggiornati nella stessa passata. Manca uno: non è done.

## Famiglia: niente monetizzazione

- Splash canonica sì; **supporter, ads e pagamenti MAI** in questo
  gioco né nella sua scheda Worlds: è il gioco di famiglia, gratuito
  e senza vetrine commerciali. Nessuna eccezione senza decisione
  esplicita di Daniele.
- Eroi solo con nomi generici (Papà/Mamma/Bimbo/Teen): zero nomi di
  famiglia reali, zero luoghi reali sulle superfici servite.
