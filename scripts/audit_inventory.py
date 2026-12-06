#!/usr/bin/env python3
"""Read-only resource, catalog, and PWA SHELL inventory audit for kaoyan28_v2 (Stage 0)."""
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load_js_json_var(path: Path, var_pattern: str):
    text = path.read_text(encoding="utf-8")
    m = re.search(var_pattern, text)
    if not m:
        raise RuntimeError(f"Pattern not found in {path}: {var_pattern}")
    start = m.end() - 1
    decoder = json.JSONDecoder()
    obj, _ = decoder.raw_decode(text, start)
    return obj


def main():
    meta_path = ROOT / "assets/data/exam-vault-meta.js"
    sealed_path = ROOT / "assets/data/exam-vault-sealed.js"
    sched_path = ROOT / "assets/data/schedule-data.js"
    prac_path = ROOT / "assets/study/practice-index.json"
    cet_path = ROOT / "assets/study/english/cet/catalog.json"
    sw_path = ROOT / "sw.js"

    meta = load_js_json_var(meta_path, r"__EXAM_VAULT_META__\s*=\s*\{")
    ext_exams = load_js_json_var(meta_path, r"__EXT_EXAMS__\s*=\s*\[")
    schedule = load_js_json_var(sched_path, r"SCHEDULE_DATA\s*=\s*\[")
    practice = json.loads(prac_path.read_text(encoding="utf-8"))
    cet_catalog = json.loads(cet_path.read_text(encoding="utf-8")) if cet_path.exists() else []

    # Count sealed keys without decoding large payload unnecessarily
    sealed_text = sealed_path.read_text(encoding="utf-8")
    sealed_keys = set(re.findall(r'"((?:ext-|\d{4}-\d{2}-\d{2})__[^"]+)":\s*"', sealed_text))

    # Cross-tabulate vault meta
    by_scope_type = defaultdict(Counter)
    by_sub_type = defaultdict(Counter)
    std_by_sub_type = defaultdict(Counter)
    ext_by_sub_type = defaultdict(Counter)
    for k, v in meta.items():
        scope = "ext" if str(k).startswith("ext-") else "standard"
        pt = v.get("paperType", "unknown")
        sub = v.get("sub", "unknown")
        by_scope_type[scope][pt] += 1
        by_sub_type[sub][pt] += 1
        if scope == "ext":
            ext_by_sub_type[sub][pt] += 1
        else:
            std_by_sub_type[sub][pt] += 1

    # Schedule is_exam tasks
    sched_exams = []
    for day in schedule:
        for t in day.get("tasks", []):
            if t.get("is_exam"):
                orig_key = t.get("vault_orig_key") or f"{day['date']}__{t.get('id')}"
                sched_exams.append((day["date"], t.get("id"), orig_key, orig_key in meta))

    # Math real-exams files
    real_dir = ROOT / "assets/study/real-exams"
    sol_pdfs = sorted(p.name for p in real_dir.glob("sol-*.pdf")) if real_dir.exists() else []
    math_jpgs = sorted(p.name for p in real_dir.glob("math_*_p*.jpg")) if real_dir.exists() else []
    math_jpg_years = sorted({re.match(r"math_(\d{4})_", n).group(1) for n in math_jpgs if re.match(r"math_(\d{4})_", n)})

    # SWU844 practice files
    swu_sets = []
    for it in practice:
        u = (ROOT / it["url"].lstrip("./")).exists() if it.get("url") else False
        a = (ROOT / it["answerUrl"].lstrip("./")).exists() if it.get("answerUrl") else False
        swu_sets.append({"id": it["id"], "paperExists": u, "solutionExists": a, "totalScore": it.get("totalScore")})

    # Check undefined/ references
    undef_dir = ROOT / "undefined"
    undef_files = sorted(p.name for p in undef_dir.rglob("*") if p.is_file()) if undef_dir.exists() else []
    undef_refs = []
    if undef_files:
        for p in list((ROOT / "app").rglob("*.js")) + list((ROOT / "assets").rglob("*.json")) + [ROOT / "index.html", sw_path]:
            if p.is_file():
                txt = p.read_text(encoding="utf-8", errors="ignore")
                for uf in undef_files:
                    if uf in txt:
                        undef_refs.append((p.relative_to(ROOT).as_posix(), uf))

    # Check SW SHELL coverage against app/**/*.js & app/styles/*.css
    sw_text = sw_path.read_text(encoding="utf-8")
    shell_m = re.search(r"const\s+SHELL\s*=\s*\[(.*?)\];", sw_text, re.S)
    shell_paths = set(re.findall(r'"(\./[^"]+)"', shell_m.group(1))) if shell_m else set()
    app_files = {
        "./" + p.relative_to(ROOT).as_posix()
        for p in (ROOT / "app").rglob("*")
        if p.is_file() and p.suffix in {".js", ".css"}
    }
    missing_from_shell = sorted(app_files - shell_paths)

    report = {
        "vaultMetaTotal": len(meta),
        "sealedKeysTotal": len(sealed_keys),
        "extExamsArrayTotal": len(ext_exams),
        "practiceIndexTotal": len(practice),
        "allSubjectsTotal": len(meta) + len(practice),
        "byScopeType": {k: dict(v) for k, v in by_scope_type.items()},
        "bySubType": {k: dict(v) for k, v in by_sub_type.items()},
        "stdBySubType": {k: dict(v) for k, v in std_by_sub_type.items()},
        "extBySubType": {k: dict(v) for k, v in ext_by_sub_type.items()},
        "allSubjectsSummary": {
            "sealedTotal": len(meta),
            "practiceSwu844Total": len(practice),
            "combinedTotal": len(meta) + len(practice),
            "withPaperFace": sum(1 for v in meta.values() if v.get("paperType") != "real_shell") + len(practice),
            "shellOnly": sum(1 for v in meta.values() if v.get("paperType") == "real_shell"),
            "realExams": sum(1 for v in meta.values() if v.get("paperType") in ("real_pdf", "real_full")),
            "mocks": sum(1 for v in meta.values() if v.get("paperType") == "mock") + len(practice),
            "chapters": sum(1 for v in meta.values() if v.get("paperType") == "chapter"),
        },
        "signal844Summary": {
            "sealedMocks": by_sub_type["signal"].get("mock", 0),
            "practicePdfMocks": sum(1 for it in practice if it.get("subject") == "signal"),
            "totalMocks": by_sub_type["signal"].get("mock", 0) + sum(1 for it in practice if it.get("subject") == "signal"),
            "chapters": by_sub_type["signal"].get("chapter", 0),
            "actualPaperResources": by_sub_type["signal"].get("mock", 0) + by_sub_type["signal"].get("chapter", 0) + sum(1 for it in practice if it.get("subject") == "signal"),
            "trainingPlanShells": by_sub_type["signal"].get("real_shell", 0),
            "totalRegistered": sum(by_sub_type["signal"].values()) + sum(1 for it in practice if it.get("subject") == "signal"),
            "actualRealExams": by_sub_type["signal"].get("real_pdf", 0) + by_sub_type["signal"].get("real_full", 0),
        },
        "scheduleExams": {
            "total": len(sched_exams),
            "inVaultMeta": sum(1 for x in sched_exams if x[3]),
            "withoutVaultMeta": [x[2] for x in sched_exams if not x[3]],
        },
        "mathAnnualAssets": {
            "solutionPdfs": len(sol_pdfs),
            "questionJpgs": len(math_jpgs),
            "questionJpgYears": len(math_jpg_years),
        },
        "cetCatalogCount": len(cet_catalog),
        "swu844PracticeChecks": swu_sets,
        "undefinedDir": {"files": undef_files, "references": undef_refs},
        "swShell": {"declaredCount": len(shell_paths), "missingAppFiles": missing_from_shell},
    }

    if "--json" in sys.argv:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print("=== KAOYAN28 RESOURCE & SHELL AUDIT (READ-ONLY) ===")
        print(f"All-Subjects Total : {report['allSubjectsSummary']}")
        print(f"844 Single-Subject : {report['signal844Summary']}")
        print(f"Schedule is_exam   : {report['scheduleExams']}")
        print(f"Math Annual Assets : {report['mathAnnualAssets']}")
        print(f"CET Catalog Items  : {report['cetCatalogCount']}")
        print(f"SWU844 All Exist   : {all(x['paperExists'] and x['solutionExists'] for x in swu_sets)} ({len(swu_sets)} sets)")
        print(f"undefined/ dir     : {report['undefinedDir']}")
        print(f"SW SHELL missing   : {report['swShell']['missingAppFiles']}")


if __name__ == "__main__":
    main()
