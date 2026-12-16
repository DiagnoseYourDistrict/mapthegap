"""Write docs/FRAMEWORKS.md, the human-readable rulebook, from the rule files in src/frameworks/.

Usage: python pipeline/frameworks_doc.py
The JSON files are the single source of truth; this script only formats them for review.
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FW = ROOT / "src" / "frameworks"
LAB = {r["id"]: r["label"] for r in csv.DictReader(open(ROOT / "pipeline" / "indicators.csv", encoding="utf-8"))}
REFS = json.load(open(FW / "refs.json", encoding="utf-8"))
load = lambda n: json.load(open(FW / f"{n}.json", encoding="utf-8"))
lab = lambda i: LAB.get(i, i)


def refs(ids):
    out = []
    for r in ids:
        x = REFS[r]
        out.append(f"- {x['text']}" + (f" <{x['url']}>" if x["url"] else ""))
    return "\n".join(out)


def tree(n, depth=0):
    pad = "  " * depth
    line = f"{pad}- **{n['label']}**: {n['q']}"
    if n.get("inds"):
        line += " Indicators: " + "; ".join(lab(i) for i in n["inds"]) + "."
    if n.get("gap"):
        line += f" *Data gap: {n['gap']}*"
    return "\n".join([line] + [tree(c, depth + 1) for c in n.get("children", [])])


def main():
    md = ["# MapTheGap framework rulebook", "",
          "Generated from `src/frameworks/*.json` by `pipeline/frameworks_doc.py`. Each framework is a rule file: change the JSON to change the logic, then re-run this script.",
          "Every colour on the Frameworks page is computed in the browser from these rules and the published data; nothing is scored by hand.", ""]

    b = load("binding")
    md += ["## 1. Binding constraints (growth diagnostics)", "", b["idea"], "", "**Tests**", ""]
    md += [f"- **{t['name']}.** {t['rule']} ({t['after']})" for t in b["tests"]]
    md += ["", f"**Status rule.** {b['status_rule']}", "", f"**Label.** {b['label']}. {b['caveat']}", ""]
    for t in b["trees"]:
        md += [f"### {t['name']}", "", f"After {t['after']}. Outcome used for the co-movement test: {lab(t['outcome'])}. Outcome indicators shown: " + "; ".join(lab(i) for i in t["outcome_inds"]) + ".", "", tree(t["root"]), ""]
    md += ["**Sources**", "", refs(b["refs"]), ""]

    s = load("sdg")
    md += ["## 2. SDG targets and Aspirational Districts", "", f"**Distance to target.** {s['rule_targets']}", "", "| SDG | Indicator | Target | Basis |", "|---|---|---|---|"]
    for g in s["goals"]:
        for x in g["inds"]:
            md.append(f"| {g['goal']} {g['name']} | {lab(x['ind'])} | {x['target']} | {x['basis']} |")
    md += ["", f"**Aspirational Districts.** {s['rule_adp']}", "", "| Theme | Weight | Indicators | Note |", "|---|---|---|---|"]
    md += [f"| {t['name']} | {t['weight']} | {'; '.join(lab(i) for i in t['inds'])} | {t['note']} |" for t in s["adp_themes"]]
    md += ["", s["caveat"], "", "**Sources**", "", refs(s["refs"]), ""]

    m = load("mpi")
    md += ["## 3. Capability and multidimensional poverty (NITI Aayog MPI)", "", m["idea"], "", f"**Rule.** {m['rule']}", "", f"**Not the MPI headcount.** {m['not_mpi']}", "",
           "| Dimension | Indicator | NITI weight | NITI deprivation cut-off | District proxy | Fit |", "|---|---|---|---|---|---|"]
    for d in m["dimensions"]:
        for i in d["inds"]:
            md.append(f"| {d['name']} | {i['name']} | {i['weight']:.4f} | {i['official']} | {i['proxy_note']} | {i['fit']} |")
    md += ["", f"**{m['beyond']['title']}.** {m['beyond']['note']} " + "; ".join(lab(i) for i in m["beyond"]["inds"]) + ".", "", m["caveat"], "", "**Sources**", "", refs(m["refs"]), ""]

    p = load("pai")
    md += ["## 4. Panchayat Advancement Index", "", p["idea"], "", f"**Rule.** {p['rule']}", "", "Themes: " + "; ".join(t["name"] for t in p["themes"]) + ".", "", p["caveat"], "", "**Sources**", "", refs(p["refs"]), ""]

    t = load("toc")
    md += ["## 5. Theory of change", "", t["idea"], "", f"**Rule.** {t['rule']}", ""]
    for c in t["chains"]:
        md += [f"### {c['name']} ({c['schemes']})", ""] + [f"- **{s_['stage']}:** " + "; ".join(f"{i['label']} ({lab(i['ind'])})" for i in s_["items"]) for s_ in c["stages"]] + [""]
    md += [t["caveat"], "", "**Sources**", "", refs(t["refs"]), ""]

    l = load("lifecycle")
    md += ["## 6. Life-cycle view", "", l["idea"], "", f"**Rule.** {l['rule']}", ""] + [f"- **{s_['name']}:** " + ("; ".join(lab(i) for i in s_["inds"]) or "no indicator yet") for s_ in l["stages"]]
    md += ["", l["caveat"], "", "**Sources**", "", refs(l["refs"]), ""]

    st = load("structural")
    md += ["## 7. Structural change and complexity", "", st["idea"], "", f"**Rule.** {st['rule']}", ""] + [f"- **{x['label']}** ({lab(x['ind'])}): {x['why']}" for x in st["series"]]
    md += ["", "Specialisation: " + "; ".join(x["label"] for x in st["spec"]) + ".", "", f"*Data gap: {st['gap']}*", "", st["caveat"], "", "**Sources**", "", refs(st["refs"]), ""]

    md += ["## 8. Peer gaps and similar places", "",
           "Peer gaps rank a place against all districts in India (or all blocks in its state): worst fifth when at least 80% of peers do better; below most at 60%; best fifth at 20% or less.", "",
           "Similar places: the 10 nearest districts in India (or blocks in the same state) by standardised (z-score) Euclidean distance on log population (2011), urban share, SC share and ST share (2011), forest share of village land (2011) and log night-time light per km² (latest VIIRS). At least four features must be present.", ""]

    sol = load("solutions")
    md += ["## Solutions library", "", "Evidence ratings:", ""] + [f"- **{k}**: {v}" for k, v in sol["strength"].items()] + [""]
    for it in sol["items"]:
        md += [f"### {it['title']} ({it['sector']}; evidence: {it['strength']})", "", it["what"], "",
               "Schemes: " + "; ".join(f"{s_['name']} ({s_['ministry']})" for s_ in it["schemes"]) + ".", "",
               "Addresses: " + "; ".join(lab(i) for i in it["inds"]) + ". Branches: " + ", ".join(it["branches"]) + ". CSR Schedule VII: " + ", ".join(it["csr"]) + ".", ""]
        md += [f"- {e['finding']} *{e['where']}; {e['design']}.* {e['cite']}" + (f" <{e['url']}>" if e["url"] else "") for e in it["evidence"]] or ["- No rigorous impact evaluation found."]
        if it.get("caution"):
            md += ["", f"Read with care: {it['caution']}"]
        md.append("")
    (ROOT / "docs" / "FRAMEWORKS.md").write_text("\n".join(md), encoding="utf-8")
    print("Wrote docs/FRAMEWORKS.md")


if __name__ == "__main__":
    main()
