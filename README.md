# Emplois du temps — EST Agadir

Saisie manuelle des séances, détection des conflits et consultation des emplois du temps publiés. Démonstration prévue le 23 décembre 2026, sans mise en service.

La référence du projet est [`docs/DECISIONS.md`](docs/DECISIONS.md). Le découpage des tâches est dans [`docs/BACKLOG.md`](docs/BACKLOG.md).

## Version 1

- Séances saisies à la main, avec contrôle des conflits sur les heures réelles.
- Calendrier public, sans compte.
- Versions (brouillon, soumis, publié, archivé) et avis des enseignants.
- Périodes de DS, de rattrapages et de soutenances.
- Export PDF.

Le dossier `solver/` est **gelé** jusqu’à la version 2. Il ne génère pas les emplois du temps.

## Dépôt

```
/
├── backend/    # Laravel 12, API et session Sanctum
├── frontend/   # React, Vite, TypeScript, Tailwind
├── solver/     # Gelé (v2)
└── docs/       # Décisions, backlog, archive
```

`Data/` (documents source) n’est pas versionné.

## Prérequis

- PHP 8.2+, Composer
- Node.js 18+
- MySQL 8 (XAMPP convient). Créer la base `emplois_du_temps` en `utf8mb4` avant les migrations. Compte local par défaut : `root` sans mot de passe.

Les tests Laravel restent sur SQLite en mémoire. L’application, elle, lit et écrit dans MySQL.

## Installation

### Backend

```bash
cd backend
composer install
copy .env.example .env
php artisan key:generate
php artisan migrate --seed
```

En environnement `local`, le seeder crée un administrateur de développement : `admin@univ.local` / `password`. Ce compte ne doit pas exister en production. L’application ne stocke jamais le mot de passe de la messagerie de l’école.

### Frontend

```bash
cd frontend
npm install
```

## Lancer

Terminal 1 :

```bash
cd backend
php artisan serve
```

Terminal 2 :

```bash
cd frontend
npm run dev
```

- Consultation publique : http://localhost:5173/publie
- Connexion du personnel : http://localhost:5173/login

Le frontend proxyfie `/api`, `/sanctum`, `/login` et `/logout` vers `http://127.0.0.1:8000`.
