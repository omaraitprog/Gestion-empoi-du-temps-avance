# Prompts Cursor — Emplois du temps EST Agadir

Version du 26 novembre 2026. À utiliser avec `docs/DECISIONS.md` (décisions) et `docs/BACKLOG.md` (stories et hypothèses H1 à H8).

**Mode d'emploi**
1. Copie d'abord les règles permanentes (section 0) dans `.cursorrules` ou `AGENTS.md`.
2. Envoie **un seul prompt à la fois**, dans l'ordre. Ne passe au suivant qu'après avoir lancé les tests, relu le code et fait un `git commit`.
3. Si Cursor propose de sortir du cadre de la tâche, refuse et rappelle-lui la section « Ne pas faire ».
4. À la fin de chaque sprint, envoie le prompt de revue (section 5).

## 0. Règles permanentes

```text
Tu travailles sur une application Laravel 12 + React (Vite, TypeScript, Tailwind, React Query) de gestion des emplois du temps de l'EST Agadir.

Avant CHAQUE tâche, lis docs/DECISIONS.md et docs/BACKLOG.md. En cas de contradiction avec un autre document, DECISIONS.md gagne. docs/archive/ est obsolète : ne t'en sers jamais.

Règles :
1. Une tâche = un résultat vérifiable. Ne fais rien en dehors de la tâche demandée.
2. Tables, colonnes, classes et variables en anglais. Textes de l'interface et messages d'erreur en français.
3. Le temps se manipule en heures réelles, intervalles [début, fin). Jamais de numéro de créneau pour détecter un conflit.
4. Aucun rôle par défaut. Les autorisations sont vérifiées côté serveur (Policies), jamais seulement dans React.
5. Ne stocke ni ne demande jamais le mot de passe de l'école (e-mail universitaire).
6. Les routes publiques ne renvoient que des données publiées, avec des identifiants ULID non énumérables.
7. Ne touche pas au dossier solver/ (réservé à la v2).
8. N'ajoute aucune dépendance sans la justifier en une phrase.
9. Écris les tests en même temps que le code. Lance `php artisan test` et, côté front, `npm run build` avant de conclure.
10. Ne fais pas de commit : je le ferai moi-même.

À la fin de chaque tâche, donne : la liste des fichiers créés ou modifiés, les commandes pour vérifier, et les points que tu as dû supposer.
```

## 1. Sprint 1 — Fondations et référentiels

### P1.1 — Réaligner le dépôt (US-01)

```text
Tâche : réaligner le dépôt sur docs/DECISIONS.md.

À faire :
1. Crée docs/archive/ et déplace-y l'ancien document "Conception - Emplois du temps universitaires.md" ainsi que sa copie dans Data/. Ajoute en tête de chaque fichier déplacé : "OBSOLÈTE — remplacé par docs/DECISIONS.md".
2. Ajoute Data/ au .gitignore (les PDF sources y seront déposés).
3. Réécris le README : objectif de la v1 (saisie manuelle, conflits, calendrier public, versions, avis), pile technique, commandes de lancement (backend et frontend), lien vers DECISIONS.md et BACKLOG.md.
4. Dans solver/, ajoute un README.md d'une ligne : "Réservé à la v2. Ne pas modifier avant la fin de la v1."
5. Ne supprime aucun fichier.

Vérification : git status ne montre que des déplacements et ajouts ; le README est cohérent avec DECISIONS.md.
Ne pas faire : toucher au code Laravel ou React.
```

### P1.2 — Départements et rôles avec périmètre (US-02)

```text
Tâche : remplacer le rôle unique par des rôles avec périmètre.

À faire :
1. Migration : table departments (id, code unique, name, is_active par défaut true).
2. Migration : table user_roles (id, user_id, role, department_id nullable). role ∈ admin, coordinator, teacher, student. Contrainte d'unicité sur (user_id, role, department_id). department_id est obligatoire pour coordinator, interdit pour admin et student.
3. Migre les données existantes : chaque ancien users.role devient une ligne de user_roles, puis supprime la colonne users.role. Supprime toute valeur par défaut "admin".
4. Modèles et relations (User hasMany UserRole). Ajoute des méthodes hasRole($role, $departmentId = null) et isAdmin().
5. Seeder : les 5 départements (Génie Bio-Industriel, Génie Électrique, Génie Informatique, Techniques de communication et de commercialisation, Techniques de Management) et un compte admin de DÉVELOPPEMENT, créé seulement si l'application tourne en local.
6. Adapte GET /api/user pour renvoyer les rôles avec leur département.
7. Tests : un compte sans rôle n'accède à aucune route protégée métier ; un coordinateur sans département est refusé ; l'utilisateur de développement n'est pas créé en production.

Ne pas faire : écrans React, CRUD des départements, authentification des étudiants.
```

