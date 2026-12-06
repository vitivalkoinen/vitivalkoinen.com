"""Production favicon generator for vitivalkoinen.com — design J3.

Motif: a hexagram lattice of 12 unit equilateral triangles, drawn as
constant-section beams with mitered tips, end caps at the notches, and a
cyclic (impossible-figure) over/under layering. Monochrome shading only.

Emits into OUTDIR: favicon.svg, favicon.ico (16/24/32/48/64),
apple-touch-icon.png (180x180), master-1024.png (source raster).
Run: uv run --with pillow python make_favicon.py OUTDIR
"""
import math, os, sys
from PIL import Image, ImageDraw, ImageFilter

SQ3 = math.sqrt(3)
TILE = (34, 35, 40)
DIRS = [(1, 0), (0, 1), (1, -1)]
TIPS = {(1, -2), (-1, 2), (1, 1), (2, -1), (-2, 1), (-1, -1)}
NOTCHES = {(1, 0), (-1, 0), (0, 1), (-1, 1), (1, -1), (0, -1)}

def lattice_point(i, j, u):
    return (u * (i + j / 2), u * (SQ3 / 2) * j)

def star_polygon(u):
    return [
        (0, -SQ3 * u), (0.5 * u, -SQ3 * u / 2), (1.5 * u, -SQ3 * u / 2),
        (u, 0), (1.5 * u, SQ3 * u / 2), (0.5 * u, SQ3 * u / 2),
        (0, SQ3 * u), (-0.5 * u, SQ3 * u / 2), (-1.5 * u, SQ3 * u / 2),
        (-u, 0), (-1.5 * u, -SQ3 * u / 2), (-0.5 * u, -SQ3 * u / 2),
    ]

def point_in_poly(x, y, poly):
    inside = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y):
            xin = x1 + (y - y1) * (x2 - x1) / (y2 - y1)
            if x < xin:
                inside = not inside
    return inside

def dist_to_poly(x, y, poly):
    best = 1e18
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % n]
        dx, dy = x2 - x1, y2 - y1
        L2 = dx * dx + dy * dy
        t = 0 if L2 == 0 else max(0, min(1, ((x - x1) * dx + (y - y1) * dy) / L2))
        best = min(best, math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)))
    return best

def collect_segments(u):
    poly = star_polygon(u)
    pts = {}
    for i in range(-4, 5):
        for j in range(-4, 5):
            pts[(i, j)] = (lattice_point(i, j, u), (i, j))
    segs = []
    for (i, j), (p, ij) in pts.items():
        for di, dj in DIRS:
            qe = pts.get((i + di, j + dj))
            if qe is None:
                continue
            q, qij = qe
            mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
            if point_in_poly(mx, my, poly) or dist_to_poly(mx, my, poly) < 1e-6:
                if (di, dj) == (1, 0):
                    key, param = ("h", j), i
                elif (di, dj) == (0, 1):
                    key, param = ("a", i), j
                else:
                    key, param = ("b", i + j), i
                segs.append({"p": p, "q": q, "pij": ij, "qij": qij,
                             "di": DIRS.index((di, dj)), "key": key, "param": param})
    return segs

LX, LY = -0.45, -1.0
LL = math.hypot(LX, LY); LX, LY = LX / LL, LY / LL

def shade_gray(nx, ny, lo=132, hi=250):
    d = nx * LX + ny * LY
    return int(lo + (d * 0.5 + 0.5) * (hi - lo))

def line_intersect(p1, d1, p2, d2):
    den = d1[0] * d2[1] - d1[1] * d2[0]
    if abs(den) < 1e-9:
        return None
    t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / den
    return (p1[0] + d1[0] * t, p1[1] + d1[1] * t)

