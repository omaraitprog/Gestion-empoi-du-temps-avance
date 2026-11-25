# Emplois du temps universitaires

Monorepo : **backend Laravel (API pure)** et **frontend React** entièrement isolé dans `frontend/`.

```
/
├── backend/     # Laravel 12 + Sanctum (API REST)
├── frontend/    # React + Vite + Tailwind (SPA)
├── solver/      # Script Python OR-Tools
├── docs/        # Conception
└── Data/        # Documents source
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

Compte démo : `admin@univ.local` / `password`

## Lancer

Terminal 1 — API :

```bash
cd backend
php artisan serve
```

Terminal 2 — React :

```bash
cd frontend
npm run dev
```

Ouvrir **http://localhost:5173** → connexion → tableau de bord protégé.

Le frontend proxyfie `/api`, `/sanctum`, `/login`, `/logout` vers `http://127.0.0.1:8000`.

## Doc

[`docs/Conception - Emplois du temps universitaires.md`](docs/Conception%20-%20Emplois%20du%20temps%20universitaires.md)