### P1.3 — Autorisations (US-02)

```text
Tâche : mettre en place les autorisations côté serveur.

À faire :
1. Crée un middleware et/ou des Gates/Policies réutilisables : "role:admin", "role:coordinator", "role:teacher".
2. Une règle générique : un coordinateur n'agit que sur les ressources de son département ; un administrateur agit partout ; un enseignant n'agit que sur ses propres données.
3. Crée une route de test GET /api/admin/ping réservée à l'administrateur et GET /api/coordinator/ping réservée aux coordinateurs.
4. Tests : accès refusé (403) pour un mauvais rôle, accès refusé (401) sans connexion, un coordinateur du département A ne touche pas au département B.

Ne pas faire : modèles métier ou CRUD (viendront ensuite).
```

### P1.4 — Comptes du personnel (US-03)

```text
Tâche : permettre à l'administrateur de gérer les comptes du personnel.

Contexte : la connexion du personnel par e-mail et mot de passe locaux est PROVISOIRE (hypothèse H7), en attendant la réponse du service informatique. Isole la vérification derrière une interface StaffAuthenticator pour pouvoir la remplacer.

À faire :
1. Table teachers (id, user_id nullable, department_id, display_name, email unique, is_active).
2. API réservée à l'administrateur : lister, créer (enseignant ou coordinateur), modifier, désactiver et réactiver. JAMAIS de suppression physique.
3. L'e-mail d'un enseignant doit se terminer par @uiz.ac.ma ; refuse tout autre domaine.
4. Un compte désactivé ne peut plus se connecter (Sanctum) et ses sessions sont invalidées.
5. Attribution d'un rôle avec département (coordinator) via l'API.
6. Tests : domaine refusé, désactivation bloque la connexion, un coordinateur ne peut pas créer de compte.

Ne pas faire : écrans React, connexion des étudiants.
```

### P1.5 — Structure académique (US-04, US-05, US-06)

```text
Tâche : référentiels de la structure académique, API seulement.

Tables :
- programs (department_id, code, name, type ∈ DUT, DBT, BACHELOR, is_active)
- academic_years (label, start_date, end_date, is_current)
- program_offerings : un parcours annuel = programme + année + semestre (entier) + régime ∈ initial, flexible ; champ public_id (ULID, unique)
- groups (program_offering_id, parent_id nullable, name, type ∈ promotion, section, td, tp, size nullable, public_id ULID)
- subjects (code nullable, name) et table pivot offering_subject (program_offering_id, subject_id)

Règles :
1. Un groupe n'a qu'un parent, du même parcours ; refuse les cycles ; refuse un parent plus bas dans la hiérarchie que l'enfant (promotion > section > td/tp).
2. CRUD réservé à l'administrateur ; lecture permise aux coordinateurs de leur département.
3. Le champ is_active remplace toute suppression ; refuse la désactivation d'un groupe qui porte des séances (cette règle sera testée au sprint 2, prévois l'emplacement).
4. Exemples à supporter : GLIN (parcours initial S5), GLIN-TA (flexible S5), groupes G1/G2 sous une section.

Tests : création d'un arbre de groupes, cycle refusé, parent d'un autre parcours refusé, accès par rôle.
Ne pas faire : écrans React, séances, modules avec volumes horaires.
```

### P1.6 — Ressources : salles et grilles (US-07, US-08)

