import argparse
import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx
from pydantic import Field

from nabz.config import API_ROOT, REPO_ROOT
from nabz.triage.ontology import StrictModel

DATA_ROOT = API_ROOT / "data" / "ddxplus-v2"
MANIFEST_PATH = REPO_ROOT / "eval" / "dataset_manifest.json"


class ReleaseFile(StrictModel):
    name: str = Field(pattern=r"^release_[a-z_]+\.(?:json|zip)$")
    url: str = Field(pattern=r"^https://ndownloader\.figshare\.com/files/[0-9]+$")
    bytes: int = Field(gt=0)
    md5: str = Field(pattern=r"^[0-9a-f]{32}$")


def release_files() -> list[ReleaseFile]:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    return [ReleaseFile.model_validate(item) for item in manifest["files"]]


def checked_file(path: Path, entry: ReleaseFile) -> bool:
    if not path.is_file() or path.stat().st_size != entry.bytes:
        return False
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "md5").hexdigest() == entry.md5


def download_file(entry: ReleaseFile, directory: Path) -> None:
    destination = directory / entry.name
    if checked_file(destination, entry):
        print(f"Verified existing {entry.name}", flush=True)
        return
    pending = destination.with_suffix(destination.suffix + ".part")
    with (
        httpx.stream("GET", entry.url, follow_redirects=True, timeout=90.0) as response,
        pending.open("wb") as output,
    ):
        response.raise_for_status()
        count = 0
        for chunk in response.iter_bytes(chunk_size=1024 * 1024):
            count += len(chunk)
            if count > entry.bytes:
                raise ValueError(f"Unexpected file length for {entry.name}")
            output.write(chunk)
    if not checked_file(pending, entry):
        raise ValueError(f"Publisher checksum mismatch for {entry.name}")
    pending.replace(destination)
    print(f"Downloaded and verified {entry.name} ({entry.bytes} bytes)", flush=True)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Fetch the pinned official synthetic DDXPlus release"
    )
    parser.add_argument("--directory", type=Path, default=DATA_ROOT)
    args = parser.parse_args()
    args.directory.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(lambda entry: download_file(entry, args.directory), release_files()))


if __name__ == "__main__":
    main()
