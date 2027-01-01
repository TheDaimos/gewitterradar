"""Build the PDF fonts asset from Liberation 2.1.5 (SIL OFL 1.1).

Usage: python scripts/make-pdf-fonts.py <folder with Liberation*.ttf> <copyright file with the OFL text>
Needs fontTools. The subsets are renamed because "Liberation" is a Reserved Font Name.
"""
import io
import json
import re
import struct
import sys
import zlib
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

FACES = (("F1", "Sans-Regular", "GRPDFSans", 32), ("F2", "Sans-Bold", "GRPDFSans-Bold", 32),
         ("F3", "Serif-Regular", "GRPDFSerif", 34))
RANGES = ((0x20, 0x7E), (0xA0, 0x24F), (0x370, 0x3FF), (0x400, 0x45F), (0x1E00, 0x1EFF),
          (0x2010, 0x2027), (0x2030, 0x203A), (0x20AC, 0x20AC), (0x2116, 0x2122), (0x2190, 0x2193),
          (0x2212, 0x2212), (0x2260, 0x2265))
NOTICE = ("GR PDF Sans/Serif are subsets of Liberation 2.1.5. "
          "Digitized data copyright (c) 2010 Google Corporation. Copyright (c) 2012 Red Hat, Inc. "
          "Licensed under the SIL Open Font License, Version 1.1.\n\n")


def face(path, key, name):
    font = TTFont(path, recalcTimestamp=False)
    options = subset.Options(hinting=False, layout_features=[], name_IDs=[0, 13, 14],
                             drop_tables=["GSUB", "GPOS", "GDEF", "kern", "FFTM", "DSIG"])
    tool = subset.Subsetter(options)
    tool.populate(unicodes=[c for first, last in RANGES for c in range(first, last + 1)])
    tool.subset(font)
    for number, text in ((1, name), (4, name), (6, name)):
        font["name"].setName(text, number, 3, 1, 0x409)
    out = io.BytesIO()
    font.save(out)
    data = out.getvalue()
    unit = 1000 / font["head"].unitsPerEm
    order = font.getGlyphOrder()
    head, os2 = font["head"], font["OS/2"]
    meta = {"key": key, "name": name, "length1": len(data),
            "ascent": round(font["hhea"].ascent * unit), "descent": round(font["hhea"].descent * unit),
            "capHeight": round(getattr(os2, "sCapHeight", 700) * unit),
            "bbox": [round(v * unit) for v in (head.xMin, head.yMin, head.xMax, head.yMax)],
            "widths": [round(font["hmtx"][g][0] * unit) for g in order],
            "map": sorted([c, order.index(g)] for c, g in font.getBestCmap().items())}
    return meta, zlib.compress(data, 9)


def main(folder, licence):
    text = Path(licence).read_text(encoding="utf-8")
    text = text[text.index("SIL OPEN FONT LICENSE") if "SIL OPEN FONT LICENSE" in text else text.index("PREAMBLE"):]
    text = text[:re.search(r"OTHER\s+DEALINGS\s+IN\s+THE\s+FONT\s+SOFTWARE\.", text).end()]
    faces, blobs, offset = [], [], 0
    for key, source, name, flags in FACES:
        meta, blob = face(Path(folder) / f"Liberation{source}.ttf", key, name)
        meta.update(flags=flags, offset=offset, size=len(blob))
        offset += len(blob)
        faces.append(meta)
        blobs.append(blob)
    header = json.dumps({"licence": NOTICE + text, "faces": faces}, separators=(",", ":")).encode()
    target = Path(__file__).resolve().parents[1] / "frontend/assets/gewitterradar-pdf-fonts-v1.bin"
    target.write_bytes(b"GRF1" + struct.pack("<I", len(header)) + header + b"".join(blobs))
    print(target.name, target.stat().st_size, [len(b) for b in blobs], len(header))


if __name__ == "__main__":
    main(*sys.argv[1:3])
