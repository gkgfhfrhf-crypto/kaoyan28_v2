#!/usr/bin/env python3
"""Create an outside-repo project snapshot with manifest.json, sha256.txt, and rollback guide."""
import argparse
import hashlib
import json
import zipfile
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT_BASE = Path(r"D:\28考研\_工程快照")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def collect_files(root: Path, include_assets: bool = True):
    files = []
    for p in sorted(root.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(root).as_posix()
        if rel.startswith(".agents/"):
            continue
        if not include_assets and rel.startswith("assets/study/"):
            continue
        files.append((rel, p))
    return files


def main():
    parser = argparse.ArgumentParser(description="Create project snapshot outside repository.")
    parser.add_argument("--stage", default="stage-0", help="Stage label (e.g. stage-0)")
    parser.add_argument("--out-base", default=str(DEFAULT_OUT_BASE), help="Base directory for snapshots")
    parser.add_argument("--code-only", action="store_true", help="Exclude large assets/study/** from project.zip (still hashed in manifest)")
    parser.add_argument("--remote-head", default="unknown", help="Verified remote main commit SHA")
    args = parser.parse_args()

    ts = datetime.now().strftime("%Y%m%d-%H%M%S")
    snap_dir = Path(args.out_base) / f"{ts}_{args.stage}"
    snap_dir.mkdir(parents=True, exist_ok=True)
    (snap_dir / "data-backup").mkdir(exist_ok=True)
    (snap_dir / "screenshots").mkdir(exist_ok=True)

    all_files = collect_files(ROOT, include_assets=True)
    zip_path = snap_dir / "project.zip"
    manifest_entries = []
    sha_lines = []

    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for rel, fp in all_files:
            digest = sha256_file(fp)
            size = fp.stat().st_size
            in_zip = not (args.code_only and rel.startswith("assets/study/"))
            if in_zip:
                zf.write(fp, arcname=rel)
            manifest_entries.append({
                "path": rel,
                "size": size,
                "sha256": digest,
                "inZip": in_zip,
            })
            sha_lines.append(f"{digest}  {rel}")

    manifest = {
        "stage": args.stage,
        "createdAt": datetime.now().astimezone().isoformat(),
        "projectRoot": str(ROOT),
        "remoteHead": args.remote_head,
        "codeOnlyZip": args.code_only,
        "fileCount": len(manifest_entries),
        "files": manifest_entries,
    }
    (snap_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    (snap_dir / "sha256.txt").write_text("\n".join(sha_lines) + "\n", encoding="utf-8")
    (snap_dir / "changed-files.json").write_text(json.dumps({
        "stage": args.stage,
        "baseline": manifest["createdAt"],
        "remoteHead": args.remote_head,
        "files": [],
        "forbiddenTouched": [],
    }, ensure_ascii=False, indent=2), encoding="utf-8")

    (snap_dir / "data-backup" / "README.md").write_text(
        "# 用户数据备份说明\n\n"
        "请通过应用右上角「数据与设置 → 导出本地完整备份 (.json)」导出本机 localStorage + IndexedDB 完整备份，\n"
        "将导出的 `28考研打卡备份_YYYY-MM-DD.json` 放入本目录（位于项目目录之外，绝不进入仓库或上传 GitHub）。\n"
        "如已开启云同步，也可同时保留当前 Gist `kaoyan28_sync.json` 只读副本于本目录。\n",
        encoding="utf-8",
    )

    (snap_dir / "rollback.md").write_text(
        f"# {args.stage} Rollback Guide\n\n"
        f"- Snapshot Dir: `{snap_dir}`\n"
        f"- Remote Baseline: `{args.remote_head}`\n\n"
        "## Recovery Steps\n"
        "1. 停止本地静态服务器。\n"
        f"2. 先预演恢复：`python scripts/restore.py --manifest \"{snap_dir / 'manifest.json'}\" --dry-run`\n"
        f"3. 执行恢复：`python scripts/restore.py --manifest \"{snap_dir / 'manifest.json'}\"`\n"
        "   - 默认仅恢复 manifest 内记录的文件，**不会**删除用户新增数据或未在当前阶段触碰的资产。\n"
        "   - 如需一并清理某阶段新增文件，请传入 `--remove-added <changed-files.json>`。\n"
        "4. 如需恢复用户数据，在应用内通过「数据与设置 → 导入备份文件 (.json)」导入 `data-backup/` 中的备份，禁止清空整个站点数据。\n"
        "5. 若浏览器缓存了旧静态模块，通过更新 `sw.js` 缓存版本号刷新，不降级 IndexedDB 版本。\n",
        encoding="utf-8",
    )

    print(f"Snapshot created: {snap_dir}")
    print(f"Files hashed    : {len(manifest_entries)}")
    print(f"Zip size (MB)   : {zip_path.stat().st_size / (1024 * 1024):.2f}")


if __name__ == "__main__":
    main()
