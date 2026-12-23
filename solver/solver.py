#!/usr/bin/env python3
"""
Solveur CP-SAT (OR-Tools) pour la génération d'emplois du temps.

Usage :
    python solver/solver.py input.json output.json

Contraintes dures D1–D11 et souples S1–S7 (conception archivée, phase 4).
Les examens / surveillants (D12–D14) restent hors périmètre de ce script.
"""

from __future__ import annotations

import json
import sys
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

# ---------------------------------------------------------------------------
# Constantes
# ---------------------------------------------------------------------------

JOURS_DEFAUT = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"]

TYPES_SALLE_TP = frozenset({"tp", "computer", "lab", "info", "informatique"})
TYPES_SALLE_COURS = frozenset(
    {"amphi", "cours", "classroom", "td", "salle", "lecture", "amphitheatre", "amphithéâtre"}
)
TYPES_SEANCE_TP = frozenset({"tp"})
TYPES_SEANCE_COURS = frozenset({"cours", "td", "cm", "cours/td", "td|tp", "cm/td"})

POIDS_DEFAUT = {"S1": 5, "S2": 4, "S3": 2, "S4": 3, "S5": 1, "S6": 1, "S7": 1}

# Créneaux du matin / après-midi (numéros)
MATIN = frozenset({1, 2})
APRES_MIDI = frozenset({3, 4})


# ---------------------------------------------------------------------------
# Structures
# ---------------------------------------------------------------------------


@dataclass
class Creneau:
    id: int
    num: int
    heure_debut: str = ""
    heure_fin: str = ""
    ouvert_samedi: bool = True


@dataclass
class Salle:
    id: int
    nom: str
    type: str
    capacite: int


@dataclass
class Groupe:
    id: int
    nom: str
    classe_id: int | None
    parent_id: int | None
    effectif: int = 0


@dataclass
class Seance:
    id: int
    module: int
    type: str
    groupes: list[int]
    effectif: int
    enseignants_possibles: list[int]
    duree_creneaux: int = 1
    classe_id: int | None = None
    parallel_key: str | None = None
    en_ligne: bool = False


@dataclass
class Indisponibilite:
    enseignant: int
    jour: str
    creneau: int  # id ou num du créneau
    stricte: bool = True
    poids: int = 5


@dataclass
class Probleme:
    jours: list[str]
    creneaux: list[Creneau]
    salles: list[Salle]
    groupes: dict[int, Groupe]
    enseignants: dict[int, str]
    seances: list[Seance]
    indisponibilites: list[Indisponibilite]
    jours_bloques: set[str]
    max_creneaux_par_jour: int
    timeout_s: float
    poids: dict[str, int]
    occupations_salles: set[tuple[int, str, int]] = field(default_factory=set)
    occupations_enseignants: set[tuple[int, str, int]] = field(default_factory=set)
    occupations_groupes: set[tuple[int, str, int]] = field(default_factory=set)
    # index utiles
    creneau_by_id: dict[int, Creneau] = field(default_factory=dict)
    creneau_by_num: dict[int, Creneau] = field(default_factory=dict)
    salle_by_id: dict[int, Salle] = field(default_factory=dict)


@dataclass
class Placement:
    seance_id: int
    jour: str
    creneau: int  # id
    creneau_num: int
    salle: int | None
    enseignant: int
    heure_debut: str = ""
    heure_fin: str = ""


# ---------------------------------------------------------------------------
# Chargement
# ---------------------------------------------------------------------------


