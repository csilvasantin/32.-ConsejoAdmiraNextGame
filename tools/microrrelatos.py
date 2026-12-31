"""blender -b --python-exit-code 1 -P tools/microrrelatos.py -- microrrelatos-3338.json salida.blend

Crea un bloqueo de cámaras, marcadores y controles vacíos en una escena nueva.
No incluye mallas ni rig. El fichero de salida debe ser nuevo.
"""
import json
import math
from pathlib import Path
import sys

import bpy

source, target = map(Path, sys.argv[sys.argv.index("--") + 1:])
if target.exists() or target.suffix != ".blend":
    raise ValueError("Indica una ruta .blend nueva")
book = json.loads(source.read_text(encoding="utf-8"))
scene = bpy.data.scenes.new(book["title"])
bpy.context.window.scene = scene
scene.render.fps = book["fps"]
scene.render.resolution_x, scene.render.resolution_y = book["resolution"]
scene.render.resolution_percentage = 100
scene.frame_start, scene.frame_end = book["frame_start"], book["frame_end"]


def control(name, data=None):
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return obj


cloud = control("Admirito")
lid = control("Campana")
cake = control("Magdalena")
cake.location = (3.5, 0, -2.44)
for shot in book["shots"]:
    f = shot["frame_start"]
    name = f'{shot["id"]:02} {shot["title"]}'
    data = bpy.data.cameras.new(name)
    cam = control(name, data)
    x, y, width = shot["camera"]
    data.type = "ORTHO"
    data.ortho_scale = width / 100
    cam.location = ((x + width / 2) / 100, -10, -(y + width * 9 / 32) / 100)
    cam.rotation_euler.x = math.pi / 2
    cam["gesture"] = shot["gesture"]
    cam["action"] = shot["action"]
    cam["eyes"] = shot["eyes"]
    scene.timeline_markers.new(name, frame=f).camera = cam
    if f == 1:
        scene.camera = cam
    for obj, key in [(cloud, "cloud"), (lid, "lid")]:
        x, y, angle = shot[key]
        obj.location = (x / 100, 0, -y / 100)
        obj.rotation_euler.y = math.radians(angle)
        for t in (f, shot["frame_end"]):
            obj.keyframe_insert(data_path="location", frame=t)
            obj.keyframe_insert(data_path="rotation_euler", frame=t)
    cake.hide_render = cake.hide_viewport = not shot["product_visible"]
    for key in ("hide_render", "hide_viewport"):
        cake.keyframe_insert(data_path=key, frame=f)

scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(target.resolve()))