```text
Tâche : salles et grilles horaires, API seulement.

Tables :
- rooms (name unique, building nullable, capacity, type ∈ amphi, classroom, computer, lab, is_active)
- time_grids (name, regime ∈ initial, flexible) et time_grid_slots (time_grid_id, day_of_week 1-7, start_time, end_time)

Règles :
1. Les salles sont saisies par l'administrateur uniquement (nom, capacité, type).
2. Normalise le nom de salle à l'enregistrement (supprime les espaces en trop, unifie la casse) et refuse les doublons après normalisation. Exemples à traiter comme identiques : "Salle 0 - 2" et "Salle 0-2", "AMPHI 2" et "Amphi 2".
3. Les grilles sont des SUGGESTIONS pour l'interface. Aucune contrainte de conflit ne s'appuie dessus.
4. Seeder des deux grilles : initial 08:30–10:15, 10:30–12:15, 14:30–16:15, 16:30–18:15 du lundi au vendredi et samedi matin ; flexible 09:00–12:00, 14:00–17:00, 18:30–21:30, samedi et dimanche inclus.

Tests : doublon de salle après normalisation, capacité négative refusée, lecture des grilles.
Ne pas faire : écrans React.
```

### P1.7 — Écrans d'administration (US-09)

```text
Tâche : écrans React d'administration des référentiels.

Cadre : React + TypeScript + Tailwind + React Query. Textes en français. Utilise le client Axios existant.

À faire :
1. Menu latéral selon le rôle (administrateur : tout ; coordinateur : son département en lecture, plus ses données).
2. Écrans de liste, création, modification et désactivation pour : départements, programmes, années, parcours annuels, groupes (affichage en arbre), modules, salles, enseignants.
3. Formulaires avec validation côté client ET affichage des erreurs 422 du serveur.
4. Composants réutilisables : DataTable, FormField, ConfirmDialog, StatusBadge.
5. Un message clair quand l'API renvoie 403.

Ne pas faire : calendrier, séances, appels vers des routes qui n'existent pas encore.
Vérification : npm run build sans erreur ; saisie complète d'une filière depuis l'interface.
```

### P1.8 — Jeu de données pilote (US-10)

```text
Tâche : seeder de données pilotes, utilisable en local uniquement.

Parcours à créer : GLIN (initial S5), GLIN-TA (flexible S5), MCD-TA (flexible S5), CDL2 (initial S3), avec leurs départements, un arbre de groupes (dont G1 et G2 pour CDL2), les modules, une vingtaine d'enseignants (e-mails fictifs en @uiz.ac.ma) et les salles utilisées (Salle 101, 102, 103, 0-2, Amphi 1, Amphi 2, INFO2, INFO3, INFO4, INFO6, INFO7) avec capacités plausibles.

Règles :
1. Aucune séance dans ce seeder (viendra au sprint 2).
2. N'utilise pas de données personnelles réelles de la scolarité.
3. Le seeder refuse de s'exécuter si APP_ENV=production.
4. Idempotent : le relancer ne crée pas de doublons.

Vérification : php artisan db:seed puis consultation dans les écrans d'administration.
```

## 2. Sprint 2 — Séances et conflits

### P2.1 — Modèle des séances (US-11, US-12)

```text
Tâche : migrations et modèles des séances, des indisponibilités et des périodes.

Tables :
- timetable_versions (program_offering_id, number, status ∈ draft, submitted, published, archived par défaut draft, effective_from nullable, reason nullable, created_by, public_id ULID)
- sessions (timetable_version_id, subject_id, type string libre, category ∈ regular, ds, retake, kind ∈ recurring, one_off, day_of_week nullable, event_date nullable, start_time, end_time, valid_from nullable, valid_to nullable, mode ∈ onsite, online, room_id nullable, notes nullable)
- session_groups (session_id, group_id) ; session_teachers (session_id, teacher_id)
- teacher_unavailabilities (teacher_id, day_of_week nullable, date nullable, start_time, end_time, valid_from nullable, valid_to nullable)
- calendar_periods (type ∈ course, ds, retake, defense, label, start_date, end_date, department_id nullable)

Règles de validation (dans un FormRequest ET dans le modèle) :
1. end_time > start_time.
2. recurring : day_of_week et valid_from obligatoires, event_date interdit. one_off : event_date obligatoire, day_of_week interdit.
3. onsite : room_id obligatoire. online : room_id interdit.
4. Au moins un groupe et un enseignant par séance.
5. Une séance appartient à une version en brouillon pour être modifiée.

Fournis des factories pour tout. Tests de validation pour chaque règle.
Ne pas faire : détection de conflits, API HTTP, écrans.
```

