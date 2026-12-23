# Solveur CP-SAT (OR-Tools)

Génération automatique d'emplois du temps : contraintes dures **D1–D11** et souples **S1–S7**.

## Prérequis

- Python 3.9+ **64 bits**
- À la racine du dépôt :

```bash
python -m pip install -r requirements.txt
```

Sans OR-Tools, l’API admin `POST /api/admin/solver/drafts` renvoie une erreur explicite.

Variables d’environnement Laravel (optionnel) :

| Variable | Défaut |
| --- | --- |
| `SOLVER_PYTHON` | `python` |
| `SOLVER_SCRIPT` | `../solver/solver.py` (relatif au dossier `backend`) |
| `SOLVER_TIMEOUT` | `120` |

## Usage CLI

```bash
python solver/solver.py input.json output.json
```

Exemple fourni :

```bash
python solver/solver.py solver/example_input.json solver/example_output.json
```

Code de sortie : `0` si `optimal` / `faisable`, `3` si `impossible`, `1`/`2` en cas d’erreur d’environnement.

## Génération de brouillons (admin)

Depuis l’UI **Solver algorithm → Générer brouillons**, ou :

```http
POST /api/admin/solver/drafts
```

Le JSON admin référence des entités **déjà en base** (codes filières / modules, emails enseignants, noms de salles).  
Exemple : [`example_draft_request.json`](example_draft_request.json).

Flux : résolution BDD → problème solveur → OR-Tools → un `TimetableVersion` `draft` par filière + séances.

## Entrée solveur (`input.json`)

| Clé | Rôle |
| --- | --- |
| `jours` | Jours de la grille (défaut lun–sam) |
| `creneaux` | Créneaux (`id`, `num`, horaires, `ouvert_samedi`) |
| `salles` | `id`, `type` (`amphi` / `classroom` / `computer` / `lab`…), `capacite` |
| `groupes` | `id`, `classe_id`, `parent_id`, `effectif` |
| `enseignants` | `id`, `nom` |
| `seances` | À placer : `type`, `groupes`, `effectif`, `enseignants_possibles`, `duree_creneaux`, `en_ligne`, `parallel_key` (D11) |
| `indisponibilites` | `enseignant`, `jour`, `creneau`, `stricte`, `poids` |
| `jours_bloques` | Jours exclus (D10) — côté Laravel, fusionnés avec les jours entièrement couverts par DS/rattrapage sur `valid_from`…`valid_to` |
| `parametres` | `max_creneaux_par_jour`, `timeout_s`, `poids` (S1–S7) |

Dans la requête admin (`example_draft_request.json`), chaque charge peut porter `duree_creneaux` (1–4) et `en_ligne` (bool).

## Sortie (`output.json`)

- `statut` : `optimal` \| `faisable` \| `impossible`
- `seances` : placements (`seance_id`, `jour`, `creneau`, `salle`, `enseignant`, horaires)
- `contraintes_bloquees` : causes probables si impossible

Hors périmètre : examens et surveillants (D12–D14).
