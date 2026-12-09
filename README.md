# Gestion des emplois du temps — EST Agadir

Application Laravel 12 + React/Vite pour saisir les séances, détecter les conflits et consulter les plannings publiés. Le solveur de `solver/` reste hors périmètre de cette version.

## Démarrage local

Prérequis : PHP 8.2 avec extensions Laravel/Dompdf, Composer, Node.js 18+, npm et MySQL 8 (XAMPP convient).

1. Créer une base MySQL `emplois_du_temps` en `utf8mb4`.
2. Dans PowerShell :

```powershell
cd backend
composer install
Copy-Item .env.example .env
php artisan key:generate
```

Renseigner `DB_HOST`, `DB_DATABASE`, `DB_USERNAME` et `DB_PASSWORD` dans `backend/.env` si nécessaire, puis charger les migrations et les données fictives :

```powershell
php artisan migrate --seed
```

Le seeder local ajoute les quatre parcours pilotes, leurs séances et versions publiées, les périodes de DS/rattrapages, les avis de démonstration et les comptes fictifs. Il refuse la production. Les identifiants sont dans [`docs/DEMO.md`](docs/DEMO.md).

Le code étudiant part par **SMTP** (`MAIL_MAILER=smtp`). En local, démarrer Mailpit (`mailpit`) puis consulter les messages sur http://127.0.0.1:8025 (`MAIL_HOST=127.0.0.1`, `MAIL_PORT=1025`).

3. Dans deux terminaux, démarrer les serveurs :

```powershell
# Terminal backend
cd backend
php artisan serve
```

```powershell
# Terminal frontend
cd frontend
npm install
npm run dev
```

Ouvrir http://localhost:5173/calendrier. Le Vite proxy relaie `/api`, `/sanctum`, `/login` et `/logout` vers Laravel sur le port 8000.

Pour exécuter les tests SQLite : `cd backend; php artisan test`. Le test de verrouillage concurrent est ignoré sur SQLite, dont les transactions ne représentent pas les verrous de lignes MySQL.

Le test historique d’import CSV des enseignants a été retiré : l’import CSV est explicitement reporté à la v2 dans `docs/DECISIONS.md`, et `/api/enseignants/import` n’est pas enregistré dans les routes de la v1. Le flux courant de gestion du personnel est `/api/admin/staff`. Les anciens tests `FaculteCrudTest` et `FiliereCompleteTest` ont été réécrits sur le modèle actuel : départements, filières/programmes, parcours annuels et rôles avec périmètre.

Pour exécuter le test de concurrence avec MySQL, créer une base de test dédiée vide (ne jamais utiliser la base de démonstration ou une base contenant des données à conserver) :

```sql
CREATE DATABASE emplois_du_temps_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Puis, depuis `backend/` dans PowerShell, renseigner les identifiants MySQL locaux et lancer le test ciblé :

```powershell
$env:DB_CONNECTION = 'mysql'
$env:DB_HOST = '127.0.0.1'
$env:DB_PORT = '3306'
$env:DB_DATABASE = 'emplois_du_temps_test'
$env:DB_USERNAME = 'root'
$env:DB_PASSWORD = ''
php artisan test --filter=test_concurrent_conflicting_creations_are_serialized_with_database_locks
```

Le test démarre deux serveurs Laravel distincts, envoie simultanément deux créations incompatibles et vérifie qu’une seule est acceptée (201) et l’autre refusée (409). Le frontend utilise `npm run build` pour vérifier TypeScript et produire les fichiers Vite.

## Pour l'autre développeur

Après récupération de la branche, depuis `backend/`, reconstruire la base locale avec `php artisan migrate:fresh --seed`. Cette commande efface la base; une migration existante raccourcit le nom d’index de `timetable_version_transitions` pour MySQL.

Créer les bases MySQL `emplois_du_temps` et `emplois_du_temps_test` en `utf8mb4`. Dans `backend/.env`, renseigner `DB_CONNECTION=mysql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE=emplois_du_temps`, `DB_USERNAME` et `DB_PASSWORD`; sélectionner `emplois_du_temps_test` pour le test MySQL.

Dans `frontend/.env`, définir `VITE_MOCK_MODE=false`. Le mode simulé affiche un bandeau rouge et n’enregistre rien. Les comptes fictifs locaux sont listés dans [`docs/DEMO.md`](docs/DEMO.md).

Vérifications : commandes `php artisan test` et `npm run build`, puis le test de concurrence MySQL indiqué ci-dessus.

## Référence

Voir [`docs/DECISIONS.md`](docs/DECISIONS.md), [`docs/BACKLOG.md`](docs/BACKLOG.md) et le scénario de présentation [`docs/DEMO.md`](docs/DEMO.md).