def _as_int(value: Any, label: str) -> int:
    try:
        return int(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{label} invalide : {value!r}") from exc


def charger_probleme(data: dict[str, Any]) -> Probleme:
    if not isinstance(data, dict):
        raise ValueError("Le fichier d'entrée doit être un objet JSON.")

    params = data.get("parametres") or {}
    poids = dict(POIDS_DEFAUT)
    poids.update({str(k): int(v) for k, v in (params.get("poids") or {}).items()})

    jours = list(data.get("jours") or JOURS_DEFAUT)
    if not jours:
        raise ValueError("Aucun jour fourni.")

    creneaux_raw = data.get("creneaux") or []
    if not creneaux_raw:
        raise ValueError("Aucun créneau fourni.")

    creneaux: list[Creneau] = []
    for raw in creneaux_raw:
        cid = _as_int(raw.get("id", raw.get("num")), "creneau.id")
        num = _as_int(raw.get("num", raw.get("id")), "creneau.num")
        creneaux.append(
            Creneau(
                id=cid,
                num=num,
                heure_debut=str(raw.get("heure_debut") or ""),
                heure_fin=str(raw.get("heure_fin") or ""),
                ouvert_samedi=bool(raw.get("ouvert_samedi", num <= 2)),
            )
        )
    creneaux.sort(key=lambda c: c.num)

    salles: list[Salle] = []
    for raw in data.get("salles") or []:
        salles.append(
            Salle(
                id=_as_int(raw["id"], "salle.id"),
                nom=str(raw.get("nom") or raw["id"]),
                type=str(raw.get("type") or "classroom").lower().strip(),
                capacite=_as_int(raw.get("capacite", 0), "salle.capacite"),
            )
        )
    if not salles:
        raise ValueError("Aucune salle fournie.")

    groupes: dict[int, Groupe] = {}
    for raw in data.get("groupes") or []:
        gid = _as_int(raw["id"], "groupe.id")
        groupes[gid] = Groupe(
            id=gid,
            nom=str(raw.get("nom") or gid),
            classe_id=(
                _as_int(raw["classe_id"], "groupe.classe_id")
                if raw.get("classe_id") is not None
                else None
            ),
            parent_id=(
                _as_int(raw["parent_id"], "groupe.parent_id")
                if raw.get("parent_id") is not None
                else None
            ),
            effectif=_as_int(raw.get("effectif", 0), "groupe.effectif"),
        )

    enseignants: dict[int, str] = {}
    for raw in data.get("enseignants") or []:
        eid = _as_int(raw["id"], "enseignant.id")
        enseignants[eid] = str(raw.get("nom") or eid)

    seances: list[Seance] = []
    for raw in data.get("seances") or []:
        sid = _as_int(raw["id"], "seance.id")
        gids: list[int] = []
        if raw.get("groupes"):
            gids = [_as_int(g, "seance.groupes") for g in raw["groupes"]]
        elif raw.get("groupe") is not None:
            gids = [_as_int(raw["groupe"], "seance.groupe")]
        if not gids:
            raise ValueError(f"Séance {sid} : aucun groupe.")

        ens = [_as_int(e, "enseignants_possibles") for e in (raw.get("enseignants_possibles") or [])]
        if not ens:
            raise ValueError(f"Séance {sid} : aucun enseignant possible.")

        for e in ens:
            enseignants.setdefault(e, str(e))

        classe_id = None
        if raw.get("classe_id") is not None:
            classe_id = _as_int(raw["classe_id"], "seance.classe_id")
        elif gids and gids[0] in groupes and groupes[gids[0]].classe_id is not None:
            classe_id = groupes[gids[0]].classe_id

        parallel_key = raw.get("parallel_key")
        if parallel_key is None and classe_id is not None:
            stype = str(raw.get("type") or "").lower().strip()
            if stype in {"td", "tp"}:
                parallel_key = f"{raw.get('module')}-{stype}-{classe_id}"

        seances.append(
            Seance(
                id=sid,
                module=_as_int(raw.get("module", 0), "seance.module"),
                type=str(raw.get("type") or "cours").lower().strip(),
                groupes=gids,
                effectif=_as_int(raw.get("effectif", 0), "seance.effectif"),
                enseignants_possibles=ens,
                duree_creneaux=max(1, _as_int(raw.get("duree_creneaux", 1), "duree_creneaux")),
                classe_id=classe_id,
                parallel_key=str(parallel_key) if parallel_key else None,
                en_ligne=bool(raw.get("en_ligne", False)),
            )
        )

    if not seances:
        raise ValueError("Aucune séance à placer.")

    indis: list[Indisponibilite] = []
    for raw in data.get("indisponibilites") or []:
        indis.append(
            Indisponibilite(
                enseignant=_as_int(raw["enseignant"], "indisponibilite.enseignant"),
                jour=str(raw["jour"]).lower().strip(),
                creneau=_as_int(raw.get("creneau", raw.get("creneau_id")), "indisponibilite.creneau"),
                stricte=bool(raw.get("stricte", True)),
                poids=_as_int(raw.get("poids", poids["S1"]), "indisponibilite.poids"),
            )
        )

    jours_bloques = {str(j).lower().strip() for j in (data.get("jours_bloques") or [])}

    occupations_salles: set[tuple[int, str, int]] = set()
    occupations_enseignants: set[tuple[int, str, int]] = set()
    occupations_groupes: set[tuple[int, str, int]] = set()
    for raw in data.get("occupations") or []:
        jour = str(raw.get("jour") or "").lower().strip()
        if not jour:
            continue
        creneau = _as_int(raw.get("creneau", raw.get("creneau_id")), "occupation.creneau")
        if raw.get("salle") is not None:
            occupations_salles.add((_as_int(raw["salle"], "occupation.salle"), jour, creneau))
        for enseignant in raw.get("enseignants") or []:
            occupations_enseignants.add((_as_int(enseignant, "occupation.enseignant"), jour, creneau))
        for groupe in raw.get("groupes") or []:
            occupations_groupes.add((_as_int(groupe, "occupation.groupe"), jour, creneau))

    probleme = Probleme(
        jours=[j.lower().strip() for j in jours],
        creneaux=creneaux,
        salles=salles,
        groupes=groupes,
        enseignants=enseignants,
        seances=seances,
        indisponibilites=indis,
        jours_bloques=jours_bloques,
        max_creneaux_par_jour=_as_int(params.get("max_creneaux_par_jour", 3), "max_creneaux_par_jour"),
        timeout_s=float(params.get("timeout_s", 120)),
        poids=poids,
        occupations_salles=occupations_salles,
        occupations_enseignants=occupations_enseignants,
        occupations_groupes=occupations_groupes,
    )
    probleme.creneau_by_id = {c.id: c for c in creneaux}
    probleme.creneau_by_num = {c.num: c for c in creneaux}
    probleme.salle_by_id = {s.id: s for s in salles}
    return probleme


# ---------------------------------------------------------------------------
# Compatibilité salles / créneaux
# ---------------------------------------------------------------------------


def salle_compatible(seance: Seance, salle: Salle) -> bool:
    if seance.en_ligne:
        return True
    stype = seance.type
    rtype = salle.type
    if stype in TYPES_SEANCE_TP or "tp" in stype.split("|"):
        return rtype in TYPES_SALLE_TP
    if stype in TYPES_SEANCE_COURS or stype in {"cours", "td", "cm"}:
        # Cours/TD : pas de salle TP/labo dédiée
        if rtype in TYPES_SALLE_TP:
            return False
        return rtype in TYPES_SALLE_COURS or rtype not in TYPES_SALLE_TP
    # Types ouverts : capacité seule
    return True


def demi_journee(num: int) -> str:
    if num in MATIN:
        return "matin"
    if num in APRES_MIDI:
        return "apres_midi"
    return f"autre-{num}"


def creneaux_occupes(debut: Creneau, duree: int, creneaux_ordonnes: list[Creneau]) -> list[Creneau] | None:
    """Retourne les créneaux consécutifs couverts, ou None si placement invalide."""
    nums = [c.num for c in creneaux_ordonnes]
    if debut.num not in nums:
        return None
    idx = nums.index(debut.num)
    if idx + duree > len(creneaux_ordonnes):
        return None
    occupied = creneaux_ordonnes[idx : idx + duree]
    if duree > 1:
        dj = demi_journee(occupied[0].num)
        if any(demi_journee(c.num) != dj for c in occupied):
            return None
        for a, b in zip(occupied, occupied[1:]):
            if b.num != a.num + 1:
                return None
    return occupied


def resoudre_creneau_ref(probleme: Probleme, ref: int) -> Creneau | None:
    if ref in probleme.creneau_by_id:
        return probleme.creneau_by_id[ref]
    if ref in probleme.creneau_by_num:
        return probleme.creneau_by_num[ref]
    return None


def _creneau_refs(probleme: Probleme, creneau: int) -> set[int]:
    refs = {creneau}
    found = probleme.creneau_by_id.get(creneau) or probleme.creneau_by_num.get(creneau)
    if found is not None:
        refs.add(found.id)
        refs.add(found.num)
    return refs


def _groupe_et_lies(probleme: Probleme, gid: int) -> set[int]:
    lies = {gid}
    cur = probleme.groupes.get(gid)
    seen: set[int] = set()
    while cur is not None and cur.parent_id is not None and cur.parent_id not in seen:
        seen.add(cur.parent_id)
        lies.add(cur.parent_id)
        cur = probleme.groupes.get(cur.parent_id)
    for other in probleme.groupes.values():
        parent = other.parent_id
        visited: set[int] = set()
        while parent is not None and parent not in visited:
            if parent == gid:
                lies.add(other.id)
                break
            visited.add(parent)
            nxt = probleme.groupes.get(parent)
            parent = nxt.parent_id if nxt else None
    return lies


def _occupation_existante(
    probleme: Probleme,
    seance: Seance,
    jour: str,
    occupied: list[Creneau],
    salle_id: int | None,
    enseignant: int,
) -> bool:
    for creneau in occupied:
        refs = _creneau_refs(probleme, creneau.id) | _creneau_refs(probleme, creneau.num)
        if salle_id is not None and any((salle_id, jour, ref) in probleme.occupations_salles for ref in refs):
            return True
        if any((enseignant, jour, ref) in probleme.occupations_enseignants for ref in refs):
            return True
        for gid in seance.groupes:
            for lie in _groupe_et_lies(probleme, gid):
                if any((lie, jour, ref) in probleme.occupations_groupes for ref in refs):
                    return True
    return False


def groupes_en_conflit(probleme: Probleme, gids_a: list[int], gids_b: list[int]) -> bool:
    """True si deux ensembles de groupes se chevauchent (égalité ou parent/enfant)."""
    set_a = set(gids_a)
    set_b = set(gids_b)
    if set_a & set_b:
        return True

    def ancetres(gid: int) -> set[int]:
        seen: set[int] = set()
        cur: int | None = gid
        while cur is not None and cur not in seen:
            seen.add(cur)
            g = probleme.groupes.get(cur)
            cur = g.parent_id if g else None
        return seen

    for a in set_a:
        anc_a = ancetres(a)
        for b in set_b:
            if a in ancetres(b) or b in anc_a:
                return True
    return False


# ---------------------------------------------------------------------------
# Modèle CP-SAT
# ---------------------------------------------------------------------------


def construire_et_resoudre(probleme: Probleme) -> dict[str, Any]:
    from ortools.sat.python import cp_model

    model = cp_model.CpModel()
    creneaux = probleme.creneaux
    jours_utiles = [j for j in probleme.jours if j not in probleme.jours_bloques]

    # Clé de placement : (seance_id, jour, creneau_debut_id, salle_id|None, enseignant_id)
    # x[key] = BoolVar
    x: dict[tuple[Any, ...], Any] = {}
    # index par ressource
    par_enseignant: dict[tuple[int, str, int], list[Any]] = defaultdict(list)
    par_salle: dict[tuple[int, str, int], list[Any]] = defaultdict(list)
    par_groupe: dict[tuple[int, str, int], list[Any]] = defaultdict(list)
    # vars de la séance
    vars_seance: dict[int, list[Any]] = defaultdict(list)
    # pour parallèle : (parallel_key) -> list of (jour, debut_id) indicators
    parallel_slots: dict[str, dict[tuple[str, int], list[Any]]] = defaultdict(lambda: defaultdict(list))
    meta_placement: dict[tuple[Any, ...], dict[str, Any]] = {}

    salles_online = [None]  # placeholder salle pour en ligne

    def salles_pour(seance: Seance) -> list[int | None]:
        if seance.en_ligne:
            return salles_online
        return [
            s.id
            for s in probleme.salles
            if salle_compatible(seance, s) and s.capacite >= seance.effectif
        ]

    # --- Création des variables (filtrées) ---
    for seance in probleme.seances:
        salles_ok = salles_pour(seance)
        if not salles_ok:
            return _impossible(
                probleme,
                [
                    f"D5/D6 : aucune salle compatible pour la séance {seance.id} "
                    f"(type={seance.type}, effectif={seance.effectif})."
                ],
            )

        for jour in jours_utiles:
            for debut in creneaux:
                # D10 : samedi après-midi / créneaux non ouverts
                if jour == "samedi" and not debut.ouvert_samedi:
                    continue

                occupied = creneaux_occupes(debut, seance.duree_creneaux, creneaux)
                if occupied is None:
                    continue

                # Si un créneau intermédiaire n'est pas ouvert le samedi
                if jour == "samedi" and any(not c.ouvert_samedi for c in occupied):
                    continue

                for salle_id in salles_ok:
                    for ens in seance.enseignants_possibles:
                        # D9 : indisponibilités strictes
                        if _est_indisponible_stricte(probleme, ens, jour, occupied):
                            continue
                        # Séances déjà publiées : salle, enseignant ou groupe déjà pris
                        if _occupation_existante(probleme, seance, jour, occupied, salle_id, ens):
                            continue

                        key = (seance.id, jour, debut.id, salle_id, ens)
                        var = model.NewBoolVar(f"x_s{seance.id}_{jour}_c{debut.id}_r{salle_id}_e{ens}")
                        x[key] = var
                        vars_seance[seance.id].append(var)
                        meta_placement[key] = {
                            "occupied": occupied,
                            "debut": debut,
                            "salle_id": salle_id,
                            "enseignant": ens,
                        }

                        for c in occupied:
                            par_enseignant[(ens, jour, c.id)].append(var)
                            if salle_id is not None:
                                par_salle[(salle_id, jour, c.id)].append(var)
                            for gid in seance.groupes:
                                par_groupe[(gid, jour, c.id)].append(var)

                        if seance.parallel_key:
                            parallel_slots[seance.parallel_key][(jour, debut.id)].append(var)

        if not vars_seance[seance.id]:
            return _impossible(
                probleme,
                [
                    f"D1/D9/D10 : aucun créneau faisable pour la séance {seance.id} "
                    f"(enseignants={seance.enseignants_possibles})."
                ],
            )

    # --- D1 : chaque séance placée exactement une fois ---
    for seance in probleme.seances:
        model.Add(sum(vars_seance[seance.id]) == 1)

    # --- D2 : un enseignant ≤ 1 séance / créneau ---
    for (_ens, _jour, _cid), vars_list in par_enseignant.items():
        if len(vars_list) > 1:
            model.Add(sum(vars_list) <= 1)

    # --- D3 : une salle ≤ 1 séance / créneau ---
    for (_salle, _jour, _cid), vars_list in par_salle.items():
        if len(vars_list) > 1:
            model.Add(sum(vars_list) <= 1)

    # --- D4 : un groupe ≤ 1 séance / créneau (égalité ou parent/enfant, pas les frères) ---
    seance_by_id = {s.id: s for s in probleme.seances}
    for jour in jours_utiles:
        for c in creneaux:
            # Agrège les placements de chaque séance sur ce créneau
            vars_par_seance: dict[int, list[Any]] = defaultdict(list)
            for key, var in x.items():
                sid, j, _debut_id, _salle, _ens = key
                if j != jour:
                    continue
                meta = meta_placement[key]
                if any(oc.id == c.id for oc in meta["occupied"]):
                    vars_par_seance[sid].append(var)

            sids = list(vars_par_seance.keys())
            occ_flags: dict[int, Any] = {}
            for sid in sids:
                flag = model.NewBoolVar(f"d4_s{sid}_{jour}_c{c.id}")
                model.Add(sum(vars_par_seance[sid]) >= 1).OnlyEnforceIf(flag)
                model.Add(sum(vars_par_seance[sid]) == 0).OnlyEnforceIf(flag.Not())
                occ_flags[sid] = flag

            for i, sid_a in enumerate(sids):
                for sid_b in sids[i + 1 :]:
                    sa = seance_by_id[sid_a]
                    sb = seance_by_id[sid_b]
                    if groupes_en_conflit(probleme, sa.groupes, sb.groupes):
                        model.Add(occ_flags[sid_a] + occ_flags[sid_b] <= 1)

    # --- D7 / D8 : max créneaux / jour enseignant et groupe ---
    max_c = probleme.max_creneaux_par_jour

    # Pour chaque (enseignant, jour) : somme des créneaux occupés ≤ max
    ens_jour_creneaux: dict[tuple[int, str], dict[int, list[Any]]] = defaultdict(lambda: defaultdict(list))
    for (ens, jour, cid), vars_list in par_enseignant.items():
        ens_jour_creneaux[(ens, jour)][cid].extend(vars_list)

    for (ens, jour), by_c in ens_jour_creneaux.items():
        occupied_flags = []
        for cid, vars_list in by_c.items():
            flag = model.NewBoolVar(f"occ_e{ens}_{jour}_c{cid}")
            model.Add(sum(vars_list) >= 1).OnlyEnforceIf(flag)
            model.Add(sum(vars_list) == 0).OnlyEnforceIf(flag.Not())
            occupied_flags.append(flag)
        if occupied_flags:
            model.Add(sum(occupied_flags) <= max_c)

    grp_jour_creneaux: dict[tuple[int, str], dict[int, list[Any]]] = defaultdict(lambda: defaultdict(list))
    for (gid, jour, cid), vars_list in par_groupe.items():
        # Ne compter que les groupes « feuilles » présents dans le référentiel
        # (tous les ids indexés, y compris parents — max aussi pour la classe)
        grp_jour_creneaux[(gid, jour)][cid].extend(vars_list)

    for (gid, jour), by_c in grp_jour_creneaux.items():
        occupied_flags = []
        for cid, vars_list in by_c.items():
            flag = model.NewBoolVar(f"occ_g{gid}_{jour}_c{cid}")
            # Une même séance peut apparaître plusieurs fois via parent — unique via ≤1 déjà
            model.Add(sum(vars_list) >= 1).OnlyEnforceIf(flag)
            model.Add(sum(vars_list) == 0).OnlyEnforceIf(flag.Not())
            occupied_flags.append(flag)
        if occupied_flags:
            model.Add(sum(occupied_flags) <= max_c)

    # --- D11 : groupes TD/TP parallèles (même parallel_key → même jour/créneau début) ---
    parallel_inds: dict[str, dict[int, dict[tuple[str, int], Any]]] = {}
    for pkey, slot_map in parallel_slots.items():
        seances_p = [s for s in probleme.seances if s.parallel_key == pkey]
        if len(seances_p) < 2:
            continue
        parallel_inds[pkey] = {}
        for seance in seances_p:
            parallel_inds[pkey][seance.id] = {}
            for (jour, debut_id) in slot_map:
                mine = [
                    x[key]
                    for key in x
                    if key[0] == seance.id and key[1] == jour and key[2] == debut_id
                ]
                if not mine:
                    continue
                ind = model.NewBoolVar(f"par_{pkey}_s{seance.id}_{jour}_{debut_id}")
                model.Add(sum(mine) >= 1).OnlyEnforceIf(ind)
                model.Add(sum(mine) == 0).OnlyEnforceIf(ind.Not())
                parallel_inds[pkey][seance.id][(jour, debut_id)] = ind

        ids_p = [s.id for s in seances_p]
        ref_id = ids_p[0]
        ref_inds = parallel_inds[pkey][ref_id]
        for other_id in ids_p[1:]:
            other_inds = parallel_inds[pkey][other_id]
            common_slots = set(ref_inds) & set(other_inds)
            for slot in common_slots:
                model.Add(ref_inds[slot] == other_inds[slot])
            for slot, ind in ref_inds.items():
                if slot not in other_inds:
                    model.Add(ind == 0)
            for slot, ind in other_inds.items():
                if slot not in ref_inds:
                    model.Add(ind == 0)

    # --- Objectif : contraintes souples S1–S7 ---
    penalites: list[Any] = []
    w = probleme.poids

    # S1 : préférences / indisponibilités non strictes
    for ind in probleme.indisponibilites:
        if ind.stricte:
            continue
        cref = resoudre_creneau_ref(probleme, ind.creneau)
        if cref is None or ind.jour not in jours_utiles:
            continue
        poids = ind.poids if ind.poids else w["S1"]
        for key, var in x.items():
            sid, jour, _did, _salle, ens = key
            if ens != ind.enseignant or jour != ind.jour:
                continue
            meta = meta_placement[key]
            if any(oc.id == cref.id or oc.num == cref.num for oc in meta["occupied"]):
                penalites.append(var * poids)

    # Préparer occupation booléenne enseignant / groupe par (jour, créneau_num)
    def flags_occupation_ressource(
        prefix: str,
        par_res: dict[tuple[Any, str, int], list[Any]],
        res_ids: list[Any],
    ) -> dict[tuple[Any, str, int], Any]:
        """(res_id, jour, creneau_num) -> BoolVar occupé."""
        out: dict[tuple[Any, str, int], Any] = {}
        for rid in res_ids:
            for jour in jours_utiles:
                for c in creneaux:
                    vars_list = par_res.get((rid, jour, c.id), [])
                    flag = model.NewBoolVar(f"{prefix}_{rid}_{jour}_{c.num}")
                    if vars_list:
                        model.Add(sum(vars_list) >= 1).OnlyEnforceIf(flag)
                        model.Add(sum(vars_list) == 0).OnlyEnforceIf(flag.Not())
                    else:
                        model.Add(flag == 0)
                    out[(rid, jour, c.num)] = flag
        return out

    # Groupes réellement mentionnés dans les séances
    groupes_actifs = sorted({gid for s in probleme.seances for gid in s.groupes})
    enseignants_actifs = sorted({e for s in probleme.seances for e in s.enseignants_possibles})

    flags_grp = flags_occupation_ressource("g", par_groupe, groupes_actifs)
    flags_ens = flags_occupation_ressource("e", par_enseignant, enseignants_actifs)

    # S2 / S3 : trous (créneau libre entre deux séances)
    def ajouter_penalites_trous(
        flags: dict[tuple[Any, str, int], Any],
        res_ids: list[Any],
        poids: int,
        tag: str,
    ) -> None:
        if poids <= 0:
            return
        nums = [c.num for c in creneaux]
        for rid in res_ids:
            for jour in jours_utiles:
                for i, num in enumerate(nums):
                    if i == 0 or i == len(nums) - 1:
                        continue
                    cur = flags[(rid, jour, num)]
                    befores = [flags[(rid, jour, nums[j])] for j in range(0, i)]
                    afters = [flags[(rid, jour, nums[j])] for j in range(i + 1, len(nums))]
                    has_before = model.NewBoolVar(f"{tag}_hb_{rid}_{jour}_{num}")
                    has_after = model.NewBoolVar(f"{tag}_ha_{rid}_{jour}_{num}")
                    model.AddMaxEquality(has_before, befores)
                    model.AddMaxEquality(has_after, afters)
                    gap = model.NewBoolVar(f"{tag}_gap_{rid}_{jour}_{num}")
                    # gap <=> has_before ∧ has_after ∧ ¬cur
                    model.AddBoolAnd([has_before, has_after, cur.Not()]).OnlyEnforceIf(gap)
                    model.AddBoolOr([has_before.Not(), has_after.Not(), cur]).OnlyEnforceIf(gap.Not())
                    penalites.append(gap * poids)

    ajouter_penalites_trous(flags_grp, groupes_actifs, w["S2"], "S2")
    ajouter_penalites_trous(flags_ens, enseignants_actifs, w["S3"], "S3")

    # S4 : répartir les séances d'un module sur des jours différents
    if w["S4"] > 0:
        modules = sorted({s.module for s in probleme.seances})
        for mod in modules:
            sids = [s.id for s in probleme.seances if s.module == mod]
            if len(sids) < 2:
                continue
            for jour in jours_utiles:
                day_vars = []
                for key, var in x.items():
                    if key[0] in sids and key[1] == jour:
                        day_vars.append(var)
                if not day_vars:
                    continue
                # count = nombre de séances du module ce jour
                count = model.NewIntVar(0, len(sids), f"S4_count_{mod}_{jour}")
                model.Add(count == sum(day_vars))
                extra = model.NewIntVar(0, len(sids), f"S4_extra_{mod}_{jour}")
                # extra = max(0, count - 1)
                model.Add(extra >= count - 1)
                model.Add(extra >= 0)
                # extra <= count (implicite) ; forcer exactitude
                one = model.NewBoolVar(f"S4_ge1_{mod}_{jour}")
                model.Add(count >= 1).OnlyEnforceIf(one)
                model.Add(count == 0).OnlyEnforceIf(one.Not())
                model.Add(extra == count - 1).OnlyEnforceIf(one)
                model.Add(extra == 0).OnlyEnforceIf(one.Not())
                penalites.append(extra * w["S4"])

    # S5 : éviter dernier créneau et samedi
    if w["S5"] > 0:
        dernier_num = max(c.num for c in creneaux)
        for key, var in x.items():
            _sid, jour, _did, _salle, _ens = key
            debut = meta_placement[key]["debut"]
            if jour == "samedi" or debut.num == dernier_num:
                penalites.append(var * w["S5"])

    # S6 : écart capacité (pénalité si salle >> effectif)
    if w["S6"] > 0:
        for key, var in x.items():
            seance = seance_by_id[key[0]]
            salle_id = key[3]
            if salle_id is None or seance.effectif <= 0:
                continue
            salle = probleme.salle_by_id[salle_id]
            # écart « important » : capacité ≥ 2 × effectif
            if salle.capacite >= max(2 * seance.effectif, seance.effectif + 30):
                penalites.append(var * w["S6"])

    # S7 : cours le matin, TP l'après-midi
    if w["S7"] > 0:
        for key, var in x.items():
            seance = seance_by_id[key[0]]
            num = meta_placement[key]["debut"].num
            if seance.type in {"cours", "cm"} and num in APRES_MIDI:
                penalites.append(var * w["S7"])
            if seance.type == "tp" and num in MATIN:
                penalites.append(var * w["S7"])

    if penalites:
        model.Minimize(sum(penalites))

    # --- Résolution ---
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = float(probleme.timeout_s)
    solver.parameters.num_search_workers = 8

    status = solver.Solve(model)

    if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        placements: list[Placement] = []
        for key, var in x.items():
            if solver.Value(var) != 1:
                continue
            sid, jour, debut_id, salle_id, ens = key
            debut: Creneau = meta_placement[key]["debut"]
            occupied: list[Creneau] = meta_placement[key]["occupied"]
            placements.append(
                Placement(
                    seance_id=sid,
                    jour=jour,
                    creneau=debut_id,
                    creneau_num=debut.num,
                    salle=salle_id,
                    enseignant=ens,
                    heure_debut=occupied[0].heure_debut,
                    heure_fin=occupied[-1].heure_fin,
                )
            )
        placements.sort(key=lambda p: (p.jour, p.creneau_num, p.seance_id))
        statut = "optimal" if status == cp_model.OPTIMAL else "faisable"
        return {
            "statut": statut,
            "message": (
                "Solution optimale trouvée."
                if statut == "optimal"
                else "Solution faisable trouvée (timeout ou borne)."
            ),
            "seances": [
                {
                    "seance_id": p.seance_id,
                    "jour": p.jour,
                    "creneau": p.creneau,
                    "creneau_num": p.creneau_num,
                    "salle": p.salle,
                    "enseignant": p.enseignant,
                    "heure_debut": p.heure_debut,
                    "heure_fin": p.heure_fin,
                }
                for p in placements
            ],
            "contraintes_bloquees": [],
            "meta": {
                "nb_seances_entree": len(probleme.seances),
                "nb_seances_placees": len(placements),
                "objectif": solver.ObjectiveValue() if penalites else 0,
                "temps_s": round(solver.WallTime(), 3),
                "ortools": "ok",
            },
        }

    # Infaisable ou autre
    if status == cp_model.INFEASIBLE:
        causes = diagnostiquer_infaisabilite(probleme)
        return _impossible(probleme, causes)

    return {
        "statut": "impossible",
        "message": f"Solveur arrêté sans solution (statut={solver.StatusName(status)}).",
        "seances": [],
        "contraintes_bloquees": [solver.StatusName(status)],
        "meta": {
            "nb_seances_entree": len(probleme.seances),
            "nb_seances_placees": 0,
            "temps_s": round(solver.WallTime(), 3),
            "ortools": "ok",
        },
    }


def _est_indisponible_stricte(
    probleme: Probleme, enseignant: int, jour: str, occupied: list[Creneau]
) -> bool:
    for ind in probleme.indisponibilites:
        if not ind.stricte or ind.enseignant != enseignant or ind.jour != jour:
            continue
        cref = resoudre_creneau_ref(probleme, ind.creneau)
        if cref is None:
            continue
        if any(oc.id == cref.id or oc.num == cref.num for oc in occupied):
            return True
    return False


def _impossible(probleme: Probleme, causes: list[str]) -> dict[str, Any]:
    return {
        "statut": "impossible",
        "message": "Aucune solution ne respecte les contraintes dures D1–D11.",
        "seances": [],
        "contraintes_bloquees": causes,
        "meta": {
            "nb_seances_entree": len(probleme.seances),
            "nb_seances_placees": 0,
            "ortools": "ok",
        },
    }


def diagnostiquer_infaisabilite(probleme: Probleme) -> list[str]:
    """Heuristiques simples pour indiquer les causes probables."""
    causes: list[str] = []

    # Salles TP insuffisantes
    n_tp = sum(1 for s in probleme.seances if s.type == "tp" and not s.en_ligne)
    n_salles_tp = sum(1 for s in probleme.salles if s.type in TYPES_SALLE_TP)
    if n_tp > 0 and n_salles_tp == 0:
        causes.append("D6 : aucune salle de type TP/lab/computer disponible.")

    # Capacité
    for seance in probleme.seances:
        if seance.en_ligne:
            continue
        ok = [
            s
            for s in probleme.salles
            if salle_compatible(seance, s) and s.capacite >= seance.effectif
        ]
        if not ok:
            causes.append(
                f"D5/D6 : séance {seance.id} sans salle compatible "
                f"(type={seance.type}, effectif={seance.effectif})."
            )

    # Parallèle + même enseignant unique
    by_key: dict[str, list[Seance]] = defaultdict(list)
    for s in probleme.seances:
        if s.parallel_key:
            by_key[s.parallel_key].append(s)
    for key, group in by_key.items():
        if len(group) < 2:
            continue
        # Intersection des enseignants possibles
        common = set(group[0].enseignants_possibles)
        for s in group[1:]:
            common &= set(s.enseignants_possibles)
        # Si chaque séance n'a qu'un enseignant et c'est le même → D2 vs D11
        uniques = [s.enseignants_possibles for s in group]
        if all(len(u) == 1 for u in uniques) and len({u[0] for u in uniques}) == 1:
            causes.append(
                f"D2/D11 : les séances parallèles « {key} » partagent le même "
                f"enseignant unique ({uniques[0][0]}) — impossible en parallèle."
            )

    # Trop de séances pour la grille
    n_slots = len([j for j in probleme.jours if j not in probleme.jours_bloques]) * len(
        [c for c in probleme.creneaux]
    )
    # samedi restreint
    if "samedi" in probleme.jours and "samedi" not in probleme.jours_bloques:
        n_slots -= sum(1 for c in probleme.creneaux if not c.ouvert_samedi)

    if len(probleme.seances) > n_slots:
        causes.append(
            f"D1/D3 : {len(probleme.seances)} séances pour environ {n_slots} créneaux calendaires."
        )

    if not causes:
        causes.append(
            "Infaisable : conflit entre D1–D11 (enseignants, salles, groupes, "
            "max/jour, parallélisme ou indisponibilités)."
        )
    return causes


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


def main() -> int:
    if len(sys.argv) != 3:
        print("Usage: python solver/solver.py <input.json> <output.json>", file=sys.stderr)
        return 2

    input_path = Path(sys.argv[1])
    output_path = Path(sys.argv[2])

    try:
        from ortools.sat.python import cp_model  # noqa: F401
    except ImportError:
        print(
            "OR-Tools introuvable. Installez avec : "
            "python -m pip install -r requirements.txt "
            "(Python 64 bits obligatoire).",
            file=sys.stderr,
        )
        return 1

    if not input_path.exists():
        print(f"Fichier introuvable : {input_path}", file=sys.stderr)
        return 2

    try:
        data = json.loads(input_path.read_text(encoding="utf-8-sig"))
        probleme = charger_probleme(data)
        result = construire_et_resoudre(probleme)
    except ValueError as exc:
        result = {
            "statut": "impossible",
            "message": str(exc),
            "seances": [],
            "contraintes_bloquees": [str(exc)],
            "meta": {"ortools": "ok"},
        }
    except Exception as exc:  # noqa: BLE001 — surface claire pour Laravel
        print(f"Erreur solveur : {exc}", file=sys.stderr)
        result = {
            "statut": "impossible",
            "message": f"Erreur interne : {exc}",
            "seances": [],
            "contraintes_bloquees": [str(exc)],
            "meta": {"ortools": "ok"},
        }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Écrit {output_path} — statut={result.get('statut')}")
    return 0 if result.get("statut") in {"optimal", "faisable"} else 3


if __name__ == "__main__":
    raise SystemExit(main())
