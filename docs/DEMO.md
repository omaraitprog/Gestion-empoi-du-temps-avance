# Démonstration — Emplois du temps EST Agadir

Scénario de présentation v1 après `php artisan migrate --seed` (environnement local uniquement). Les comptes ci-dessous sont créés par les seeders de développement et **ne doivent pas** être actifs hors développement.

## Prérequis

1. Backend : `cd backend` → `php artisan serve` (port 8000).
2. Frontend : `cd frontend` → `npm run dev` (port 5173).
3. Ouvrir http://localhost:5173/calendrier.

Le proxy Vite relaie `/api`, `/sanctum`, `/login` et `/logout` vers Laravel.

## Comptes de test (seed)

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Administrateur | `admin@univ.local` | `password` |
| Coordinateur GI | `coordinateur.gi@uiz.ac.ma` | `password` |
| Enseignant | `enseignant01@uiz.ac.ma` | `password` |
| Enseignant GEM | `karim.bennani@uiz.ac.ma` | `password` |
| Étudiant | `etudiant.demo@edu.uiz.ac.ma` | code OTP (voir log) |

Le code étudiant est envoyé par SMTP. En local avec Mailpit : consulter http://127.0.0.1:8025.

## Scénario pas à pas

### 1. Visiteur (sans compte)

1. Ouvrir `/calendrier`.
2. Choisir un parcours pilote (GLIN, GLIN-TA, MCD-TA ou CDL2).
3. Naviguer semaine précédente / suivante ; filtrer groupe, enseignant ou salle.
4. Télécharger le PDF de la version publiée (bouton **Télécharger PDF**).
5. Consulter `/planning-ds` (périodes + séances DS / rattrapages publiées).
6. Consulter `/avis` (avis validés uniquement).

### 2. Étudiant

1. `/connexion-etudiant` → saisir une adresse `@edu.uiz.ac.ma`.
2. Lire le code à 4 chiffres reçu par e-mail (SMTP / Mailpit http://127.0.0.1:8025).
3. Valider le code : le lien en ligne d’un avis « séance en ligne » devient visible sur le calendrier / panneau avis.

### 3. Enseignant

1. `/connexion` → `enseignant01@uiz.ac.ma` / `password`.
2. Tableau de bord : compteurs issus de l’API (planning de la semaine, avis).
3. `/app/mon-planning` : séances publiées tous parcours.
4. `/app/indisponibilites` : ajouter une plage.
5. `/app/avis/proposer` : proposer un avis (salle, report, etc.).

### 4. Coordinateur

1. `/connexion` → `coordinateur.gi@uiz.ac.ma` / `password`.
2. `/coordinateur/referentiels` : lecture seule du département.
3. `/app/seances/nouvelle` : saisir une séance en brouillon (conflits bloquants).
4. `/app/versions` : créer un brouillon, soumettre (sans publier).
5. `/app/avis/validation` : valider ou refuser les avis du département.
6. `/app/periodes` : réserver une soutenance du département.

### 5. Administrateur

1. `/connexion` → `admin@univ.local` / `password`.
2. `/admin/comptes` : créer / désactiver un compte personnel.
3. `/admin/referentiels` : structure académique.
4. `/app/versions` : publier une version soumise (motif + date d’effet) → PDF régénéré.
5. `/app/avis/validation` : y compris avis inter-départements.
6. `/app/periodes` : périodes DS / rattrapages école.
7. `/admin/solver` : importer `solver/gem_draft_request.json` (ou cliquer **GEM**), puis générer le brouillon de Génie Électrique et Maintenance.

## Points de contrôle v1

- Pas de données fictives silencieuses si l’API échoue : message d’erreur visible.
- Consultation publique = versions **publiées** uniquement.
- Publication réservée à l’administrateur.
- Comptes désactivés : connexion refusée.
- Aucune suppression physique de compte personnel.

## Remise à zéro locale

```powershell
cd backend
php artisan migrate:fresh --seed
```

Cette commande efface la base locale.

## Tester tous les conflits

Après le seed principal :

```powershell
php artisan db:seed --class=ConflictScenariosSeeder
```

Cela crée un brouillon GLIN « Scénarios de test des conflits », des séances occupantes, une salle « Salle Capacité 5 », un groupe sans effectif et des indisponibilités. Le pas-à-pas UI est dans [`docs/CONFLICT_TESTING.md`](CONFLICT_TESTING.md).
