"""Build the extension ZIP from version-controlled source files that is ready for upload to the Chrome Web Store (manifest.json is at the root of the archive).
"""

import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def source_files(root):
    extension = root / "extension"
    untracked = subprocess.check_output(
        ["git", "ls-files", "--others", "--exclude-standard", "--", "extension"], cwd=root
    ).decode().splitlines()
    if untracked:
        raise ValueError("Untracked extension files would be missing from the ZIP: " + ", ".join(untracked))
    tracked = subprocess.check_output(
        ["git", "ls-files", "-z", "--", "LICENSE", "extension"], cwd=root
    ).decode().split("\0")
    sources = {}
    for name in filter(None, tracked):
        path = root / name
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"Expected a regular file at {name}")
        member = "LICENSE" if name == "LICENSE" else path.relative_to(extension).as_posix()
        if member in sources:
            raise ValueError(f"Duplicate package member {member}")
        sources[member] = path
    if "manifest.json" not in sources:
        raise ValueError("manifest.json is missing from the package")
    return sources


def write_zip(target, entries):
    target.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=target.parent) as temp:
        output = Path(temp) / target.name
        with ZipFile(output, "w") as archive:
            for name, path in sorted(entries):
                entry = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED)
        output.replace(target)


def build_release():
    root = Path(__file__).resolve().parents[1]
    version = json.loads((root / "extension" / "manifest.json").read_text())["version"]
    sources = source_files(root)
    target = root / "releases" / f"LiBroadcastEditorV{version}.zip"
    write_zip(target, sources.items())
    print(target.name)


if __name__ == "__main__":
    build_release()
