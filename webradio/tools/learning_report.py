"""Rapport en lecture seule : votes des Tests et morceaux rejetés -> réglages proposés.

Usage : python tools/learning_report.py [--min-votes N] [--sortie FICHIER.md]
Rien n'est appliqué : les propositions sont à valider à l'écoute.
"""
import argparse
import collections
import json
import re
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
SHARE = 0.75


def load_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}


def load_rejected(path):
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def terms(prompt):
    found = (t.strip(" .").lower() for t in str(prompt).split(","))
    return {t for t in found if t and not re.fullmatch(r"\d+ ?bpm", t)}


def rated_tests(root, state):
    """Versions de la section Tests qui ont un vote ou un commentaire."""
    votes, comments = state.get("votes", {}), state.get("comments", {})
    found = []
    for results in sorted(root.glob("playlists/tests-*/outputs/playlist_results.json")):
        for g in load_json(results).get("generations", []):
            mp3 = re.sub(r"\.wav$", ".mp3", str(g.get("output_file", "")))
            if mp3 in votes or mp3 in comments:
                found.append(dict(g, vote=votes.get(mp3, ""), comment=comments.get(mp3, "")))
    return found


def term_votes(tests):
    counts = collections.defaultdict(lambda: [0, 0])
    for t in tests:
        if t["vote"] in ("up", "down"):
            for term in terms(t.get("prompt", "")):
                counts[term][t["vote"] == "down"] += 1
    return counts


def proposals(counts, min_votes):
    keep, avoid = [], []
    for term, (up, down) in sorted(counts.items()):
        total = up + down
        if total >= min_votes:
            if up / total >= SHARE:
                keep.append((term, up, down))
            elif down / total >= SHARE:
                avoid.append((term, up, down))
    return sorted(keep, key=lambda x: -x[1]), sorted(avoid, key=lambda x: -x[2])


def cell(value):
    return str(value or "").replace("|", "/").replace("\n", " ")


def report(root, min_votes=3):
    tests = rated_tests(root, load_json(root / "tests_state.json"))
    rejected = load_rejected(root / "learning" / "morceaux_rejetes.jsonl")
    keep, avoid = proposals(term_votes(tests), min_votes)
    out = ["# Apprentissage : votes des Tests et rejets", "",
           f"{len(tests)} versions de Tests notées ou commentées, {len(rejected)} morceaux rejetés.", "",
           f"## Réglages proposés (au moins {min_votes} votes, {SHARE:.0%} dans le même sens)", ""]
    for title, rows in (("À privilégier", keep), ("À éviter", avoid)):
        out.append(f"### {title}")
        out += [f"- {term} ({up} pour, {down} contre)" for term, up, down in rows] or ["- (aucun)"]
        out.append("")
    out += ["Ces termes apparaissent ensemble dans les captions : un terme seul n'est pas une cause prouvée.", "",
            "## Par texte source", "", "| Texte | Pour | Contre |", "|---|---|---|"]
    texts = collections.defaultdict(collections.Counter)
    for t in tests:
        if t.get("reference"):
            texts[t["reference"]][t["vote"]] += 1
    out += [f"| {Path(ref).stem} | {c['up']} | {c['down']} |" for ref, c in sorted(texts.items())]
    out += ["", "## Versions", "", "| Vote | Version | Durée | Graine | Caption | Commentaire |", "|---|---|---|---|---|---|"]
    signs = {"up": "pour", "down": "contre"}
    out += [f"| {signs.get(t['vote'], '')} | {cell(t.get('name'))} | {cell(t.get('duration'))} | {cell(t.get('seed'))} "
            f"| {cell(t.get('prompt'))} | {cell(t['comment'])} |" for t in sorted(tests, key=lambda t: t["vote"] != "up")]
    out += ["", "## Rejets (morceaux supprimés)", "", "Nombre de rejets par terme, sans comparaison avec les morceaux gardés.", ""]
    for label, counter in (("Langues", collections.Counter(r.get("language") or "(sans)" for r in rejected)),
                           ("Termes de caption les plus fréquents",
                            collections.Counter(x for r in rejected for x in terms(r.get("prompt", ""))))):
        out.append(f"- {label} : " + ", ".join(f"{k} ({n})" for k, n in counter.most_common(10)))
    return "\n".join(out) + "\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--min-votes", type=int, default=3)
    ap.add_argument("--sortie", type=Path)
    args = ap.parse_args()
    text = report(WEB, args.min_votes)
    if args.sortie:
        args.sortie.write_text(text, encoding="utf-8")
    else:
        sys.stdout.reconfigure(encoding="utf-8")
        print(text)


if __name__ == "__main__":
    main()
