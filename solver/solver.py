#!/usr/bin/env python3
"""
Solveur CP-SAT (OR-Tools) pour la génération d'emplois du temps.

Usage :
    python solver/solver.py input.json output.json

Phase 0 : stub qui vérifie OR-Tools et renvoie un résultat vide « faisable ».
Les contraintes D1–D14 seront implémentées en phase 4.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path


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

    data = (
        json.loads(input_path.read_text(encoding="utf-8-sig"))
        if input_path.exists()
        else {}
    )

    result = {
        "statut": "faisable",
        "message": "Stub phase 0 — le modèle CP-SAT sera branché en phase 4.",
        "seances": [],
        "contraintes_bloquees": [],
        "meta": {
            "nb_seances_entree": len(data.get("seances", [])),
            "ortools": "ok",
        },
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Écrit {output_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
