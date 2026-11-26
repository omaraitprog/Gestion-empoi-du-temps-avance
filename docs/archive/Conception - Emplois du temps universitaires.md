OBSOLÈTE — remplacé par docs/DECISIONS.md

> **OBSOLÈTE — 26 novembre 2026.** Ce document ne fait plus autorité. Il décrivait une génération automatique par solveur, des créneaux numérotés et 23 tables. La référence est [`DECISIONS.md`](../DECISIONS.md).

# Conception - Emplois du temps universitaires

Nov 25, 2026 · @Omar

Application Laravel + React qui génère automatiquement les emplois du temps (cours, TD, TP, examens) d'une université, sans aucun conflit d'enseignant, de salle ou de groupe.

## Décisions retenues

Ces points viennent de tes réponses ; les valeurs marquées *hypothèse* sont des valeurs par défaut à corriger.

| Sujet | Décision |
| --- | --- |
| Génération | Automatique par solveur, ajustement manuel ensuite |
| Hiérarchie | Faculté → département → filière → niveau → semestre → module → groupe |
| Types de séances | Cours (classe entière), TD (groupes), TP (groupes, salles de TP isolées) |
| Volume par module | Heures totales et heures par semaine, pour cours, TD et TP |
| Cours en amphi | Pas de division : toute la classe ensemble |
| Examens et rattrapages | Amphis et salles de cours ; 1 ou plusieurs créneaux consécutifs |
| Maximum par jour | Fixe, valable pour enseignants et étudiants ; *hypothèse : 3 créneaux* |
| Enseignants | Peuvent intervenir dans plusieurs filières ; préférences et indisponibilités strictes |
| Surveillants | Affectation automatique |
| Salles de TD | *Hypothèse : salles de cours normales* |
| Groupes TD/TP | *Hypothèse : mêmes groupes (G1, G2…), en parallèle dans des salles différentes* |
| Heures saisies par l'admin | *Hypothèse : converties en créneaux de 1h45 (arrondi au supérieur)* |
| Rôles | *Hypothèse : admin modifie ; directeur consulte ; états brouillon et publié* |
| Langue | *Hypothèse : français uniquement* |
| Exécution | Serveur local (PC), un seul processus |

## Architecture technique

Un seul serveur Laravel sert l'API et le React compilé ; le solveur Python est un script lancé par un Job Laravel.

| Élément | Choix | Raison |
| --- | --- | --- |
| Back-end | Laravel (API REST) + Sanctum | Authentification simple, sans service externe |
| Front-end | React + Vite, compilé dans `public/` | Un seul processus à lancer sur le PC |
| Base de données | MySQL (XAMPP/Laragon) ou SQLite | SQLite si tu veux zéro installation |
| Queue | Driver `database` | Pas de Redis |
| Solveur | Python 3.9+ avec `pip install ortools` (CP-SAT) | Local, gratuit, sans serveur web |
| Requêtes React | Axios + React Query | Cache et rechargement simples |
| Interface | Tailwind CSS | Léger |
| Emploi du temps | Grille maison jours × créneaux | Les créneaux sont fixes, FullCalendar est inutile |

Flux de génération : l'admin clique « Générer » → Laravel crée un Job → le Job écrit `input.json` → `python solver.py input.json output.json` → Laravel lit `output.json` et enregistre les séances en brouillon.

## Créneaux et calendrier

La semaine compte 22 créneaux : 4 par jour du lundi au vendredi, 2 le samedi matin.

| Créneau | Horaire | Durée |
| --- | --- | --- |
| S1 | 08:30 – 10:15 | 1h45 |
| S2 | 10:30 – 12:15 | 1h45 |
| S3 | 14:30 – 16:15 | 1h45 |
| S4 | 16:30 – 18:15 | 1h45 |

- Samedi : seuls S1 et S2 sont utilisés (*hypothèse*).
- Vacances et jours fériés : saisis par l'admin, ils bloquent la génération ces jours-là.
- Un examen occupe 1 ou plusieurs créneaux consécutifs d'une même demi-journée (S1-S2 ou S3-S4, pas à cheval sur la pause déjeuner).
- Les heures d'un module sont converties en créneaux : 1h45 = 1 créneau, 3h30 = 2 créneaux.

## Schéma de base de données

23 tables, regroupées en quatre blocs. Toutes ont `id`, `created_at`, `updated_at` ; les clés étrangères sont notées `_id`.

**Structure académique**

