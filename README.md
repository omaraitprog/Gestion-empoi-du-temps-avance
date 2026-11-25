# Emplois du temps universitaires

Monorepo : **backend Laravel (API)** et **frontend React** isolés.

```
/
├── backend/     # Laravel 12 + Sanctum (API REST)
├── frontend/    # React + Vite + Tailwind (SPA)
├── solver/      # Script Python OR-Tools
├── docs/        # Conception
└── Data/
```

## Prérequis

- PHP 8.2+, Composer
- Node.js 18+
- Python **64 bits** (OR-Tools)

## Installation

### Backend

```bash
cd backend
composer install
copy .env.example .env
php artisan key:generate
php artisan migrate --seed
```

### Frontend

```bash
cd frontend
npm install
```

### Solveur

```bash
py -3.12 -m pip install -r requirements.txt
```

## Comptes démo

| E-mail | Mot de passe | Rôle |
| --- | --- | --- |
| `admin@univ.local` | `password` | admin (écriture) |
| `directeur@univ.local` | `password` | directeur (lecture seule) |

## Lancer

```bash
# Terminal 1
cd backend
php artisan serve --host=127.0.0.1 --port=8000

# Terminal 2
cd frontend
npm run dev
```

Ouvrir **http://localhost:5173** → connexion → **Administration**.

## Phase 1 — Données de base

L’admin peut saisir une filière complète sans SQL :

1. Année universitaire
2. Faculté → Département → Filière → Niveaux → Groupes
3. Semestre → Modules → Charges
4. Salles, enseignants, étudiants, affectations
5. Créneaux (seedés S1–S4) et jours bloqués

### Import CSV

- `POST /api/enseignants/import` — colonnes : `name,email,password,departement_id,max_creneaux_jour`
- `POST /api/etudiants/import` — colonnes : `name,email,password,niveau_id,groupe_id`

Bouton **Importer CSV** dans l’UI admin correspondante.

### Rôles API

- `admin` : CRUD complet
- `directeur` : `GET` index/show uniquement
- autres rôles : pas d’accès admin UI

## Tests

```bash
cd backend
php artisan test --filter=Api
```

## Doc

[`docs/Conception - Emplois du temps universitaires.md`](docs/Conception%20-%20Emplois%20du%20temps%20universitaires.md)
