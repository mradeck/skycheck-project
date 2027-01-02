#!/usr/bin/env python3
"""Render the SkyCheck "covered countries" social-media images (3D map of Europe).

New country: add its ISO-2 code to COVERED below and run the script again.
The headline number, the chips and the raised blocks all come from that list.

1. Get the borders once (Natural Earth, public domain):
     curl -O https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson
2. Run:
     python3 build-europe-map.py --geojson ne_50m_admin_0_countries.geojson

Options: --lang en|de (default en), --work DIR (temporary files),
         --reuse-map (only redo the text: takes the map renders of an earlier run
         from --work, does not start Blender and leaves the .blend alone),
         --only portrait|landscape|square, --quick (draft),
         --animate (makes the MP4 instead of the PNGs: one country after another
         lights up, from left to right; formats see ANIMATED. With --reuse-map it
         also reuses the highlight renders that exist in --work),
         --labels (extra debug image with the country codes drawn on the map).

A full run also saves the 3D scene as skycheck-europe.blend. It has one Blender
scene per format ("portrait", "landscape", "square": own camera and resolution, shared
objects, one object per country named by ISO code). The text is not in it; it is
added afterwards as an HTML page photographed by Chrome.

Needs Blender and Google Chrome, for --animate also ffmpeg (paths below), no Python packages. The file
runs twice: as a normal script, and inside Blender (renders, video frames).
"""
import argparse
import html
import json
import math
import pathlib
import struct
import subprocess
import sys
import tempfile

# ── Countries covered by SkyCheck (ISO-2), in display order ─────────────────
COVERED = "DE FR AT CH ES DK IE NL PT LU NO EE SE BE RO FI LI IS BG SI SK".split()

# ── Text ────────────────────────────────────────────────────────────────────
# {n} = number of countries, \n = line break; `file` goes into the PNG file name.
TEXTS = {
    "en": dict(file="", headline="Drone airspace check —\nnow in {n} European countries"),
    "de": dict(file="de-", headline="Drohnen-Luftraumcheck —\njetzt in {n} europäischen Ländern"),
}
ADDRESS = ("skycheck", "de", ".netlify.app")  # the middle part is the country code

# ── Brand colours: dark theme, `:root` in skycheck.html ─────────────────────
BG, CARD, BORDER_HI = "#07101f", "#101f36", "#2a4a72"
ACCENT, TEXT, TEXT2 = "#00b4d8", "#ddeeff", "#7e99bc"
HIGHLIGHT = "#ff7043"  # country suffix, `.cl-logo b` in skycheck.html
# Only used for the map:
SEA, LAND_GREY, LAND_LINE, BLOCK_LINE = "#0a1729", "#333a45", "#566070", "#a5ecfa"
HIGHLIGHT_LINE = "#ffd9c4"

# ── Formats; `fit` = box (left, top, right, bottom) in px that the covered
#    countries are scaled into. The camera is derived from it. ───────────────
FORMATS = {
    "portrait": dict(size=(1080, 1350), fit=(60, 372, 1020, 1030)),
    "landscape": dict(size=(1200, 627), fit=(505, 48, 1150, 585)),
    "square": dict(size=(1080, 1080), fit=(60, 244, 1020, 862)),
}

# ── Animation (--animate) ────────────────────────────────────────────────────
ANIMATED = ("square", "portrait", "landscape")
FPS = 30
# Strength of the highlight (0 = cyan, 1 = orange) and of the glow in each frame of
# one country's turn; their length sets the time per country (15 frames = 0.5 s).
PULSE = [.30, .70, .95, 1, 1, 1, 1, 1, 1, 1, 1, 1, .80, .45, .15]
GLOW = [.35, .90, 1.25, 1.30, 1.22, 1.14, 1.07, 1.02, 1, 1, 1, .95, .75, .40, .12]
END_HOLD = 30           # neutral frames at the end

TILT_DEG = 47           # camera angle away from straight down
CAMERA_DISTANCE = 95    # 1 unit = 100 km; smaller = stronger perspective
BLOCK_HEIGHT = 0.95
GREY_HEIGHT = 0.10
# Everything of a covered country outside this box (overseas parts) is dropped.
EUROPE = (-25.0, 34.0, 45.0, 72.0)
# Grey land reaches further, so that it fades out instead of ending at a cut.
CONTEXT = (-75.0, 15.0, 95.0, 84.0)