| Table | Colonnes principales |
| --- | --- |
| `facultes` | nom |
| `departements` | faculte\_id, nom |
| `filieres` | departement\_id, nom |
| `niveaux` | filiere\_id, nom (L1, L2, M1…) |
| `semestres` | niveau\_id, numero (1 ou 2), annee\_universitaire\_id, date\_debut, date\_fin |
| `annees_universitaires` | libelle, date\_debut, date\_fin, active |
| `modules` | semestre\_id, code, intitule |
| `module_charges` | module\_id, type (cours, td, tp), volume\_total\_h, heures\_par\_semaine, creneaux\_par\_semaine, necessite\_groupes |
| `groupes` | niveau\_id, nom (G1, G2…), effectif |

**Ressources**

| Table | Colonnes principales |
| --- | --- |
| `salles` | nom, type (amphi, cours, tp), capacite |
| `users` | nom, email, mot\_de\_passe, role (admin, directeur, surveillant, enseignant, etudiant) |
| `enseignants` | user\_id, departement\_id, max\_creneaux\_jour (optionnel) |
| `etudiants` | user\_id, niveau\_id, groupe\_id |
| `surveillants` | user\_id |
| `enseignant_modules` | enseignant\_id, module\_id, type (cours, td, tp), groupe\_id (optionnel) |

**Temps et contraintes**

| Table | Colonnes principales |
| --- | --- |
| `creneaux` | numero (S1 à S4), heure\_debut, heure\_fin, ouvert\_samedi |
| `jours_bloques` | date, motif (vacances, férié) |
| `indisponibilites` | enseignant\_id, jour\_semaine, creneau\_id, stricte (booléen), poids |
| `parametres` | cle, valeur (ex. max\_creneaux\_par\_jour = 3) |

**Résultat**

| Table | Colonnes principales |
| --- | --- |
| `emplois_du_temps` | semestre\_id, version, statut (brouillon, publié), genere\_le |
| `seances` | emploi\_id, module\_id, type (cours, td, tp), groupe\_id (null = classe entière), enseignant\_id, salle\_id, jour\_semaine, creneau\_id |
| `examens` | semestre\_id, module\_id, session (normale, rattrapage), date, creneau\_debut\_id, nb\_creneaux, salle\_id |
| `examen_surveillants` | examen\_id, surveillant\_id |

Règles d'intégrité : index unique sur (emploi\_id, salle\_id, jour\_semaine, creneau\_id) et sur (emploi\_id, enseignant\_id, jour\_semaine, creneau\_id), pour que la base refuse elle-même un conflit manuel.

## Contraintes dures

Une solution qui viole l'une d'elles est rejetée par le solveur.

| N° | Contrainte | Portée |
| --- | --- | --- |
| D1 | Chaque séance requise est placée exactement une fois (nombre de créneaux par semaine de `module_charges`) | Toutes séances |
| D2 | Un enseignant donne au plus une séance par créneau | Enseignants |
| D3 | Une salle accueille au plus une séance par créneau | Salles |
| D4 | Un groupe a au plus une séance par créneau ; un cours de classe entière bloque tous ses groupes | Étudiants |
| D5 | Capacité de la salle ≥ effectif de la séance | Salles |
| D6 | Les TP ont lieu uniquement en salle de TP ; cours et TD en amphi ou salle de cours | Salles |
| D7 | Au plus X créneaux par jour pour un enseignant (X fixe, *hypothèse : 3*) | Enseignants |
| D8 | Au plus X créneaux par jour pour un groupe d'étudiants | Étudiants |
| D9 | Aucune séance sur une indisponibilité stricte d'un enseignant | Enseignants |
| D10 | Aucune séance sur un jour bloqué (vacances, férié) ni le samedi après-midi | Calendrier |
| D11 | Les groupes de TD/TP d'une même classe passent en parallèle dans des salles différentes | Groupes |
| D12 | Un examen n'est jamais en même temps qu'un autre examen du même niveau ni d'un même groupe | Examens |
| D13 | Un examen occupe des créneaux consécutifs dans une même demi-journée, dans une salle de capacité suffisante | Examens |
| D14 | Un surveillant surveille au plus un examen par créneau ; nombre de surveillants par examen respecté | Surveillants |

## Contraintes souples

Le solveur cherche à minimiser une somme pondérée de pénalités ; les poids sont modifiables par l'admin.

