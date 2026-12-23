# Décisions du projet — Emplois du temps EST Agadir

Version du 26 novembre 2026. **Ce document fait autorité.** Il remplace `Conception - Emplois du temps universitaires.md` (ancienne conception centrée sur un solveur), à archiver dans `docs/archive/` avec la mention « OBSOLÈTE ».

Légende : **[Confirmé]** décidé avec le client · **[Proposé]** recommandation, à valider · **[À confirmer]** question ouverte.

## 1. Périmètre

**Version 1 (démonstration au vice-directeur le 23/12/2026, données pilotes, sans mise en service) [Confirmé]**

- Saisie manuelle des séances avec détection des conflits.
- Calendrier public avec filtres.
- Circuit de proposition et de publication.
- Annonces (avis) des enseignants, validées par le coordinateur.
- Périodes de DS, de rattrapages et de soutenances.
- Export PDF.

**Reporté après la v1 [Proposé]** : e-mails de notification, import CSV, comparaison de versions, audit détaillé, surveillants, intégration SSO avec Moodle, séances en alternance, semestres pairs, saisie des 34 parcours.

**Tranche v2 amorcée [En cours]** : solveur (durée multi-créneaux, séances en ligne, jours bloqués auto), recherche de salles libres, flux iCal.

**Exclu de la v1 [Confirmé]** : PFE et PDF annexes « Groupes TP / PFE ».

## 2. Contexte observé