BLENDER = "/Applications/Blender.app/Contents/MacOS/Blender"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
FFMPEG = "/opt/homebrew/bin/ffmpeg"


# ════════════════════════════ Geometry ══════════════════════════════════════
def project(lon, lat, lon0=10.0, lat0=52.0, radius=63.71):
    """Lambert azimuthal equal-area, in units of 100 km."""
    l, p, p0 = math.radians(lon - lon0), math.radians(lat), math.radians(lat0)
    k = math.sqrt(2 / (1 + math.sin(p0) * math.sin(p) + math.cos(p0) * math.cos(p) * math.cos(l)))
    return (radius * k * math.cos(p) * math.sin(l),
            radius * k * (math.cos(p0) * math.sin(p) - math.sin(p0) * math.cos(p) * math.cos(l)))


def clip_ring(ring, box):
    """Sutherland-Hodgman against a lon/lat box. `ring` is not closed."""
    for axis, limit, sign in ((0, box[0], 1), (1, box[1], 1), (0, box[2], -1), (1, box[3], -1)):
        out = []
        for i, b in enumerate(ring):
            a = ring[i - 1]
            ina, inb = sign * (a[axis] - limit) >= 0, sign * (b[axis] - limit) >= 0
            if ina != inb:
                t = (limit - a[axis]) / (b[axis] - a[axis])
                out.append((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))
            if inb:
                out.append(b)
        ring = out
    return ring


def signed_area(r):
    return sum(r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r))) / 2


def centroid(r):
    w = [r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r))]
    return [sum((r[i - 1][k] + r[i][k]) * w[i] for i in range(len(r))) / (3 * sum(w)) for k in (0, 1)]


def load_countries(path):
    """-> [(iso2, covered, [polygon = [outer ring, hole, ...]])], projected."""
    countries, matched = [], set()
    for f in json.loads(pathlib.Path(path).read_text("utf-8"))["features"]:
        # ISO_A2 is -99 for France and Norway, ISO_A2_EH is not.
        iso = f["properties"]["ISO_A2_EH"]
        covered = iso in COVERED
        geom = f["geometry"]
        polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
        kept = []
        for poly in polys:
            rings = [[(p[0], p[1]) for p in r[:-1]] for r in poly]
            if covered:
                x0, y0, x1, y1 = EUROPE
                if not all(x0 <= x <= x1 and y0 <= y <= y1 for x, y in rings[0]):
                    continue
                if iso == "NO" and rings[0][0][0] < 0:
                    continue  # Jan Mayen, a dot in the open sea
            else:
                rings = [clip_ring(r, CONTEXT) for r in rings]
                if len(rings[0]) < 3:
                    continue
                rings = [r for r in rings if len(r) >= 3]
            rings = [[project(*p) for p in r] for r in rings]
            # outer ring counter-clockwise, holes clockwise -> walls face outwards
            rings = [r if (signed_area(r) > 0) == (i == 0) else r[::-1] for i, r in enumerate(rings)]
            kept.append(rings)
        if kept:
            countries.append((iso, covered, kept))
            if covered:
                matched.add(iso)
    missing = [c for c in COVERED if c not in matched]
    if missing or len(set(COVERED)) != len(COVERED):
        sys.exit(f"ERROR: not found in the border file (or listed twice): {missing}")
    return countries


