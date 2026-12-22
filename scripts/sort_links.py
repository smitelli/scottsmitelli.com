#!/usr/bin/env -S uv run --script
# /// script
# dependencies = ["tomlkit"]
# ///

from pathlib import Path
import tomlkit


def sort_toml(filename):
    file_p = Path(filename)

    doc = tomlkit.parse(file_p.read_text(encoding="utf-8"))

    new_doc = tomlkit.document()
    for key in sorted(doc.keys()):
        new_doc[key] = doc.item(key)

    file_p.write_text(tomlkit.dumps(new_doc), encoding="utf-8")


if __name__ == "__main__":
    links_file = Path(__file__).resolve().parents[1] / "src" / "data" / "links.toml"

    sort_toml(links_file)
