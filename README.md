# Emplois du temps universitaires

Application **Laravel + React (Inertia)** qui génère automatiquement les emplois du temps (cours, TD, TP, examens) sans conflit d’enseignant, de salle ou de groupe.

Documentation de conception : [`docs/Conception - Emplois du temps universitaires.md`](docs/Conception%20-%20Emplois%20du%20temps%20universitaires.md)

## Stack (phase 0)

| Élément | Choix |
| --- | --- |
| Back-end | Laravel 12 + Sanctum |
| Front-end | React + Vite + Inertia, Tailwind CSS |
| Base | SQLite (par défaut) ou MySQL |
| Queue | `database` |
| Solveur | Python 3.9+ **64 bits** + OR-Tools (`solver/solver.py`) |

## Prérequis

- PHP 8.2+, Composer, Node.js 18+
- Python **64 bits** (OR-Tools n’existe pas en 32 bits)
- Git

## Installation

```bash
composer install
copy .env.example .env   # Windows
php artisan key:generate

# Créer la base SQLite si besoin
# New-Item database/database.sqlite -ItemType File

php artisan migrate --seed
npm install
npm run build

# Solveur (avec le Python 64 bits)
py -3.12 -m pip install -r requirements.txt
```

Compte de démo après `db:seed` :

- **E-mail** : `admin@univ.local`
- **Mot de passe** : `password`

## Lancer en local

```bash
composer run dev
```

Puis ouvrir http://127.0.0.1:8000 → Connexion → Tableau de bord (page protégée).

## Vérifier le solveur

```bash
py -3.12 solver/solver.py storage/app/solver/input.json storage/app/solver/output.json
```

## Plan de développement

0. **Préparation** (cette phase) — dépôt, `.env`, base, Sanctum, Tailwind, Python/OR-Tools, login React
1. Données de base (CRUD académique, salles, utilisateurs)
2. Disponibilités enseignants
3. Saisie manuelle + détection de conflits
4. Génération automatique (OR-Tools)
5. Examens et surveillants
6. Publication, exports, finitions
