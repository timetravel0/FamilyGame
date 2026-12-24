# Server di sviluppo (facoltativo)

Il gioco pubblicato è statico e non ne ha bisogno: per provarlo basta `npm run dev` dalla radice.
Questo server serve solo a chi vuole salvare le modifiche dell'editor in un database SQLite locale.

```bash
cd project
npm install
npm start        # http://localhost:3000
```

| Metodo | Indirizzo | Cosa fa |
|---|---|---|
| `GET` | `/runtime.js` | dice al gioco e all'editor che il server c'è |
| `GET` `POST` `DELETE` | `/api/terrain` | terreno, stelle e nemici |
| `GET` `POST` `DELETE` | `/api/sprites` | disegni personalizzati |

I dati stanno in `project/game-data.db`, creato da solo ed escluso da git. L'editor ne tiene
sempre una copia anche nel browser.