### P2.2 — Détecteur de conflits (US-13, US-17)

```text
Tâche : service ConflictDetector, PUR (sans HTTP), très testé.

Entrée : un CandidateSession (mêmes champs qu'une séance, groupes, enseignants, salle, mode, id existant éventuel pour une modification). Une interface EffectiveSessionProvider fournit les séances à comparer (implémentation provisoire : toutes les séances des versions non archivées, sauf celle du candidat).
Sortie : une liste de Conflict (type, id de la ressource, id de la séance en conflit, plage, message français).

Règles (heures réelles, intervalles [début, fin), deux plages qui se touchent ne se chevauchent pas) :
1. SALLE : séances onsite uniquement, même salle, plages qui se chevauchent le même jour effectif.
2. ENSEIGNANT : au moins un enseignant commun, toutes filières et tous départements confondus.
3. GROUPE : groupes identiques, ou lien parent/descendant dans un sens ou dans l'autre. Deux groupes frères ne sont PAS en conflit.
4. INDISPONIBILITÉ : l'enseignant a une indisponibilité qui recoupe la séance.
5. CAPACITÉ : capacité de la salle < somme des effectifs des groupes (ignorer si un effectif est inconnu, renvoyer un avertissement). Interdire de choisir un parent et son descendant ensemble (H8).
6. TYPE DE SALLE : un type contenant "TP" exige une salle de type computer ou lab.
7. Une séance en ligne ne réserve aucune salle mais reste soumise aux règles enseignant et groupe.
8. Jour effectif : une séance récurrente s'applique à une date D si le jour de semaine correspond, si D est dans [valid_from, valid_to], et si D n'est pas dans une période de type ds ou retake qui concerne son parcours. Une séance ponctuelle s'applique à sa date.
9. Comparaison récurrente contre récurrente : intersection des périodes de validité ET même jour de semaine ET chevauchement horaire. Récurrente contre ponctuelle : tester à la date de la ponctuelle.
10. Une séance ne se compare pas à elle-même lors d'une modification.

Tests obligatoires, un par cas :
- chevauchement partiel de salle ; plages consécutives (fin = début) sans conflit ; jours différents ;
- périodes de validité disjointes sans conflit ;
- même enseignant dans deux parcours différents ;
- deux enseignants dont un seul est occupé ;
- groupe parent contre enfant (les deux sens) ; groupes frères sans conflit ;
- séance en ligne qui ignore la salle mais pas l'enseignant ;
- séance mutualisée entre deux parcours : une seule séance, pas de conflit avec elle-même ;
- indisponibilité datée et hebdomadaire ;
- capacité insuffisante ; TP dans une salle non adaptée ;
- DS ponctuel contre cours récurrent un jour de semaine de DS (cours suspendu, pas de conflit) ;
- cours récurrent contre ponctuel hors période de DS (conflit) ;
- grilles différentes dont les heures se chevauchent (temps aménagé 13:00–16:00 contre 14:00–17:00).

Ne pas faire : routes HTTP, écrans, écriture en base.
```

### P2.3 — Enregistrement transactionnel (US-14)

```text
Tâche : API des séances avec contrôle de conflits transactionnel.

Routes (authentifiées, réservées à l'administrateur ou au coordinateur du département du parcours) :
- POST /api/sessions/check : contrôle INDICATIF, sans aucune écriture ; renvoie la liste des conflits.
- POST /api/sessions, PATCH /api/sessions/{id}, DELETE /api/sessions/{id}.

Règles :
1. Chaque écriture se fait dans UNE transaction : verrouille (lockForUpdate) les lignes des salles, enseignants et groupes concernés, DANS UN ORDRE STABLE (par type puis par id) pour éviter les interblocages ; recalcule les conflits avec ConflictDetector ; écrit seulement s'il n'y en a aucun.
2. Conflit : réponse 409 avec la liste des conflits. Données invalides : 422.
3. Un coordinateur ne voit que les détails de ses propres séances. Pour une séance d'un autre département, le conflit indique seulement "ressource occupée à cette heure", sans module ni groupe.
4. Impossible de modifier une séance d'une version qui n'est pas en brouillon.
5. Aucune dérogation : aucun conflit n'est toléré.

Tests : succès, 409, 422, 403 par rôle, masquage des détails inter-départements, version publiée non modifiable. Test de concurrence : deux créations simultanées de séances en conflit → une seule réussit. Ce test exige MySQL ou PostgreSQL ; saute-le explicitement sur SQLite avec un message clair.

Ne pas faire : écrans React, séances partagées entre départements (tâche suivante).
```

