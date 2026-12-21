"""Create a clean source-only staging tree or judge submission ZIP."""
import argparse
from collections.abc import Iterator
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
BLOCKED_PARTS = {".git", ".venv", "node_modules", ".next", ".local-python", ".aws",
                 ".codex", ".agents", "__pycache__", ".pytest_cache", ".mypy_cache",
                 ".ruff_cache", "test-results", "playwright-report", "submission"}
BLOCKED_SUFFIXES = {".db", ".sqlite", ".sqlite3", ".log", ".zip", ".key", ".pem",
                    ".joblib", ".pkl", ".pickle", ".pyc", ".tsbuildinfo"}
SOURCE_ROOTS = {"apps", "docs", "eval", "scripts", ".github"}


def source_files() -> Iterator[tuple[Path, Path]]:
    result = subprocess.run(["git", "-c", f"safe.directory={ROOT.as_posix()}", "ls-files", "-z", "--cached", "--others",
                             "--exclude-standard"], cwd=ROOT, check=True, capture_output=True)
    for name in sorted(set(result.stdout.decode("utf-8").split("\0"))):
        if not name:
            continue
        rel = Path(name)
        if len(rel.parts) > 1 and rel.parts[0] not in SOURCE_ROOTS:
            continue
        if any(part in BLOCKED_PARTS for part in rel.parts):
            continue
        if rel.parts[:3] == ("apps", "api", "data"):
            continue
        if rel.suffix.lower() in BLOCKED_SUFFIXES or any(
            part.startswith(".env") and part != ".env.example" for part in rel.parts
        ):
            continue
        path = ROOT / rel
        if not path.is_file() or not path.resolve().is_relative_to(ROOT):
            raise ValueError(f"Unexpected source path: {rel}")
        yield rel, path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--stage", type=Path, help="Create a brand-new clean source directory")
    group.add_argument("--archive", type=Path, help="Create a new source ZIP with SHA-256 manifest")
    args = parser.parse_args()
    files = list(source_files())
    entries = [{"path": rel.as_posix(), "bytes": path.stat().st_size,
                "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
               for rel, path in files]
    manifest = json.dumps({"files": entries}, indent=2) + "\n"
    if args.stage:
        target = args.stage.resolve()
        target.mkdir(parents=True, exist_ok=False)
        for rel, path in files:
            output = target / rel
            output.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(path, output)
        (target / "SOURCE_MANIFEST.json").write_text(manifest, encoding="utf-8")
    else:
        target = args.archive.resolve()
        target.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(target, "x", compression=zipfile.ZIP_DEFLATED) as package:
            for rel, path in files:
                package.write(path, "NABZ/" + rel.as_posix())
            package.writestr("NABZ/SOURCE_MANIFEST.json", manifest)
        with zipfile.ZipFile(target) as package:
            assert package.testzip() is None
            for entry in entries:
                actual = hashlib.sha256(package.read("NABZ/" + entry["path"])).hexdigest()
                assert actual == entry["sha256"]
    print(f"Exported {len(files)} source files to {target}")


if __name__ == "__main__":
    main()