| N° | Objectif | Pénalité (*hypothèse*) |
| --- | --- | --- |
| S1 | Respecter les jours et horaires souhaités des enseignants | 5 par créneau non souhaité |
| S2 | Éviter les trous (créneau libre entre deux séances) pour les groupes | 4 par trou |
| S3 | Éviter les trous pour les enseignants | 2 par trou |
| S4 | Répartir les séances d'un module sur des jours différents | 3 par doublon le même jour |
| S5 | Éviter le dernier créneau (S4) et le samedi quand possible | 1 par séance |
| S6 | Équilibrer l'occupation des salles et privilégier une salle proche de la capacité | 1 par écart important |
| S7 | Placer les cours magistraux le matin et les TP l'après-midi | 1 par séance |

## Algorithme et échange avec Laravel

Le solveur est un modèle CP-SAT (Google OR-Tools) : une variable booléenne `x[séance, jour, créneau, salle, enseignant]` vaut 1 si la séance est placée là. Les contraintes dures deviennent des équations sur ces variables, les contraintes souples des termes de l'objectif à minimiser.

Deux passes, pour garder des temps de calcul courts :

1. Cours, TD et TP du semestre (une génération par semestre et par année universitaire).
2. Examens et surveillants, une fois l'emploi du temps validé.

Exemple d'entrée `input.json` :

```json
{
  "creneaux": [{"id": 1, "jour": "lundi", "num": 1}],
  "salles": [{"id": 3, "type": "tp", "capacite": 25}],
  "seances": [{"id": 10, "module": 7, "type": "tp", "groupe": 2, "effectif": 24, "enseignants_possibles": [4, 9]}],
  "indisponibilites": [{"enseignant": 4, "jour": "mardi", "creneau": 2, "stricte": true}],
  "parametres": {"max_creneaux_par_jour": 3, "timeout_s": 120}
}
```

Sortie `output.json` : la liste des séances placées (`seance_id`, `jour`, `creneau`, `salle`, `enseignant`), un statut (`optimal`, `faisable`, `impossible`) et, si impossible, la liste des contraintes qui bloquent (par exemple « pas assez de salles de TP le jeudi »).

Après la génération, l'admin peut déplacer une séance à la main : l'API revérifie D2 à D11 et refuse le déplacement s'il crée un conflit.

## Plan de développement

Chaque phase donne quelque chose d'utilisable ; la génération automatique arrive en phase 4, quand les données et la détection de conflits sont solides.

1. **Phase 1 – Données de base** : authentification et rôles, CRUD facultés → départements → filières → niveaux → semestres → modules, salles, enseignants, étudiants, groupes, créneaux, jours bloqués, `module_charges`. Import Excel/CSV des étudiants et enseignants.
2. **Phase 2 – Disponibilités** : indisponibilités et préférences des enseignants, paramètre `max_creneaux_par_jour`, calcul automatique du nombre de créneaux par semaine depuis les heures saisies.
3. **Phase 3 – Saisie manuelle avec détection de conflits** : grille jours × créneaux en React, création et déplacement de séances, vérification D2 à D11 côté API, vues par groupe, enseignant et salle.
4. **Phase 4 – Génération automatique** : script `solver.py` (contraintes dures D1 à D11), Job Laravel, écran « Générer », rapport d'infaisabilité, puis ajout des contraintes souples S1 à S7.
5. **Phase 5 – Examens et surveillants** : planification des examens et rattrapages (D12 à D14), affectation automatique des surveillants.
6. **Phase 6 – Publication et finitions** : états brouillon et publié, tableau de bord du directeur, vue étudiant et enseignant en lecture seule, export PDF et Excel, tests et sauvegarde de la base.

## Points à confirmer

Chaque case cochée = une réponse à me donner pour ajuster le schéma ou les contraintes.

- [ ] Valeur de X : nombre maximal de créneaux par jour (3 ?)
- [ ] Samedi : seuls S1 et S2 sont-ils utilisés ?
- [ ] Salles de TD : salles de cours normales, ou salles dédiées ?
- [ ] Groupes de TD et de TP : mêmes groupes ou découpages différents ?
- [ ] Conversion heures → créneaux : l'admin saisit-il des heures ou directement des créneaux ?
- [ ] Rôle des surveillants en dehors des examens (à affecter automatiquement)
- [ ] Directeur : consultation seule ou validation avant publication ?
- [ ] Versions de Laravel, PHP, React et Node ; base de données (MySQL ou SQLite) ; migrations déjà créées
- [ ] Langue de l'interface : français seulement ?
- [ ] Pondérations des contraintes souples (tableau S1 à S7) à valider