### P2.4 — Séances partagées (US-15)

```text
Tâche : séances partagées entre plusieurs parcours.

Contexte (hypothèses H1 et H2) : une séance appartient à la version d'un parcours "propriétaire" et peut lier des groupes d'autres parcours. Exemple réel : "Entrepreneuriat et innovation digitale", mardi 18:30–21:30, Salle 102, M. Samhale, partagée entre GLIN-TA et MCD-TA.

À faire :
1. Autorise session_groups à relier des groupes de parcours différents.
2. Règle : si les groupes d'une séance relèvent de plusieurs DÉPARTEMENTS, seul l'administrateur peut la créer ou la modifier. Pour un seul département, le coordinateur suffit.
3. Dans les vues par parcours, par groupe, par enseignant et par salle (préparées pour l'API publique), une séance partagée apparaît UNE fois par vue, sans doublon.
4. Une séance partagée ne génère aucun faux conflit avec elle-même (groupes, enseignant et salle sont les mêmes).
5. La publication de la version du parcours propriétaire rend la séance visible dans les autres parcours ; documente ce comportement dans docs/.

Tests : séance partagée GLIN-TA/MCD-TA sans faux conflit ; refus pour un coordinateur sur une séance inter-départements ; apparition dans les deux parcours.
Ne pas faire : écrans, API publique.
```

### P2.5 — Indisponibilités des enseignants (US-12)

```text
Tâche : API des indisponibilités.

À faire :
1. Un enseignant crée, modifie et supprime SES indisponibilités (hebdomadaires avec jour et plage, ou datées).
2. Un coordinateur les consulte pour les enseignants de son département ; l'administrateur pour tous.
3. Après création d'une indisponibilité, renvoie la liste des séances existantes qu'elle recoupe, à titre d'information (jamais bloquant).
4. Tests : droits par rôle, chevauchement détecté, enseignant ne touchant pas aux données d'un autre.

Ne pas faire : écran React (sprint 3).
```

### P2.6 — Écran de saisie d'une séance (US-16)

```text
Tâche : formulaire React de saisie des séances.

À faire :
1. Choix du parcours et de sa version en brouillon.
2. Champs : module, type (liste modifiable), groupes (sélection dans l'arbre, parent et descendant refusés), enseignants (plusieurs), mode présentiel ou en ligne, salle (si présentiel), récurrente ou ponctuelle, jour ou date, heure de début et de fin (saisie d'heures réelles), période de validité.
3. Boutons de suggestion issus de la grille du parcours (ex. "08:30–10:15") qui remplissent les heures ; l'utilisateur peut les modifier librement.
4. Contrôle en direct via POST /api/sessions/check à chaque changement (avec anti-rebond) ; affiche chaque conflit en français (type, ressource, plage).
5. Bouton d'enregistrement désactivé tant qu'un conflit existe ; gérer aussi une 409 renvoyée à l'enregistrement.
6. Liste des séances de la version avec modification et suppression.

Ne pas faire : calendrier visuel (sprint 3), avis.
Vérification : saisie complète de GLIN-TA, dont la séance partagée avec MCD-TA.
```

## 3. Sprint 3 — Consultation publique, versions, enseignants

### P3.1 — API publique (US-18)