- 5 départements : Génie Bio-Industriel, Génie Électrique, Génie Informatique, Techniques de communication et de commercialisation, Techniques de Management.
- 34 emplois du temps publiés en PDF sur `ecours.esta.ac.ma` (DUT-S1 : 9, DUT-S3 : 10, DBT-S5 : 8, temps aménagé S5 : 7) et 8 PDF annexes.
- Les PDF portent des révisions fréquentes (jusqu'à RECT4) et des dates d'effet entre le 14/09 et le 23/11.
- 9 PDF ont été analysés ; 25 ne l'ont pas été.

## 3. Modèle du temps [Confirmé par les PDF]

- **Heures réelles** (début, fin) comparées en intervalles semi-ouverts [début, fin). Jamais de numéro de créneau pour détecter un conflit.
- **Formation initiale** : 08:30–10:15, 10:30–12:15, 14:30–16:15, 16:30–18:15 ; samedi matin.
- **Temps aménagé** : 09:00–12:00, 14:00–17:00, 18:30–21:30 ; samedi et dimanche. Exception observée : une séance GLIN-TA le dimanche de 13:00 à 16:00.
- Grilles **[À confirmer]** : EBMD à 90 minutes et TP du Génie Électrique (cités par le cahier, non vérifiés).
- Une séance dure 1 ou 2 créneaux consécutifs. Un groupe peut avoir 4 créneaux dans la même journée.

## 4. Séances

- **Récurrente** (jour de semaine, période de validité) ou **ponctuelle** (date unique : DS, rattrapage).
- Date de début propre à chaque séance (ex. « à partir du 18/11 »).
- Plusieurs groupes et plusieurs enseignants par séance. Une séance partagée entre filières existe **une seule fois** et apparaît dans chaque vue concernée.
- Type : liste ouverte (cours, TD, TP, CM, combinaisons comme « Cours/TD » ou « TD|TP »).
- Présentielle (salle obligatoire) ou **en ligne** (aucune salle réservée).
- Module : le code est optionnel (présent seulement dans certains PDF).

## 5. Groupes

- Hiérarchie : promotion → section → groupe TD/TP (G1, G2), un seul parent, sans cycle. **[Confirmé]** : G1/G2 des PDF principaux sont dans la v1.
- Nommage hétérogène (G1/G2, S1/S2, Section 1/2) : le référentiel porte un nom officiel, validé avec l'école.

## 6. Conflits

Bloquants par défaut. Contrôle final côté serveur, dans une transaction qui verrouille les ressources concernées puis recalcule.

| Contrôle | Règle |
|---|---|
| Salle | Séances présentielles uniquement : même salle, même jour ou date, heures qui se chevauchent |
| Enseignant | Au moins un enseignant commun, toutes filières et départements confondus |
| Groupe | Groupes identiques, ou lien parent/descendant. Deux groupes frères disjoints ne sont pas en conflit |
| Indisponibilité | Séance recoupant une indisponibilité saisie par l'enseignant |
| Capacité | Capacité de la salle ≥ effectif attendu (**[À confirmer]** : source des effectifs) |
| Type de salle | Un TP exige une salle compatible (info, labo) |

- Les détails d'une séance d'un autre département sont masqués au demandeur.
- Dérogation à un conflit **[À confirmer]** : question 13 restée sans réponse. Sans réponse, aucun conflit n'est toléré.

## 7. Avis et modification de l'emploi du temps [Confirmé]

- Un changement qui touche **une séance** (annulation, report, rattrapage, changement de salle, séance en ligne) reste un **avis** : l'emploi du temps n'est pas modifié et la salle n'est pas libérée.
- Un changement **durable** modifie l'emploi du temps par une nouvelle version, avec date d'effet et motif. Seuil exact **[À confirmer]** : « plus de deux séances » (3 ou plus ? semaines consécutives de la même séance ?).
- **Circuit de l'avis** : proposé → validé ou refusé → publié.
- **Qui valide** : le coordinateur du département concerné ; l'administrateur pour une séance partagée entre deux départements. L'administrateur peut valider n'importe quel avis.
- **Visibilité** : le texte de l'avis est public **[Proposé]** ; seul le lien en ligne est réservé aux étudiants connectés. Le lien indique l'enseignant et la filière, pas le groupe.
- **Avertissement non bloquant** [Proposé] : si l'avis indique une salle déjà prise à cette date, l'auteur est prévenu sans être empêché de publier.

## 8. Rôles [Confirmé]

| Rôle | Droits |
|---|---|
| Visiteur (sans compte) | Consulte les emplois du temps publiés et le texte des avis |
| Étudiant connecté | Voit en plus le lien des séances en ligne |
| Enseignant | Voit son planning, saisit ses indisponibilités, propose des avis |
| Coordinateur (un par département) | Crée et modifie les séances de son département, propose une version, valide les avis |
| Administrateur | Gère salles (nom, capacité, type), référentiels et comptes enseignants (ajout, désactivation sans suppression) ; publie ; valide les séances partagées |

- « Administrateur » est un rôle, pas une personne : directeur, vice-directeur ou responsable des emplois du temps, plusieurs titulaires possibles.
- Les rôles sont **attribués avec un périmètre** (département). Une seule colonne `users.role` ne suffit pas.
- Domaines : enseignants `@uiz.ac.ma`, étudiants `@edu.uiz.ac.ma`.
- Les enseignants sont pré-enregistrés par l'administrateur.

## 9. Authentification

- **L'application ne reçoit ni ne stocke jamais le mot de passe de l'école.**
- Étudiants et enseignants : deux options **[À confirmer, dépend du service informatique]** :
  - **A.** connexion via le fournisseur de messagerie (OAuth / SSO) ;
  - **B.** code à usage unique envoyé par e-mail.
- Plan par défaut : construire derrière une interface unique, démarrer avec B (faux serveur de messagerie en local), passer à A si le service informatique l'accepte.
- Tout étudiant de l'université pourra voir le lien en ligne, sauf ajout ultérieur d'une liste d'étudiants de l'école.
- Aucun rôle par défaut : un compte sans rôle explicite n'a aucun droit.

## 10. Versions et publication

- Cycle : brouillon → soumis (par le coordinateur) → publié (par l'administrateur) → archivé.
- Une version publiée ne se modifie pas : une correction passe par un nouveau brouillon.
- Chaque version porte un numéro, un auteur, un motif et une date d'effet. Les dates d'effet diffèrent par filière.
- Périmètre de publication (filière, département, ensemble) **[À confirmer]**. Les séances partagées imposent une publication cohérente.

## 11. Calendrier et périodes [Confirmé]

- **Périodes** : cours, DS, rattrapages, soutenances. Portée : toute l'école ou un département.
- Fonctionnement actuel : une semaine de DS, suivie d'une semaine de rattrapages ; les soutenances sont réservées par département.
- Pendant les semaines de DS et de rattrapages, **les cours habituels des filières concernées sont suspendus**.
- Planning des DS par filière (module, date, heure, salle) avec contrôle des conflits. Soutenances : seulement la période, sans planning de jury.
- Vacances et jours fériés, dates de début de chaque semestre : **[À confirmer]**, à fournir par la scolarité.

## 12. Consultation publique

- Lecture sans compte, uniquement des données publiées. Jamais de brouillons, d'indisponibilités, d'audit ni de contacts.
- Identifiants non énumérables dans les URL publiques.
- Mise en cache des versions publiées (JSON et PDF générés à la publication) et limitation de débit.
- Archives des années passées consultables.

## 13. Pile technique

- Laravel (12 dans le dépôt ; 13 recommandée, la 12 ne reçoit plus que des correctifs de sécurité jusqu'au 24/02/2027) avec Sanctum en cookie de session.
- React 18, Vite, TypeScript, Tailwind, React Query, Axios. Node.js sert à la compilation uniquement.
- Base SQL : **MySQL [Confirmé]**. SQLite reste réservé aux tests automatisés en mémoire.
- Développement en local, sans hébergement.

## 14. Règles de travail avec Cursor

1. Lire ce document avant chaque tâche.
2. Une seule tâche par prompt, avec un résultat vérifiable.
3. Après chaque tâche : lancer les tests, puis `git commit`.
4. Tests obligatoires sur les conflits (heures consécutives, groupes parent/enfant, groupes frères, séance en ligne, séance partagée, enseignant dans deux filières).
5. Ne jamais utiliser un numéro de créneau pour détecter un conflit.
6. Ne jamais stocker le mot de passe de l'école.
7. Aucun rôle par défaut.
8. Ne pas toucher à `solver/` avant la v2.

## 15. Plan jusqu'au 23/12 [Proposé]

| Période | Contenu |
|---|---|
| 26/11 – 02/12 | Rôles avec périmètre, référentiels (départements, filières, groupes hiérarchiques, modules, enseignants, salles) |
| 03/12 – 09/12 | Séances en heures réelles, conflits, tests |
| 10/12 – 16/12 | Calendrier public avec filtres, versions et publication, avis |
| 17/12 – 23/12 | Connexion des étudiants, périodes DS et rattrapages, export PDF, jeu de données pilote, répétition de la démonstration |

**Pilote** : GLIN, GLIN-TA et MCD-TA (séances partagées, deux grilles, week-end), plus CDL2 pour les groupes G1/G2.

## 16. Écarts avec le code existant (bilan du 25/11)

| Existant | À faire |
|---|---|
| `users.role` unique, défaut `admin` | Remplacer par des rôles avec périmètre ; supprimer le défaut `admin` |
| Compte `admin@univ.local` / `password` | Réservé au développement, jamais en production |
| Plan en 6 phases et 23 tables | Abandonner : repartir du modèle des sections 3 à 11 |
| Créneaux S1–S4, `module_charges` | Remplacer par des heures réelles et des grilles |
| Document de conception dans `docs/` et `Data/` | Archiver comme obsolète |
| `solver/` (stub) | Geler |
| Écran de connexion seul | Ajouter des routes publiques sans authentification |
| Frontend et backend séparés | Conserver (pas d'hébergement) |

## 17. Questions ouvertes

1. Seuil exact « plus de deux séances » et façon de compter.
2. Service qui héberge les boîtes `@uiz.ac.ma` et `@edu.uiz.ac.ma`, et possibilité d'y enregistrer une application.
3. Dérogation à un conflit : autorisée ou non, par qui.
4. Version de Laravel (12 ou 13). Moteur de base : MySQL, confirmé.
5. Périmètre de publication d'une version.
6. Source des effectifs et vérification de la capacité des salles.
7. Calendrier universitaire (vacances, jours fériés, début des semestres).
8. Modèle du PDF officiel (logo, en-tête).
9. Grilles EBMD et TP du Génie Électrique, PDF restants à analyser.
