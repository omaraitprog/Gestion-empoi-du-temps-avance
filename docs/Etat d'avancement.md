> **Bilan du 25 novembre 2026, avant réalignement.** Le plan en 6 phases et les créneaux S1–S4 décrits plus bas sont abandonnés. Depuis le 26 novembre 2026, [`DECISIONS.md`](DECISIONS.md) fait autorité et [`BACKLOG.md`](BACKLOG.md) découpe la v1.

# État d'avancement — Emplois du temps universitaires

Date du bilan : **25 novembre 2026**

Application de génération automatique des emplois du temps (cours, TD, TP, examens) d'une université, sans conflit d'enseignant, de salle ou de groupe. Le plan fonctionnel d'alors est archivé dans [`archive/Conception - Emplois du temps universitaires.md`](archive/Conception%20-%20Emplois%20du%20temps%20universitaires.md).

## Synthèse

Le projet est au **démarrage technique** : l'architecture, l'authentification et les écrans de connexion sont utilisables. La modélisation métier (facultés, modules, salles, séances, solveur) reste à construire.

| Indicateur | État |
| --- | --- |
| Conception fonctionnelle | Rédigée, hypothèses encore à confirmer |
| Socle technique (Laravel, React, Sanctum) | En place et lançable |
| Données académiques et ressources | Non commencées |
| Grille manuelle et détection de conflits | Non commencées |
| Génération automatique (OR-Tools) | Stub uniquement |
| Examens, publication, exports | Non commencés |

Estimation globale par rapport au plan en 6 phases : **environ 15 %**. La phase 0 (fondations) est faite. La phase 1 est entamée sur l'authentification seulement.

## Ce qui fonctionne aujourd'hui

Monorepo isolé :

| Dossier | Contenu réel |
| --- | --- |
| `backend/` | Laravel 12, API REST, Sanctum (session cookie SPA) |
| `frontend/` | React 18, Vite 6, TypeScript, Tailwind 4, React Router, Axios, React Query |
| `solver/` | `solver.py` : vérifie OR-Tools et écrit un `output.json` vide |
| `docs/` | Document de conception (25 nov. 2026) |
| `Data/` | Copie du document de conception |

### Authentification

- Connexion `POST /login` et déconnexion `POST /logout` (session Sanctum).
- Routes protégées `GET /api/user` et `GET /api/health`.
- Colonne `users.role` (défaut `admin`).
- Compte de démonstration créé par le seeder : `admin@univ.local` / `password`.
- Tests fonctionnels : login valide, mot de passe invalide, logout (`backend/tests/Feature/Auth/AuthenticationTest.php`).

### Interface

- Page de connexion et tableau de bord protégé (nom, e-mail, rôle, déconnexion).
- Le frontend (port 5173) proxyfie `/api`, `/sanctum`, `/login` et `/logout` vers `http://127.0.0.1:8000`.
- React Query est installé ; aucun écran métier ne l'utilise encore.

### Solveur

- Script exécutable : `python solver/solver.py input.json output.json`.
- Statut renvoyé : `faisable`, liste de séances vide, message « stub phase 0 ».
- Aucun Job Laravel, aucun `input.json` produit par l'API, aucune contrainte D1–D14.

## Avancement par phase

Le plan de développement de la conception sert de référence. Une phase n'est « utilisable » que lorsque son livrable principal existe.

### Phase 1 — Données de base — amorcée

| Livrable prévu | État |
| --- | --- |
| Authentification | Fait (login, logout, session, compte admin) |
| Rôles (admin, directeur, surveillant, enseignant, étudiant) | Colonne présente ; un seul rôle seedé ; pas de contrôle d'accès par rôle |
| CRUD facultés → départements → filières → niveaux → semestres → modules | Absent (aucune table, aucun modèle, aucune route) |
| Salles, enseignants, étudiants, groupes, créneaux, jours bloqués | Absent |
| `module_charges` (volumes cours / TD / TP) | Absent |
| Import Excel / CSV | Absent |

Tables réellement migrées : `users` (+ `role`), `personal_access_tokens`, `cache`, `jobs`. Sur les 23 tables prévues, seule `users` existe, et sous une forme réduite (pas de profil enseignant / étudiant / surveillant).

### Phase 2 — Disponibilités — non commencée

Indisponibilités, préférences, paramètre `max_creneaux_par_jour` et conversion heures → créneaux de 1h45 : rien n'est codé.

### Phase 3 — Saisie manuelle et conflits — non commencée

Pas de grille jours × créneaux, pas de séances, pas de vérification D2–D11, pas de vues par groupe, enseignant ou salle.

### Phase 4 — Génération automatique — stub

`solver/solver.py` charge OR-Tools et renvoie un résultat vide. Le modèle CP-SAT, le Job Laravel, l'écran « Générer », le rapport d'infaisabilité et les contraintes souples S1–S7 restent à écrire.

### Phase 5 — Examens et surveillants — non commencée

Pas de tables `examens` / `examen_surveillants`, pas de contraintes D12–D14.

### Phase 6 — Publication et finitions — non commencée

Pas d'états brouillon / publié, pas de tableau de bord directeur, pas de vues lecture seule, pas d'export PDF ou Excel, pas de sauvegarde métier. Les tests couvrent uniquement l'authentification (plus les tests d'exemple Laravel).

## Écarts avec la conception

Décisions déjà visibles dans le code, à garder en tête pour la suite :

- Le README décrit un **frontend séparé** (deux processus : `php artisan serve` et `npm run dev`). La conception prévoit encore un seul processus Laravel qui sert le React compilé. Les deux restent compatibles ; le mode « un seul processus » n'est pas branché.
- Sanctum est configuré en **cookie de session SPA**, conforme au flux login actuel. Les jetons `personal_access_tokens` sont migrés mais non utilisés par le frontend.
- La file d'attente `database` et la table `jobs` existent (socle Laravel). Aucun Job métier ne lance le solveur.
- La base par défaut du squelette Laravel reste à confirmer (MySQL ou SQLite) : le point est encore ouvert dans la conception.

## Prochaine étape utile

Fermer la **phase 1** avant d'attaquer la grille ou le solveur :

1. Migrations et modèles de la structure académique et des ressources (faculté jusqu'aux groupes, salles, créneaux, enseignants).
2. API CRUD protégée, réservée au rôle `admin`.
3. Écrans React de saisie, branchés sur React Query.
4. Jeu de données de démonstration (une filière, quelques modules, salles et enseignants) pour rendre les écrans testables.

Les points encore cochés « à confirmer » dans la conception (maximum de créneaux par jour, samedi, salles de TD, découpage des groupes, conversion des heures, rôle du directeur) peuvent attendre : les hypothèses déjà notées suffisent pour ces migrations.

## Comment vérifier l'existant

```bash
cd backend
php artisan serve
```

```bash
cd frontend
npm run dev
```

Ouvrir http://localhost:5173, se connecter avec `admin@univ.local` / `password`, contrôler le tableau de bord, puis se déconnecter.

```bash
py -3.12 solver/solver.py input.json output.json
```

Le script doit écrire un JSON de statut `faisable` avec `seances` vide (OR-Tools installé via `requirements.txt`).
