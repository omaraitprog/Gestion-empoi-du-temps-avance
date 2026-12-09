# Solveur CP-SAT (OR-Tools)

Génération automatique d'emplois du temps : contraintes dures **D1–D11** et souples **S1–S7**.

## Prérequis

- Python 3.9+ **64 bits**
- `pip install -r requirements.txt` (à la racine du dépôt)

## Usage

```bash
python solver/solver.py input.json output.json
```

Exemple fourni :

```bash
python solver/solver.py solver/example_input.json solver/example_output.json
```

Code de sortie : `0` si `optimal` / `faisable`, `3` si `impossible`, `1`/`2` en cas d'erreur d'environnement.

## Entrée (`input.json`)

| Clé | Rôle |
| --- | --- |
| `jours` | Jours de la grille (défaut lun–sam) |
| `creneaux` | Créneaux (`id`, `num`, horaires, `ouvert_samedi`) |
| `salles` | `id`, `type` (`amphi` / `classroom` / `computer` / `lab`…), `capacite` |
| `groupes` | `id`, `classe_id`, `parent_id`, `effectif` |
| `enseignants` | `id`, `nom` |
| `seances` | À placer : `type`, `groupes`, `effectif`, `enseignants_possibles`, `duree_creneaux`, `parallel_key` (D11) |
| `indisponibilites` | `enseignant`, `jour`, `creneau`, `stricte`, `poids` |
| `jours_bloques` | Jours exclus (D10) |
| `parametres` | `max_creneaux_par_jour`, `timeout_s`, `poids` (S1–S7) |

## Sortie (`output.json`)

- `statut` : `optimal` \| `faisable` \| `impossible`
- `seances` : placements (`seance_id`, `jour`, `creneau`, `salle`, `enseignant`, horaires)
- `contraintes_bloquees` : causes probables si impossible

Hors périmètre : examens et surveillants (D12–D14).