def build_ops(S):
    """Ordered ops: ('shadow',[polys]) | ('poly',points,gray) | ('line',a,b,width)"""
    u = S * 0.208
    cx = cy = S / 2
    w = u * 0.34
    segs = collect_segments(u)

    def rank_of(s):
        mx, my = (s["p"][0] + s["q"][0]) / 2, (s["p"][1] + s["q"][1]) / 2
        ang = math.degrees(math.atan2(my, mx))
        sector = int(((ang + 180 + 60) // 120) % 3)
        return (s["di"] + sector) % 3

    def seg_geom(s):
        px, py = cx + s["p"][0], cy + s["p"][1]
        qx, qy = cx + s["q"][0], cy + s["q"][1]
        dx, dy = qx - px, qy - py
        L = math.hypot(dx, dy)
        ux, uy = dx / L, dy / L
        nx, ny = -uy, ux
        hx, hy = nx * w / 2, ny * w / 2
        left = [(px + hx, py + hy), (qx + hx, qy + hy), (qx, qy), (px, py)]
        right = [(px, py), (qx, qy), (qx - hx, qy - hy), (px - hx, py - hy)]
        outline = [(px + hx, py + hy), (qx + hx, qy + hy), (qx - hx, qy - hy), (px - hx, py - hy)]
        return left, right, outline, (ux, uy), (nx, ny), ((px, py), (qx, qy))

    lines = {}
    for s in segs:
        lines.setdefault(s["key"], []).append(s)
    tip_ends = {}
    notch_caps = []
    for key, group in lines.items():
        group = sorted(group, key=lambda s: s["param"])
        for seg, which in ((group[0], "p"), (group[-1], "q")):
            coord = seg["pij"] if which == "p" else seg["qij"]
            if coord in TIPS:
                tip_ends.setdefault(coord, []).append((seg, which))
            elif coord in NOTCHES:
                notch_caps.append((seg, which, rank_of(seg)))

    ops = []
    for r in range(3):
        group = [s for s in segs if rank_of(s) == r]
        shadows = []
        for s in group:
            _, _, outline, _, _, _ = seg_geom(s)
            shadows.append([(x + S * 0.008, y + S * 0.011) for x, y in outline])
        ops.append(("shadow", shadows))
        for s in group:
            left, right, _, _, (nx, ny), (a, b) = seg_geom(s)
            ops.append(("poly", left, shade_gray(nx, ny)))
            ops.append(("poly", right, shade_gray(-nx, -ny)))
            ops.append(("line", a, b, max(2.0, S * 0.004)))
        for seg, which, rk in notch_caps:
            if rk != r:
                continue
            _, _, _, (ux, uy), (nx, ny), (a, b) = seg_geom(seg)
            E = a if which == "p" else b
            inward = (ux, uy) if which == "p" else (-ux, -uy)
            capd = w * 0.30
            hx, hy = nx * w / 2, ny * w / 2
            cap = [(E[0] + hx, E[1] + hy), (E[0] - hx, E[1] - hy),
                   (E[0] - hx + inward[0] * capd, E[1] - hy + inward[1] * capd),
                   (E[0] + hx + inward[0] * capd, E[1] + hy + inward[1] * capd)]
            ops.append(("poly", cap, 104))
    for coord, ends in tip_ends.items():
        if len(ends) != 2:
            continue
        infos = []
        for seg, which in ends:
            _, _, _, (ux, uy), (nx, ny), (a, b) = seg_geom(seg)
            E = a if which == "p" else b
            on = (nx, ny) if (nx * (E[0] - cx) + ny * (E[1] - cy)) > 0 else (-nx, -ny)
            oc = (E[0] + on[0] * w / 2, E[1] + on[1] * w / 2)
            infos.append({"E": E, "dir": (ux, uy), "on": on, "oc": oc})
        i1, i2 = infos
        Aprime = line_intersect(i1["oc"], i1["dir"], i2["oc"], i2["dir"])
        X = line_intersect(i1["E"], i1["on"], i2["E"], i2["on"])
        if Aprime is None or X is None:
            continue
        ops.append(("poly", [i1["oc"], Aprime, X], shade_gray(*i1["on"])))
        ops.append(("poly", [Aprime, i2["oc"], X], shade_gray(*i2["on"])))
    return ops

def render_raster(S):
    img = Image.new("RGBA", (S, S), TILE + (255,))
    for op in build_ops(S):
        if op[0] == "shadow":
            layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
            dl = ImageDraw.Draw(layer)
            for poly in op[1]:
                dl.polygon(poly, fill=(0, 0, 0, 110))
            layer = layer.filter(ImageFilter.GaussianBlur(S * 0.008))
            img.alpha_composite(layer)
        elif op[0] == "poly":
            d = ImageDraw.Draw(img)
            g = op[2]
            d.polygon(op[1], fill=(g, g, min(255, g + 4), 255))
        elif op[0] == "line":
            d = ImageDraw.Draw(img)
            d.line([op[1], op[2]], fill=(255, 255, 255, 80), width=int(op[3]))
    return img

def render_svg():
    S = 640
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}">']
    parts.append(f'<rect width="{S}" height="{S}" fill="rgb({TILE[0]},{TILE[1]},{TILE[2]})"/>')
    parts.append('<defs><filter id="b" x="-20%" y="-20%" width="140%" height="140%">'
                 f'<feGaussianBlur stdDeviation="{S * 0.008:.1f}"/></filter></defs>')
    def fmt(poly):
        return " ".join(f"{x:.1f},{y:.1f}" for x, y in poly)
    for op in build_ops(S):
        if op[0] == "shadow":
            polys = "".join(f'<polygon points="{fmt(p)}"/>' for p in op[1])
            parts.append(f'<g filter="url(#b)" fill="#000" opacity="0.43">{polys}</g>')
        elif op[0] == "poly":
            g = op[2]
            parts.append(f'<polygon points="{fmt(op[1])}" fill="rgb({g},{g},{min(255, g + 4)})"/>')
        elif op[0] == "line":
            (x1, y1), (x2, y2) = op[1], op[2]
            parts.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" '
                         f'stroke="#fff" stroke-opacity="0.31" stroke-width="{op[3]:.1f}"/>')
    parts.append("</svg>")
    return "\n".join(parts)

def main():
    outdir = sys.argv[1] if len(sys.argv) > 1 else "."
    os.makedirs(outdir, exist_ok=True)
    master = render_raster(1024)
    master.save(os.path.join(outdir, "master-1024.png"))
    master.resize((180, 180), Image.LANCZOS).save(os.path.join(outdir, "apple-touch-icon.png"))
    master.save(os.path.join(outdir, "favicon.ico"),
                sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64)])
    with open(os.path.join(outdir, "favicon.svg"), "w", encoding="utf-8") as fh:
        fh.write(render_svg())
    print("wrote favicon.svg, favicon.ico, apple-touch-icon.png, master-1024.png to", outdir)

if __name__ == "__main__":
    main()
