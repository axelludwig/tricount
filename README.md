# Tricount (en mieux)

Application de **partage de depenses** entre amis, refaite proprement, avec un
**assistant IA** : on peut piloter l'appli en langage naturel grace a
[IAAPY](../IAAPY) (l'API IA maison).

> « Axel a paye 42,50 de courses pour tout le monde » → la depense est creee,
> les soldes et les remboursements se recalculent tout seuls.

## Fonctionnalites

- Groupes (tricounts) avec membres et devise
- Depenses : payeur + repartition **egale**, **ponderee** (parts) ou **montants exacts**
- Calcul des **soldes** (qui a avance / qui doit) en centimes, sans erreur d'arrondi
- **Reglement minimal** : qui rembourse qui en un minimum de virements
- **Assistant IA** : ajout de depenses / membres par phrases, via IAAPY
- Interface web legere (zero framework) + API REST
- Persistance JSON (aucune dependance native) — remplacable par SQLite plus tard

## Architecture

```
Navigateur (public/)  ──►  API Node/Express (src/)  ──►  IAAPY (Flask, OpenAI)
                                   │
                              data/tricount.json
```

- `src/domain/`   — logique metier pure (argent en centimes, soldes, reglement) + tests
- `src/services/` — groupes/depenses, client IAAPY, orchestration de l'assistant
- `src/routes/`   — API REST
- `src/db/`       — persistance JSON atomique

## Demarrage

```bash
npm install
cp .env.example .env     # ajuster si besoin (port, URL IAAPY)
npm start                # http://localhost:3000
```

Pour l'assistant IA, **IAAPY doit tourner** (dossier `../IAAPY`) :

```bash
cd ../IAAPY
pip install -r requirements.txt
python app.py            # http://127.0.0.1:5000
```

La cle API et l'URL d'IAAPY se configurent dans `.env`
(`IAAPY_URL`, `IAAPY_API_KEY`). Le reste de l'appli (groupes, depenses,
soldes) fonctionne **sans** IAAPY.

## Tests

```bash
npm test
```

## API (extrait)

| Methode | Route                                   | Role                              |
|---------|-----------------------------------------|-----------------------------------|
| GET     | `/api/groups`                           | Liste des groupes                 |
| POST    | `/api/groups`                           | Creer un groupe                   |
| GET     | `/api/groups/:id`                       | Detail + soldes + reglement       |
| POST    | `/api/groups/:id/members`               | Ajouter un membre                 |
| POST    | `/api/groups/:id/expenses`              | Ajouter une depense               |
| DELETE  | `/api/groups/:id/expenses/:expenseId`   | Supprimer une depense             |
| POST    | `/api/groups/:id/assistant`             | Commande en langage naturel (IA)  |

### Exemple : ajouter une depense

```json
POST /api/groups/:id/expenses
{
  "description": "Courses",
  "amount": 42.5,
  "paidBy": "Axel",
  "category": "Courses",
  "split": { "type": "equal" }
}
```

### Exemple : assistant IA

```json
POST /api/groups/:id/assistant
{ "message": "Marie a avance 60e de resto, a partager entre Marie et Axel" }
```

## Cote IAAPY

Une route `POST /tricount/parse-command` a ete ajoutee (blueprint
`tricount.py`). Elle transforme un message + le contexte du groupe en action
JSON structuree (`add_expense`, `add_member`, `list_balances`, `none`) via
`gpt-4o-mini` en mode JSON.