```text
Tâche : API publique de consultation.

Routes sans authentification, préfixe /api/public :
- GET /offerings : liste des parcours ayant une version publiée.
- GET /timetable?offering={ulid} ou group={ulid} ou teacher={ulid} ou room={ulid}&from=YYYY-MM-DD&to=YYYY-MM-DD

Règles :
1. Uniquement les versions PUBLIÉES. Jamais de brouillons, d'indisponibilités, de comptes ou d'e-mails.
2. Identifiants publics en ULID ; aucun identifiant auto-incrémenté dans les URL ni dans les réponses.
3. Le serveur calcule les occurrences pour la période demandée (maximum 31 jours) : séances récurrentes développées, périodes de DS et de rattrapages qui suspendent les cours, séances ponctuelles incluses.
4. Une séance partagée apparaît une seule fois par vue.
5. Réponse : version et date d'effet, puis la liste des occurrences (date, début, fin, module, type, enseignants, groupes, salle ou "En ligne").
6. Mise en cache par version publiée et période, invalidée à chaque publication ; limitation de débit (réponse 429).
7. Les routes publiques utilisent des ressources API dédiées qui ne laissent passer que les champs listés.

Tests : brouillon jamais renvoyé ; ULID inconnu → 404 sans fuite ; période de DS sans cours ; séance partagée présente une fois ; 429 au-delà de la limite ; période supérieure à 31 jours refusée.
Ne pas faire : écrans, workflow de publication (tâche suivante).
```

### P3.2 — Versions et publication (US-20)

```text
Tâche : workflow de versions.

États : draft → submitted → published → archived.

Routes :
- POST /api/versions : crée un brouillon pour un parcours, vide ou copié de la version publiée (les séances sont dupliquées).
- POST /api/versions/{id}/submit : réservé au coordinateur du département (ou administrateur).
- POST /api/versions/{id}/publish : réservé à l'administrateur ; exige effective_from et reason.
- POST /api/versions/{id}/reject : repasse en brouillon avec un commentaire.

Règles :
1. À la soumission ET à la publication, relance le contrôle de conflits sur toutes les séances de la version ; refuse si un conflit existe.
2. La publication est atomique : la version publiée précédente du même parcours passe en archivée, la nouvelle devient publiée, le cache public est invalidé.
3. Une version publiée ne se modifie plus.
4. Adapte EffectiveSessionProvider : comparer avec les séances des versions PUBLIÉES des autres parcours et avec la version courante ; EXCLURE la version publiée que le brouillon remplace (sinon tout fait conflit avec l'ancienne version).
5. Chaque transition garde auteur, date et motif.

Tests : cycle complet ; publication refusée à un coordinateur ; version copiée sans faux conflit avec la version qu'elle remplace ; conflit détecté à la soumission ; publication atomique.
Ne pas faire : écrans.
```

### P3.3 — Calendrier public (US-19, US-23)

```text
Tâche : calendrier public en React.

À faire :
1. Pages publiques SANS connexion, avec le titre "Emplois du temps — EST Agadir".
2. Utilise FullCalendar (paquets core et timegrid, licence MIT) en français : vue semaine (timeGridWeek) sur ordinateur et vue liste (listWeek) sur téléphone.
3. Filtres : parcours, groupe, enseignant, salle ; chargement via GET /api/public/timetable, avec React Query.
4. Affiche la version et la date d'effet ; marque les séances en ligne ; place côte à côte les séances parallèles de groupes différents.
5. Mémorise le dernier filtre choisi dans le navigateur (localStorage, avec gestion des erreurs).
6. Plages horaires de l'affichage adaptées au parcours (le temps aménagé va jusqu'à 21:30).
7. Accessible : libellés clairs, contraste suffisant, navigation clavier.

Ne pas faire : fonctions d'administration, connexion étudiant.
Vérification : consulter GLIN-TA, GLIN et MCD-TA, y compris la séance partagée.
```

### P3.4 — Écrans des versions et du tableau de bord (US-20, US-21)

```text
Tâche : écrans React pour le workflow de versions.

À faire :
1. Liste des versions par parcours avec leur état, auteur et date.
2. Actions selon le rôle : créer un brouillon, soumettre (coordinateur), publier avec motif et date d'effet (administrateur), refuser avec commentaire.
3. Affiche les conflits renvoyés à la soumission ou à la publication, en français.
4. Tableau de bord : brouillons à compléter (coordinateur), versions à publier (administrateur), dernières publications.
5. Confirmation avant toute publication.

Ne pas faire : comparaison de versions (v2).
```

### P3.5 — « Mon planning » enseignant (US-22)

```text
Tâche : espace enseignant.

À faire :
1. Un enseignant connecté voit ses séances publiées, tous parcours confondus, dans le même calendrier que la vue publique.
2. Formulaire de saisie de ses indisponibilités (hebdomadaires ou datées), avec la liste des séances qu'elles recoupent, à titre d'information.
3. L'enseignant ne voit jamais les données d'un autre enseignant.

Tests côté serveur déjà couverts ; ajoute les tests React des composants principaux si le projet a Vitest, sinon passe cette étape.
```

