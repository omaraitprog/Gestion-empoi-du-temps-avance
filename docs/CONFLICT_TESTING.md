# Tests des conflits — scénarios seedés

Seeder : `ConflictScenariosSeeder` (local / testing uniquement).

## Préparer la base

```powershell
cd backend
php artisan migrate:fresh --seed
php artisan db:seed --class=ConflictScenariosSeeder
```

Ou, si la base est déjà seedée :

```powershell
php artisan db:seed --class=ConflictScenariosSeeder
```

Comptes utiles : `coordinateur.gi@uiz.ac.ma` / `password` ou `admin@univ.local` / `password`.

Ouvrir http://localhost:5173/app/seances/nouvelle  
Parcours **GLIN**, version brouillon **« Scénarios de test des conflits »**.

Pour chaque cas : remplir le formulaire → **Contrôler les conflits** → vérifier le type / message / plage.

---

## Cas bloquants (severity `error`)

### 1. Salle (`room`)

Déjà occupé dans le brouillon : **Amphi 1**, lundi **10:30–12:15**.

| Champ | Valeur |
|---|---|
| Type | Cours |
| Présentiel | oui |
| Salle | Amphi 1 |
| Jour | Lundi |
| Horaire | 10:30 → 12:15 |
| Enseignant | enseignant04 (ou autre libre) |
| Groupes | G1 |

Attendu : conflit **Salle** mentionnant Amphi 1 et la plage.

### 2. Enseignant (`teacher`) — même brouillon

Déjà occupé : **enseignant03**, mardi **08:30–10:15**.

| Champ | Valeur |
|---|---|
| Enseignant | Enseignant pilote 03 |
| Jour | Mardi |
| Horaire | 08:30 → 10:15 |
| Salle | Salle 101 |
| Groupes | G2 |

Attendu : conflit **Enseignant**.

### 3. Groupe (`group`) / hiérarchie groupe

Déjà occupé : **Section 1**, mercredi **08:30–10:15** (bloque aussi G1 et G2).

| Champ | Valeur |
|---|---|
| Groupes | G1 (seul) |
| Jour | Mercredi |
| Horaire | 08:30 → 10:15 |
| Enseignant | enseignant02 |
| Salle | Salle 102 |

Attendu : conflit **Groupe**.

### 4. Hiérarchie dans le candidat (`group_hierarchy`)

Aucune séance préalable. Cocher **en même temps** :

- Promotion `GLIN`
- et `G1` (descendant)

Attendu : conflit **Groupes déjà inclus l’un dans l’autre**, avec les noms des deux groupes cochés et l’indication de celui à décocher.

### 5. Indisponibilité (`unavailability`)

Seed : **enseignant05** indisponible chaque **jeudi 14:30–18:15**.

| Champ | Valeur |
|---|---|
| Enseignant | Enseignant pilote 05 |
| Jour | Jeudi |
| Horaire | 14:30 → 16:15 |
| Salle | Salle 101 |
| Groupes | G2 |

Attendu : conflit **Indisponibilité**.

Variante ponctuelle : séance **ponctuelle** le **2026-11-20**, 08:30–10:15, même enseignant → indisponibilité datée.

### 6. Capacité (`capacity`)

| Champ | Valeur |
|---|---|
| Salle | **Salle Capacité 5** |
| Groupes | G1 **et** G2 (15+15 = 30 > 5) |
| Jour | Lundi |
| Horaire | 16:30 → 18:15 |
| Enseignant | enseignant02 |

Attendu : conflit **Capacité**.

### 7. Type de salle (`room_type`)

| Champ | Valeur |
|---|---|
| Type | **TP** |
| Salle | **Salle 101** (classroom, pas info/lab) |
| Groupes | G1 |
| Jour | Lundi |
| Horaire | 16:30 → 18:15 |
| Enseignant | enseignant02 |

Attendu : conflit **Type de salle**.

### 8. Enseignant inter-parcours (`teacher` cross-track)

Seed CDL2 publié : **enseignant01** vendredi **14:30–16:15**.

Sur le brouillon **GLIN** :

| Champ | Valeur |
|---|---|
| Enseignant | Enseignant pilote 01 |
| Jour | Vendredi |
| Horaire | 14:30 → 16:15 |
| Salle | Salle 102 |
| Groupes | G2 |

Attendu : conflit **Enseignant** (séance CDL2).

---

## Avertissement (severity `warning`)

### Capacité inconnue (`capacity_warning`)

| Champ | Valeur |
|---|---|
| Groupes | **Groupe sans effectif** |
| Salle | Amphi 1 (ou autre) |
| Jour | Lundi |
| Horaire | 16:30 → 18:15 |
| Enseignant | enseignant02 |

Attendu : avertissement capacité (effectif inconnu). Le contrôle UI actuel filtre les `error` ; l’API `/api/sessions/check` renvoie aussi `severity: warning`.

---

## Cas sans conflit (contrôle négatif)

Le brouillon contient déjà une séance de référence **vendredi 08:30–10:15 / INFO2 / enseignant05 / G1**.

Créer une séance **sans chevauchement**, par ex. :

| Champ | Valeur |
|---|---|
| Jour | Lundi |
| Horaire | 16:30 → 18:15 |
| Salle | INFO3 |
| Enseignant | enseignant02 |
| Groupes | G2 |
| Type | Cours |

Attendu : **Aucun conflit** → bouton Enregistrer actif.

---

## Notes techniques

- Le détecteur compare le candidat aux séances de **la même version brouillon**, et aux versions **publiées des autres parcours**.
- Les séances publiées du **même** parcours ne sont pas re-comparées (remplacées par le brouillon en cours).
- Pendant une période DS/rattrapage école, les cours récurrents sont suspendus (pas de faux conflit avec un DS ponctuel) — périodes seedées : 14–20 et 21–27 déc. 2026.