# ════════════════════════════ Inside Blender ════════════════════════════════
def render_maps(job):
    import bpy
    from mathutils import Matrix, Vector
    from mathutils.geometry import tessellate_polygon

    countries = load_countries(job["geojson"])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    def rgba(hexcol):
        c = [int(hexcol[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1]

    def material(name, color, emission=0.0, rough=0.6):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = rgba(color)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Specular IOR Level"].default_value = 0.08
        b.inputs["Emission Color"].default_value = rgba(color)
        b.inputs["Emission Strength"].default_value = emission
        return m

    def add(name, data, mat):
        data.materials.append(mat)
        scene.collection.objects.link(bpy.data.objects.new(name, data))

    mats = {True: material("covered", ACCENT, 0.17, 0.5), False: material("other", LAND_GREY)}
    lines = {True: material("covered line", BLOCK_LINE, 0.55), False: material("other line", LAND_LINE)}

    lit = [material("highlight", HIGHLIGHT, 0.17, 0.5), material("highlight line", HIGHLIGHT_LINE, 0.75)]
    for m in lit:
        m.use_fake_user = True  # keep them in the .blend

    fit_points, centres = [], {}
    for iso, covered, polys in countries:
        top = BLOCK_HEIGHT if covered else GREY_HEIGHT
        verts, faces = [], []
        for rings in polys:
            base = len(verts)
            flat = [p for r in rings for p in r]
            n = len(flat)
            verts += [(x, y, top) for x, y in flat] + [(x, y, 0) for x, y in flat]
            for a, b, c in tessellate_polygon([[Vector((x, y, 0)) for x, y in r] for r in rings]):
                pa, pb, pc = flat[a], flat[b], flat[c]
                ccw = (pb[0] - pa[0]) * (pc[1] - pa[1]) - (pb[1] - pa[1]) * (pc[0] - pa[0]) > 0
                faces.append([base + i for i in ((a, b, c) if ccw else (a, c, b))])
            start = 0
            for r in rings:
                for i in range(len(r)):
                    a, b = base + start + i, base + start + (i + 1) % len(r)
                    faces.append([a + n, b + n, b, a])
                start += len(r)
        mesh = bpy.data.meshes.new(iso)
        mesh.from_pydata(verts, [], faces)
        add(iso, mesh, mats[covered])

        # Border lines on the top edge; thinner on tiny countries, so that
        # Liechtenstein and Luxembourg are not only line.
        size = max(abs(signed_area(r[0])) for r in polys) ** 0.5
        curve = bpy.data.curves.new(iso + " line", "CURVE")
        curve.dimensions = "3D"
        curve.bevel_depth = min(0.040 if covered else 0.025, size * 0.10)
        curve.bevel_resolution = 1
        for rings in polys:
            for r in rings:
                s = curve.splines.new("POLY")
                s.points.add(len(r) - 1)
                s.points.foreach_set("co", [v for x, y in r for v in (x, y, top + curve.bevel_depth / 2, 1)])
                s.use_cyclic_u = True
        add(iso + " line", curve, lines[covered])

        if covered:
            fit_points += [Vector(v) for v in verts]
            big = max((r[0] for r in polys), key=lambda r: abs(signed_area(r)))
            centres[iso] = Vector((*centroid(big), top))

    sea = bpy.data.meshes.new("sea")
    sea.from_pydata([(-400, -400, 0), (400, -400, 0), (400, 400, 0), (-400, 400, 0)], [], [(0, 1, 2, 3)])
    add("sea", sea, material("sea", SEA, 0, 0.9))

    # Light: soft key from the upper left, weak fill from the front right, ambient.
    for name, energy, angle, direction in (("key", 2.25, 9, (0.62, -0.28, -0.85)), ("fill", 0.45, 40, (-0.4, 0.8, -0.6))):
        light = bpy.data.lights.new(name, "SUN")
        light.energy, light.angle = energy, math.radians(angle)
        o = bpy.data.objects.new(name, light)
        o.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(o)
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = rgba("#9fc4e8")
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.33
    scene.world = world

    # Camera: fixed tilt and distance; focal length and lens shift are computed so
    # that the covered countries exactly fill job["fit"].
    tilt = math.radians(TILT_DEG)
    xs, ys = [p.x for p in fit_points], [p.y for p in fit_points]
    target = Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, 0))
    pos = target + CAMERA_DISTANCE * Vector((0, -math.sin(tilt), math.cos(tilt)))
    inv = (Matrix.Translation(pos) @ Matrix.Rotation(tilt, 4, "X")).inverted()

    def plane(p):  # position on the image plane at distance 1
        q = inv @ p
        return q.x / -q.z, q.y / -q.z

    pts = [plane(p) for p in fit_points]
    x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
    y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
    scene.render.engine = "CYCLES"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == "METAL"
        scene.cycles.device = "GPU"
    except Exception as e:  # no GPU: the CPU gives the same picture, only slower
        print("Cycles on CPU:", e)
    scene.cycles.samples = 24 if job["quick"] else 200
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "Standard"  # keeps the brand colours
    scene.render.image_settings.file_format = "PNG"
    scene.render.resolution_percentage = 100 if job["quick"] else 200

    # One scene per format; the copies share all objects.
    scenes = [scene] + [scene.copy() for _ in job["formats"][1:]]
    for sc, fmt in zip(scenes, job["formats"]):
        W, H = fmt["size"]
        left, top_, right, bottom = fmt["fit"]
        f = min((right - left) / (x1 - x0), (bottom - top_) / (y1 - y0))  # focal length in px
        px = (left + right) / 2 - f * (x0 + x1) / 2     # principal point, px from left
        py = (top_ + bottom) / 2 + f * (y0 + y1) / 2    # and from top
        sc.name = fmt["name"]
        sc.use_fake_user = True  # otherwise the copied scene is not saved
        cam = bpy.data.cameras.new("camera " + fmt["name"])
        cam.sensor_fit, cam.sensor_width = "HORIZONTAL", 36
        cam.lens = f * 36 / W
        cam.shift_x, cam.shift_y = (W / 2 - px) / W, (py - H / 2) / W
        cam.clip_end = 2000
        o = bpy.data.objects.new(cam.name, cam)
        o.location, o.rotation_euler = pos, (tilt, 0, 0)
        sc.collection.objects.link(o)
        sc.camera = o
        sc.render.resolution_x, sc.render.resolution_y = W, H
        sc.render.filepath = fmt["out"]
        pathlib.Path(fmt["points"]).write_text(json.dumps(
            {k: [px + f * plane(v)[0], py - f * plane(v)[1]] for k, v in centres.items()}))
    if job.get("highlight"):  # one render per covered country, that country in orange
        for sc, fmt in zip(scenes, job["formats"]):
            sc.render.use_persistent_data = True
            sc.cycles.samples = min(sc.cycles.samples, 64)  # shown small and briefly
            for iso in COVERED:
                sc.render.filepath = fmt["highlight"].format(iso)
                if pathlib.Path(sc.render.filepath).exists():
                    continue
                parts = [bpy.data.objects[iso].data, bpy.data.objects[iso + " line"].data]
                old = [d.materials[0] for d in parts]
                for d, m in zip(parts, lit):
                    d.materials[0] = m
                bpy.ops.render.render(write_still=True, scene=sc.name)
                for d, m in zip(parts, old):
                    d.materials[0] = m
        return
    for sc in scenes:
        bpy.ops.render.render(write_still=True, scene=sc.name)
    if job["blend"]:
        for sc in scenes:
            sc.render.filepath = f"//map-{sc.name}.png"  # next to the .blend, no private paths
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=job["blend"], compress=True)


