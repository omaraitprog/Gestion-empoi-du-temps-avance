# Séances partagées entre parcours

Une séance partagée est enregistrée une seule fois dans `timetable_sessions`, sous la version de son parcours propriétaire. Les groupes des autres parcours sont liés à cette même séance par `timetable_session_group`. Le pivot ne duplique donc ni la séance, ni son enseignant, ni sa salle.

## Droits de création et de modification

- Un coordinateur peut créer ou modifier une séance uniquement si tous les groupes concernés et le parcours propriétaire relèvent de son département.
- Dès que les groupes liés relèvent de plusieurs départements, seul un administrateur peut créer ou modifier la séance.
- Le parcours propriétaire doit être représenté par au moins un des groupes liés.
- Une séance ne peut être modifiée que tant que sa version propriétaire est en brouillon.

Les écritures privées passent par `POST /api/sessions` et `PATCH` ou `PUT /api/sessions/{public_id}`. Les identifiants des versions, modules, salles, groupes et enseignants reçus par ces routes sont leurs ULID publics. Le payload `group_ids` accepte donc des groupes de parcours différents.

## Consultation

La publication de la version propriétaire rend sa séance visible dans les parcours de tous ses groupes liés. La lecture publique récupère les séances publiées liées aux groupes du parcours consulté, puis filtre par groupe, enseignant ou salle. Les occurrences sont dédupliquées avec l’identifiant de la séance et la date : plusieurs liens de groupes ne produisent qu’une occurrence dans une vue donnée.

Le détecteur général de conflits est une user story séparée. Lorsqu’il sera ajouté, il devra comparer les séances, pas les lignes du pivot, et exclure la séance courante de ses propres comparaisons. Ainsi, partager une séance ne crée pas un conflit avec elle-même.
