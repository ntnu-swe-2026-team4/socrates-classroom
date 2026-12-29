import re
import sys
from multiprocessing import Pool
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

WEIGHTS = {"R": 400, "B": 700}
REST_SIZE = 300


def parse_range(text):
    points = set()
    for part in text.replace("U+", "").split(","):
        first, _, last = part.strip().partition("-")
        points |= set(range(int(first, 16), int(last or first, 16) + 1))
    return points


def format_range(points):
    runs = []
    for point in sorted(points):
        if runs and runs[-1][1] == point - 1:
            runs[-1][1] = point
        else:
            runs.append([point, point])
    return ",".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in runs)


def split(cmap, slices_css):
    left, groups = set(cmap), []
    for text in re.findall(r"unicode-range:\s*([^;]+);", slices_css):
        group = parse_range(text) & left
        if group:
            groups.append(group)
            left -= group
    rest = sorted(left)
    return groups + [set(rest[i : i + REST_SIZE]) for i in range(0, len(rest), REST_SIZE)]


def build(job):
    source, target, points = job
    font = TTFont(source, lazy=True)
    options = subset.Options()
    options.hinting = False
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=points)
    subsetter.subset(font)
    font.flavor = "woff2"
    font.save(target)


def build_pdf(job):
    source, target = job
    font = TTFont(source)
    font.flavor = "woff"
    font.save(target)


def main(source_dir, slices_css, assets_dir):
    sources = {w: Path(source_dir) / f"GenSenRounded2TW-{w}.otf" for w in WEIGHTS}
    out = Path(assets_dir) / "gensen"
    out.mkdir(parents=True, exist_ok=True)
    for stale in out.glob("*.woff2"):
        stale.unlink()
    cmaps = [set(TTFont(source, lazy=True).getBestCmap()) for source in sources.values()]
    if any(cmap != cmaps[0] for cmap in cmaps):
        raise SystemExit("weights cover different characters")
    css, jobs = [], []
    for index, points in enumerate(split(cmaps[0], Path(slices_css).read_text())):
        for weight, value in WEIGHTS.items():
            name = f"{value}-{index:03}.woff2"
            jobs.append((sources[weight], out / name, points))
            css.append(
                f'@font-face {{\n  font-family: "GenSenRounded2 TW";\n  font-style: normal;\n  font-display: swap;\n'
                f'  font-weight: {value};\n  src: url("./{name}") format("woff2");\n  unicode-range: {format_range(points)};\n}}\n'
            )
    with Pool(6) as pool:
        pdf = pool.apply_async(build_pdf, ((sources["B"], Path(assets_dir) / "GenSenRounded2TW-Bold.woff"),))
        pool.map(build, jobs, chunksize=1)
        pdf.get()
    (out / "index.css").write_text("\n".join(css))


if __name__ == "__main__":
    main(*sys.argv[1:])