def encode_video(job):
    """Mix map, highlight renders, glow and text layers into frames and pipe them to
    ffmpeg. Runs inside Blender only because its Python has numpy and a PNG reader."""
    import bpy
    import numpy as np

    W, H = job["size"]

    def load(path):
        img = bpy.data.images.load(path)
        img.alpha_mode = "CHANNEL_PACKED"  # plain values, no premultiplication
        w, h = img.size
        a = np.empty(w * h * 4, np.float32)
        img.pixels.foreach_get(a)
        bpy.data.images.remove(img)
        a = a.reshape(h, w, 4)[::-1]
        k = w // W
        return a.reshape(H, k, W, k, 4).mean((1, 3)) if k > 1 else a

    fy, fx = np.meshgrid(np.fft.fftfreq(H + 256), np.fft.rfftfreq(W + 256), indexing="ij")

    def blur(a, sigma):
        pad = np.pad(a, 128)
        out = np.fft.irfft2(np.fft.rfft2(pad) * np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2)), pad.shape)
        return out[128:-128, 128:-128].astype(np.float32)

    orange = np.array([int(HIGHLIGHT[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
    base = load(job["map"])[..., :3]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    ff = subprocess.Popen(
        [FFMPEG, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H + H % 2}", "-r", str(FPS),
         "-i", "-", "-an", "-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p",
         "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-colorspace", "bt709", "-color_primaries", "bt709",
         "-color_trc", "bt709", "-movflags", "+faststart", job["out"]], stdin=subprocess.PIPE)

    def emit(rgb, text):
        a = text[..., 3:]
        out = rgb * (1 - a) + text[..., :3] * a
        out = (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)
        if H % 2:  # H.264 (yuv420p) needs an even height: repeat the last row
            out = np.concatenate([out, out[-1:]])
        ff.stdin.write(out.tobytes())

    for iso in job["order"]:
        lit, text = load(job["highlight"].format(iso))[..., :3], load(job["text"].format(iso))
        # Nothing else in the picture is orange, so the colour itself is the mask.
        mask = np.clip((lit[..., 0] - lit[..., 2] - 0.12) / 0.3, 0, 1)
        area = float(mask.sum())
        cx, cy = job["centres"][iso]
        dist = np.hypot(xx - cx, yy - cy)
        # Countries of a few pixels get a soft orange spot, so that something lights up.
        spot = np.clip((9.5 - dist) / 3, 0, 1) if area < 100 else 0 * dist
        lit = lit + (orange - lit) * (spot * (1 - mask))[..., None]
        source = np.maximum(mask, spot)
        halo = 0.55 * blur(source, 5) + 0.55 * blur(source, 14) + 0.60 * blur(source, 34)
        if area < 3000:  # minimum halo
            halo = np.maximum(halo, 0.75 * np.exp(-(dist / 26) ** 2))
        halo = (halo * (1 - 0.85 * source))[..., None] * orange
        print(f"{iso} {area:.0f} px", flush=True)
        for p, g in zip(PULSE, GLOW):
            # the short flash hides the grey halfway between cyan and orange
            rgb = base + (lit - base) * p + (0.8 * p * (1 - p) * source)[..., None]
            emit(1 - (1 - np.minimum(rgb, 1)) * (1 - np.clip(halo * g, 0, 1)), text)
    text = load(job["text"].format("neutral"))
    for _ in range(END_HOLD):
        emit(base, text)
    ff.stdin.close()
    if ff.wait():
        sys.exit("ERROR: ffmpeg failed")


# ════════════════════════════ Text composition ══════════════════════════════
CSS = """
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:%(W)dpx;height:%(H)dpx;overflow:hidden;background:%(BG)s}
body{position:relative;color:%(TEXT)s;font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.map,.fade{position:absolute;inset:0;width:100%%;height:100%%}
.logo{font-weight:900;letter-spacing:-.03em;color:#fff;line-height:1}
.logo span{color:%(ACCENT)s}
h1{font-weight:650;letter-spacing:-.015em;line-height:1.16;white-space:nowrap}
.chips{display:flex;flex-wrap:wrap}
.chips b{font-weight:650;color:%(ACCENT)s;background:%(CARD)s;border:1.5px solid %(BORDER_HI)s;text-align:center;letter-spacing:.03em}
.chips b.on{color:%(HIGHLIGHT)s;border-color:%(HIGHLIGHT)s;background:#3a2029;box-shadow:0 0 18px %(HIGHLIGHT)s99}
.url{font-weight:600;color:%(TEXT)s}
.url b{font-weight:inherit;color:%(HIGHLIGHT)s}
/* other codes are wider or narrower: the line starts where the neutral one does */
.url i{font-style:normal;position:relative;white-space:nowrap}
.url u{visibility:hidden;text-decoration:none}
.url s{text-decoration:none;position:absolute;left:0;top:0}
.dbg{position:absolute;transform:translate(-50%%,-50%%);font:700 11px sans-serif;color:#000;background:#ff0;padding:0 2px}
"""
LAYOUT = {
    "portrait": """
.fade{background:linear-gradient(%(BG)s 0,%(BG)s 290px,transparent 376px,transparent 1026px,%(BG)s 1088px),linear-gradient(90deg,%(BG)s 0,transparent 9.5%%,transparent 90.5%%,%(BG)s)}
.logo{position:absolute;left:64px;top:68px;font-size:92px}
h1{position:absolute;left:66px;top:184px;font-size:50px}
.chips{position:absolute;left:64px;right:64px;top:1090px;gap:12px 12px;justify-content:center}
.chips b{width:75px;font-size:27px;line-height:46px;border-radius:12px}
.url{position:absolute;left:0;right:0;bottom:68px;text-align:center;font-size:36px}""",
    "landscape": """
.fade{background:linear-gradient(90deg,%(BG)s 0,%(BG)s 400px,transparent 510px,transparent 1145px,%(BG)s),linear-gradient(%(BG)s 0,transparent 8%%,transparent 94%%,%(BG)s)}
.logo{position:absolute;left:60px;top:58px;font-size:72px}
h1{position:absolute;left:61px;top:160px;font-size:32px}
.chips{position:absolute;left:60px;width:400px;top:300px;gap:9px 8px}
.chips b{width:50px;font-size:18px;line-height:33px;border-radius:8px}
.url{position:absolute;left:61px;bottom:62px;font-size:26px}""",
    "square": """
.fade{background:linear-gradient(%(BG)s 0,%(BG)s 206px,transparent 246px,transparent 860px,%(BG)s 890px),linear-gradient(90deg,%(BG)s 0,transparent 11%%,transparent 89%%,%(BG)s)}
.logo{position:absolute;left:60px;top:46px;font-size:74px}
h1{position:absolute;left:61px;top:131px;font-size:40px}
.chips{position:absolute;left:60px;right:60px;top:884px;gap:10px 12px;justify-content:center}
.chips b{width:75px;font-size:25px;line-height:39px;border-radius:11px}
.url{position:absolute;left:0;right:0;bottom:50px;text-align:center;font-size:30px;line-height:36px}""",
}


def screenshot(out, name, lang, work, render=None, points=None, active=None):
    """Text over the map render; without `render` only the text, on transparent
    ground. `active` = country shown in the address and marked in the chips."""
    W, H = FORMATS[name]["size"]
    css = (CSS + LAYOUT[name]) % {**globals(), "W": W, "H": H}
    if not render:
        css += "html,body{background:transparent}"
    chips = "".join(f"<b{' class=on' if c == active else ''}>{c}</b>" for c in COVERED)
    dbg = "".join(f'<i class="dbg" style="left:{x}px;top:{y}px">{c}</i>' for c, (x, y) in (points or {}).items())
    headline = html.escape(TEXTS[lang]["headline"].format(n=len(COVERED))).replace("\n", "<br>")

    def address(code):
        return f"{ADDRESS[0]}<b>-{code}</b>{ADDRESS[2]}"

    url = address(ADDRESS[1])
    if active:
        url = f"<i><u>{url}</u><s>{address(active.lower())}</s></i>"
    page = work / f"{out.stem}.html"
    page.write_text(
        f'<!doctype html><html lang="{lang}"><meta charset="utf-8"><style>{css}</style>'
        + (f'<img class="map" src="{render.as_uri()}">' if render else "") +
        f'<div class="fade"></div><div class="logo">Sky<span>Check</span></div><h1>{headline}</h1>'
        f'<div class="chips">{chips}</div><div class="url">{url}</div>{dbg}', "utf-8")
    out.unlink(missing_ok=True)
    subprocess.run([CHROME, "--headless=new", "--hide-scrollbars", "--force-device-scale-factor=1",
                    "--force-color-profile=srgb", "--allow-file-access-from-files", "--no-first-run",
                    *([] if render else ["--default-background-color=00000000"]),
                    f"--user-data-dir={work / 'chrome'}", f"--window-size={W},{H}",
                    f"--screenshot={out}", page.as_uri()], check=True, capture_output=True, timeout=120)
    size = struct.unpack(">II", out.read_bytes()[16:24])
    if size != (W, H):
        sys.exit(f"ERROR: {out} is {size}, expected {(W, H)}")


def blender(job):
    r = subprocess.run([BLENDER, "-b", "--factory-startup", "--python-exit-code", "1", "-P",
                        str(pathlib.Path(__file__).resolve()), "--", json.dumps(job)], capture_output=True, text=True)
    if r.returncode:
        sys.exit(r.stdout[-3000:] + r.stderr[-3000:])


def animate(fmt, lang, work, out):
    name = fmt["name"]
    centres = json.loads(pathlib.Path(fmt["points"]).read_text())
    order = sorted(COVERED, key=lambda c: centres[c][0])  # left to right in the picture
    text = str(work / f"text-{name}-{lang}-{{}}.png")
    for c in [None, *COVERED]:
        screenshot(pathlib.Path(text.format(c or "neutral")), name, lang, work, active=c)
    blender(dict(mode="video", size=fmt["size"], map=fmt["out"], highlight=fmt["highlight"], text=text,
                 order=order, centres=centres, out=str(out)))
    seconds = (len(order) * len(PULSE) + END_HOLD) / FPS
    print(f"{out}  {seconds:.1f} s  {out.stat().st_size / 1e6:.1f} MB\n  order: {' '.join(order)}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--geojson", required=True, type=pathlib.Path)
    ap.add_argument("--lang", choices=TEXTS, default="en")
    ap.add_argument("--reuse-map", action="store_true")
    ap.add_argument("--work", type=pathlib.Path)
    ap.add_argument("--only", choices=FORMATS)
    ap.add_argument("--quick", action="store_true")
    ap.add_argument("--animate", action="store_true")
    ap.add_argument("--labels", action="store_true")
    a = ap.parse_args()
    if a.reuse_map and not a.work:
        ap.error("--reuse-map needs --work")
    load_countries(a.geojson)  # fail early if a country is missing
    work = (a.work or pathlib.Path(tempfile.mkdtemp(prefix="skycheck-map-"))).resolve()
    work.mkdir(parents=True, exist_ok=True)
    here = pathlib.Path(__file__).resolve()
    names = [n for n in FORMATS if a.only in (None, n) and (n in ANIMATED or not a.animate)]
    if not names:
        ap.error(f"--animate is set up for {ANIMATED}")
    formats = [dict(FORMATS[n], name=n, out=str(work / f"map-{n}.png"), points=str(work / f"points-{n}.json"),
                    highlight=str(work / f"highlight-{n}-{{}}.png")) for n in names]
    job = dict(formats=formats, geojson=str(a.geojson.resolve()), quick=a.quick, blend=None)
    if not a.reuse_map:
        for old in [f for n in names for p in (f"map-{n}.png", f"highlight-{n}-*.png") for f in work.glob(p)]:
            old.unlink()
        blend = None if a.quick or a.only or a.animate else here.parent / "skycheck-europe.blend"
        blender(dict(job, blend=blend and str(blend)))
        if blend:
            print(f"{blend}  {blend.stat().st_size / 1e6:.1f} MB")
    missing = [fmt["out"] for fmt in formats if not pathlib.Path(fmt["out"]).exists()]
    if missing:
        sys.exit(f"ERROR: no map render at {missing}")
    if a.animate:
        blender(dict(job, highlight=True))
    for fmt in formats:
        name, render, points = fmt["name"], pathlib.Path(fmt["out"]), pathlib.Path(fmt["points"])
        W, H = fmt["size"]
        # drafts stay in the work folder
        stem = (work if a.quick else here.parent) / f"skycheck-europe-{TEXTS[a.lang]['file']}"
        if a.animate:
            animate(fmt, a.lang, work, pathlib.Path(f"{stem}anim-{W}x{H}.mp4"))
            continue
        out = pathlib.Path(f"{stem}{W}x{H}.png")
        screenshot(out, name, a.lang, work, render)
        print(f"{out}  {W}x{H}")
        if a.labels:
            screenshot(work / f"labels-{name}.png", name, a.lang, work, render, json.loads(points.read_text()))


if __name__ == "__main__":
    if "bpy" in sys.modules or pathlib.Path(sys.executable).name.lower().startswith("blender"):
        task = json.loads(sys.argv[sys.argv.index("--") + 1])
        (encode_video if task.get("mode") == "video" else render_maps)(task)
    else:
        main()