## 4. Sprint 4 — Avis, étudiants, évaluations, PDF, démonstration

### P4.1 — Avis des enseignants (US-24, US-25)

```text
Tâche : avis.

Principe (DECISIONS.md section 7) : un avis ne modifie JAMAIS l'emploi du temps. Hypothèse H3 : la validation vaut publication.

Table announcements : id, public_id ULID, author_user_id, program_offering_id, session_id nullable, type ∈ online, cancel, postpone, retake, room_change, occurrence_date, start_time nullable, end_time nullable, room_id nullable, body, online_url nullable, status ∈ proposed, validated, rejected, validated_by, validated_at, rejection_reason.

Règles :
1. Un enseignant propose un avis sur une séance dont il est l'un des enseignants.
2. Validation par le coordinateur du département du parcours. Si la séance est liée à des groupes de plusieurs départements, seul l'administrateur valide. L'administrateur peut valider n'importe quel avis.
3. Seul un avis validé devient visible.
4. Le texte d'un avis validé est public ; online_url n'est JAMAIS renvoyé par l'API publique (voir tâche suivante).
5. À la création d'un avis avec date, heure et salle, renvoie des AVERTISSEMENTS (non bloquants) si la salle est déjà occupée à ce moment, en réutilisant ConflictDetector en lecture seule. Ne bloque rien.
6. Aucune écriture dans sessions.

Tests : circuit complet ; mauvais département refusé ; séance inter-départements validée seulement par l'administrateur ; avis jamais modificateur de l'emploi du temps ; lien absent de l'API publique ; avertissement de salle présent sans blocage.
Ne pas faire : écrans, connexion étudiants.
```

### P4.2 — Connexion des étudiants (US-26)

```text
Tâche : connexion des étudiants par code à usage unique.

Règles de sécurité fondamentales : l'application ne reçoit et ne stocke JAMAIS le mot de passe de l'école. Le contrôle d'identité repose sur la possession de la boîte e-mail.

À faire :
1. Interface StudentAuthenticator avec deux méthodes : requestCode(email) et verifyCode(email, code). Implémentation OneTimeCodeAuthenticator. Prépare une classe OAuthAuthenticator vide qui documente l'option SSO future, sans l'implémenter.
2. requestCode : normalise l'e-mail, exige le domaine @edu.uiz.ac.ma, génère un code à 6 chiffres, ne stocke que son hachage, expire après 10 minutes, envoie l'e-mail (en développement : pilote de messagerie "log", ou Mailpit).
3. verifyCode : maximum 5 tentatives par code, limitation de débit par e-mail et par adresse IP, code à usage unique.
4. En cas de succès : crée ou retrouve l'utilisateur avec le rôle student (sans mot de passe), ouvre une session Sanctum cookie.
5. Réponses identiques que l'adresse existe ou non, pour éviter l'énumération.
6. Déconnexion, et durée de session raisonnable.

Tests : mauvais domaine refusé ; code expiré ; trop de tentatives ; code réutilisé refusé ; aucune donnée de mot de passe stockée.
Ne pas faire : écrans, lien en ligne.
```

### P4.3 — Lien en ligne et écrans des avis (US-27)

```text
Tâche : écrans des avis et affichage du lien réservé.

À faire :
1. Enseignant : formulaire "Proposer un avis" lié à une séance (type, date, texte, lien si séance en ligne, salle si changement de salle), avec affichage des avertissements de salle.
2. Coordinateur et administrateur : file de validation (valider, refuser avec motif).
3. Page publique des avis validés par parcours : texte visible par tous.
4. Le lien en ligne n'apparaît que pour un étudiant connecté : sinon, bouton "Se connecter pour voir le lien". L'affichage indique l'enseignant et la filière, jamais le groupe.
5. Écran de connexion étudiant en deux étapes : adresse e-mail, puis code.
6. API : un point d'accès authentifié (étudiant, enseignant, coordinateur, administrateur) renvoie online_url ; l'API publique ne le renvoie jamais.

Tests : visiteur anonyme sans lien ; étudiant connecté avec lien ; groupe absent de l'affichage.
```

