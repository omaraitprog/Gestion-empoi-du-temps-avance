# Backlog — Emplois du temps EST Agadir

Version du 26 novembre 2026. Complète `docs/DECISIONS.md` (qui fait autorité) et se lit avec `docs/PROMPTS_CURSOR.md`.

**Légende**
- Priorité : **M** = Must (indispensable à la démonstration), **S** = Should, **C** = Could.
- Taille indicative, vérification comprise : **S** ≈ ½ jour, **M** ≈ 1 jour, **L** ≈ 1,5 à 2 jours.
- Qui : **A** = back-end / API, **B** = front-end React. Les deux profils se croisent pour relire.
- Les tailles sont des estimations de départ, à recaler après le premier sprint.

## Hypothèses de conception introduites par ce backlog

Ces points ne figurent pas dans `DECISIONS.md` ; à valider ou corriger avant de lancer les prompts concernés.

| N° | Hypothèse | Concerne |
|---|---|---|
| H1 | Une **version d'emploi du temps = un parcours annuel** (une filière, un semestre, un régime), comme les 34 PDF actuels. Une séance partagée appartient à la version du parcours propriétaire et se lie aux groupes d'autres parcours | US-11, US-15, US-20 |
| H2 | Une séance dont les groupes relèvent de **plusieurs départements** n'est créée ou modifiée que par l'administrateur | US-15 |
| H3 | Pour un avis, **la validation vaut publication** (pas d'étape « publié » séparée) | US-24 |
| H4 | Tables, colonnes et code en **anglais** ; interface et messages en **français** | Tout |
| H5 | Calendrier public avec **FullCalendar** (vues `timeGridWeek` et `listWeek`) ; le serveur calcule les occurrences d'une période demandée | US-18, US-19 |
| H6 | Export PDF avec **dompdf** (aucun binaire externe à installer) | US-29 |
| H7 | Connexion du personnel par e-mail et mot de passe locaux, **provisoire** jusqu'à la réponse du service informatique | US-02, US-03 |
| H8 | Effectif d'une séance = somme des effectifs des groupes ; un parent et son descendant ne peuvent pas être choisis ensemble | US-13 |

## Définition de « terminé »

Une story est terminée quand :
1. ses critères d'acceptation sont vérifiés à la main ;
2. `php artisan test` passe, et `npm run build` passe pour le front ;
3. les règles métier touchées ont un test ;
4. aucun rôle par défaut, aucun mot de passe en clair et aucune donnée de brouillon n'est exposé publiquement ;
5. le code est relu par l'autre développeur, puis commité.

## Sprint 1 — Fondations et référentiels (26/11 – 02/12)

Objectif : le dépôt est réaligné, les droits fonctionnent, et l'administrateur peut saisir une filière complète.

| ID | Story | Prio | Taille | Qui | Critères d'acceptation |
|---|---|---|---|---|---|
| US-01 | Réaligner le dépôt sur `DECISIONS.md` | M | S | A | Ancienne conception archivée comme obsolète ; `Data/` ignoré par Git ; README décrit la v1 ; `solver/` marqué « v2 » |
| US-02 | Rôles avec périmètre | M | M | A | Table `user_roles` (admin, coordinator, teacher, student) avec département facultatif ; plus de rôle par défaut ; un compte sans rôle n'a aucun droit |
| US-03 | Gestion des comptes du personnel | M | M | A | L'administrateur pré-enregistre enseignants et coordinateurs, les désactive (jamais de suppression) ; un compte désactivé ne se connecte plus |
| US-04 | Départements, programmes, années, parcours annuels | M | M | A | CRUD réservé à l'administrateur ; parcours = programme + année + semestre + régime (initial ou aménagé) |
| US-05 | Groupes hiérarchiques | M | M | A | Arbre promotion → section → TD/TP ; un seul parent ; cycle refusé ; effectif facultatif |
| US-06 | Modules | M | S | A | Code facultatif, intitulé obligatoire, rattachement aux parcours |
| US-07 | Salles | M | S | A | Nom, bâtiment facultatif, capacité, type (amphi, salle, info, labo), actif ou non |
| US-08 | Grilles horaires | S | S | A | Grille « initial » et grille « aménagé » avec leurs plages ; sert de suggestion, jamais de contrainte |
| US-09 | Écrans d'administration | M | L | B | Écrans de liste, création, modification et désactivation pour chaque référentiel ; messages en français ; accessible selon le rôle |
| US-10 | Jeu de données pilote | M | M | A | Seeder pour GLIN, GLIN-TA, MCD-TA et CDL2 : parcours, groupes (dont G1/G2), modules, enseignants, salles |

## Sprint 2 — Séances et conflits (03/12 – 09/12)

Objectif : impossible de créer un conflit, même en essayant. C'est le cœur du produit.

| ID | Story | Prio | Taille | Qui | Critères d'acceptation |
|---|---|---|---|---|---|
| US-11 | Modèle des séances | M | M | A | Séances récurrentes et ponctuelles ; plusieurs groupes et enseignants ; présentiel ou en ligne ; date de début propre ; version en brouillon |
| US-12 | Indisponibilités des enseignants | M | S | A | Hebdomadaires ou datées ; saisies par l'enseignant, consultables par son coordinateur |
| US-13 | Détecteur de conflits | M | L | A | Salle, enseignant, groupe, indisponibilité, capacité, type de salle ; heures réelles ; tests des cas limites (voir prompt P2.2) |
| US-14 | Enregistrement transactionnel | M | M | A | Contrôle indicatif sans écriture ; sauvegarde avec verrouillage ; erreur 409 pour un conflit, 422 pour une donnée invalide ; test de concurrence |
| US-15 | Séances partagées | M | M | A | Une séance existe une fois et apparaît dans chaque parcours concerné ; création inter-départements réservée à l'administrateur (H2) |
| US-16 | Écran de saisie d'une séance | M | L | B | Formulaire complet ; conflits affichés en français avec type, ressource et heure ; enregistrement bloqué en cas de conflit |
| US-17 | Périodes du calendrier dans les conflits | M | M | A | Cours suspendus pendant les semaines de DS et de rattrapages ; pas de faux conflit avec un cours suspendu |

## Sprint 3 — Consultation publique, versions, enseignants (10/12 – 16/12)

Objectif : un étudiant consulte son emploi du temps sans compte ; le coordinateur propose, l'administrateur publie.

| ID | Story | Prio | Taille | Qui | Critères d'acceptation |
|---|---|---|---|---|---|
| US-18 | API publique de consultation | M | M | A | Seulement le publié ; identifiants non énumérables ; occurrences calculées pour une période ; cache invalidé à la publication ; limitation de débit |
| US-19 | Calendrier public | M | L | B | Vue semaine et vue liste sur téléphone ; filtres par filière, groupe, enseignant et salle ; version et date d'effet visibles ; dernier choix mémorisé |
| US-20 | Versions et publication | M | L | A | Brouillon → soumis → publié → archivé ; publication atomique réservée à l'administrateur ; motif et date d'effet obligatoires ; version publiée non modifiable |
| US-21 | Tableau de bord du personnel | S | S | B | Brouillons à compléter, versions à publier, dernières publications selon le rôle |
| US-22 | « Mon planning » enseignant | M | M | B | Séances de l'enseignant, tous parcours confondus ; saisie de ses indisponibilités |
| US-23 | Mémorisation du groupe côté visiteur | C | S | B | Le dernier groupe consulté est rouvert automatiquement |

## Sprint 4 — Avis, étudiants, évaluations, PDF, démonstration (17/12 – 23/12)

Objectif : démonstration au vice-directeur avec les données pilotes.

| ID | Story | Prio | Taille | Qui | Critères d'acceptation |
|---|---|---|---|---|---|
| US-24 | Avis des enseignants | M | L | A | Types : séance en ligne, annulation, report, rattrapage, changement de salle ; proposé → validé ou refusé ; coordinateur du département, ou administrateur pour une séance inter-départements ; **l'emploi du temps n'est pas modifié** |
| US-25 | Avertissement de salle occupée dans un avis | S | S | A | L'auteur est prévenu si la salle indiquée est prise ; la publication reste possible |
| US-26 | Connexion des étudiants | M | L | A | Domaine `@edu.uiz.ac.ma` exigé ; code à usage unique par e-mail (expiration, tentatives limitées) ; interface prête pour un futur SSO ; aucun mot de passe de l'école |
| US-27 | Lien en ligne réservé | M | M | A+B | Texte de l'avis public ; lien visible uniquement par un étudiant connecté ; l'affichage indique enseignant et filière, pas le groupe |
| US-28 | Périodes DS, rattrapages, soutenances | M | M | A+B | L'administrateur définit DS et rattrapages ; chaque coordinateur réserve les soutenances de son département ; planning des DS par filière avec contrôle de conflits |
| US-29 | Export PDF | S | M | A | PDF généré à la publication : établissement, filière, semestre, version, date d'effet, date d'édition |
| US-30 | Finalisation de la démonstration | M | M | A+B | Données pilotes complètes ; scénario de démonstration répété ; README de lancement ; `.env.example` ; aucun compte de test actif hors développement |
| US-31 | Convertir un avis en modification durable | C | M | A | Possible seulement si le seuil « plus de deux séances » est confirmé |

## Dépendances et blocages

| Élément | Bloque | Action |
|---|---|---|
| Réponse du service informatique sur la messagerie | Passage de US-26 au SSO | Poser la question au vice-directeur ; entre-temps, code par e-mail |
| Seuil « plus de deux séances » | US-31 | À trancher avec le client |
| Dérogation à un conflit | Aucune story | Non implémentée tant qu'elle n'est pas confirmée |
| Moteur de base de données | Test de concurrence (US-14) | MySQL retenu (`emplois_du_temps`) |
| Version de Laravel | Aucune | Décider avant d'ajouter des fonctionnalités |
| Saisie des 34 emplois du temps | Hors v1 | Seuls les parcours pilotes sont saisis avant le 23/12 |

## Backlog v2 (après le 23/12)

Solveur de génération (`solver/`), flux iCal, e-mails de notification, import CSV, comparaison de versions, journal d'audit détaillé, surveillants d'examens, recherche de salles libres, connexion SSO (option A), séances en alternance de semaines, groupes TP et PFE annexes, gestion des semestres pairs (S2, S4, S6), saisie des 34 parcours.

### Tranche 1 — amorcée (16/12/2026)

| Élément | État |
|---|---|
| Solveur : `duree_creneaux`, `en_ligne`, `jours_bloques` auto (DS/rattrapage) | Fait (`SolverProblemBuilder`) |
| Recherche de salles libres | Fait (`GET /api/rooms/free`, page `/app/salles-libres`, admin et coordinateur) |
| Export / abonnement iCal | Fait (`GET /api/public/ical`, bouton sur le calendrier) |
| E-mails, CSV, comparaison de versions, audit, surveillants, SSO, alternance, S pairs, 34 parcours | À faire |
