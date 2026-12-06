#!/usr/bin/env python3
"""Safely restore project files to a snapshot manifest without deleting user data or unrelated assets."""
import argparse
import hashlib
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    parser = argparse.ArgumentParser(description="Restore files from snapshot manifest.")
    parser.add_argument("--manifest", required=True, help="Path to snapshot manifest.json")
    parser.add_argument("--target", default=str(ROOT), help="Target project root")
    parser.add_argument("--remove-added", default="", help="Optional changed-files.json to remove files added in a rolled-back stage")
    parser.add_argument("--dry-run", action="store_true", help="Preview restore actions without writing")
    args = parser.parse_args()

    manifest_path = Path(args.manifest).resolve()
    snap_dir = manifest_path.parent
    zip_path = snap_dir / "project.zip"
    target = Path(args.target).resolve()

    if not manifest_path.exists():
        raise SystemExit(f"Manifest not found: {manifest_path}")
    if not zip_path.exists():
        raise SystemExit(f"Snapshot zip not found: {zip_path}")

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    restored = 0
    unchanged = 0
    skipped_not_in_zip = 0

    with zipfile.ZipFile(zip_path, "r") as zf:
        for entry in manifest["files"]:
            rel = entry["path"]
            dest = (target / rel).resolve()
            if target not in dest.parents and dest != target:
                raise RuntimeError(f"Blocked path traversal in manifest: {rel}")

            if dest.exists() and sha256_file(dest) == entry["sha256"]:
                unchanged += 1
                continue

            if not entry.get("inZip", True):
                skipped_not_in_zip += 1
                print(f"[SKIP-NOT-IN-ZIP] {rel}")
                continue

            raw = zf.read(rel)
            if sha256_bytes(raw) != entry["sha256"]:
                raise RuntimeError(f"SHA-256 mismatch inside zip for {rel}")

            if args.dry_run:
                print(f"[DRY-RUN RESTORE] {rel}")
            else:
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(raw)
                print(f"[RESTORED] {rel}")
            restored += 1

    removed = 0
    if args.remove_added:
        cf = json.loads(Path(args.remove_added).read_text(encoding="utf-8"))
        for item in cf.get("files", []):
            if item.get("action") != "add":
                continue
            rel = item["path"]
            dest = (target / rel).resolve()
            if target not in dest.parents:
                raise RuntimeError(f"Blocked path traversal in changed-files: {rel}")
            if dest.exists():
                if args.dry_run:
                    print(f"[DRY-RUN REMOVE ADDED] {rel}")
                else:
                    dest.unlink()
                    print(f"[REMOVED ADDED] {rel}")
                removed += 1

    print(f"Summary: restored={restored}, unchanged={unchanged}, removed_added={removed}, skipped_not_in_zip={skipped_not_in_zip}")


if __name__ == "__main__":
    main()