### P4.4 — DS, rattrapages et soutenances (US-28)

```text
Tâche : périodes d'évaluation et planning des DS.

Fonctionnement actuel : une semaine de DS, suivie d'une semaine de rattrapages, communes à l'école ; chaque département réserve ses semaines de soutenances.

À faire :
1. CRUD de calendar_periods : l'administrateur gère les périodes ds et retake (portée : toute l'école) et peut gérer toutes les soutenances ; un coordinateur gère uniquement les soutenances (defense) de son département.
2. Pendant une période ds ou retake, les cours récurrents des parcours concernés sont suspendus (déjà géré par ConflictDetector et l'API publique) ; affiche un bandeau sur le calendrier.
3. Planning des DS par parcours : séances ponctuelles de catégorie ds ou retake (module, date, heures, salle), saisies avec le même formulaire et le même contrôle de conflits.
4. Vue publique "Planning des DS" par parcours, imprimable.
5. Soutenances : seulement la période réservée, sans planning de jury.

Tests : cours suspendus pendant la semaine de DS ; coordinateur refusé hors de son département ; DS en conflit de salle refusé.
Ne pas faire : surveillants d'examens (v2).
```

### P4.5 — Export PDF (US-29)

```text
Tâche : export PDF avec dompdf (barryvdh/laravel-dompdf).

À faire :
1. À la publication d'une version, génère un PDF par parcours : établissement, filière, semestre, régime, numéro de version, date d'effet, date d'édition, tableau semaine avec les séances (module, type, enseignant, salle).
2. Stocke le fichier, expose un téléchargement public via l'identifiant ULID du parcours et de la version publiée.
3. Bouton "Télécharger en PDF" dans le calendrier public.
4. Si la génération échoue, la publication reste valide et l'erreur est journalisée.
5. Gère les caractères accentués et l'impression en paysage A4.

Tests : PDF généré à la publication ; téléchargement d'une version non publiée refusé ; en-tête avec la version et la date d'effet.
```

### P4.6 — Finalisation de la démonstration (US-30)

```text
Tâche : préparer la démonstration du 23/12 au vice-directeur.

À faire :
1. Compléter le seeder pilote avec des séances réalistes pour GLIN, GLIN-TA, MCD-TA et CDL2, y compris les séances partagées GLIN-TA/MCD-TA (Entrepreneuriat et innovation digitale, mardi 18:30 ; Langues et communication, samedi 9:00–12:00), la séance du dimanche 13:00–16:00 et les groupes G1/G2 de CDL2 ; versions publiées.
2. Ajouter des périodes de DS et de rattrapages, un avis validé et un avis en attente.
3. Écrire docs/DEMO.md : scénario pas à pas (visiteur, étudiant, enseignant, coordinateur, administrateur) avec comptes de test fictifs.
4. README de lancement en une page (installation, base de données, seeder, démarrage), .env.example complet.
5. Vérifier qu'aucun compte de test ni rôle par défaut n'est créé hors développement.
6. Corriger sans modifier le périmètre les bogues signalés dans docs/BUGS.md s'il existe.

Ne pas faire : nouvelles fonctionnalités.
```

## 5. Prompt de revue de fin de sprint

```text
Tâche : revue du sprint qui vient de se terminer, sans modifier de code.

1. Relis docs/DECISIONS.md et docs/BACKLOG.md.
2. Compare avec le code actuel et liste : les écarts avec DECISIONS.md, les règles métier sans test, les routes sans contrôle d'autorisation, les données exposées publiquement à tort, les hypothèses H1 à H8 qui ont été mal appliquées.
3. Classe les constats par gravité (bloquant, important, mineur).
4. Propose des correctifs sous forme de petits prompts d'une tâche chacun.

Ne modifie aucun fichier.
```

## 6. Prompt de correction de bogue

```text
Bogue : [description], observé en [action de l'utilisateur], résultat obtenu : [...], résultat attendu : [...].

1. Écris d'abord un test qui reproduit le bogue et échoue.
2. Corrige le code minimal nécessaire.
3. Vérifie que tous les tests passent.
4. Explique la cause en deux phrases.

Ne fais aucun autre changement.
```
