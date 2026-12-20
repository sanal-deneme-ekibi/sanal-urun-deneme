"""Avatarların saçını üretir: assets/models/sac_<model>.glb

Çalıştırma (repo kökünden; avatar_<model>.glb hazır olmalı):
    blender --background --python blender/scripts/sac_olustur.py             # kadın
    blender --background --python blender/scripts/sac_olustur.py -- erkek    # erkek

Saç, MakeHuman sistem varlık paketindeki hazır modellerdendir (CC0). Avatardan ayrı bir dosyadır:
avatarın mesh'i, ölçüleri, kalibrasyonu ve kıyafet şablonları saçtan etkilenmez.

Yöntem:
  1. Avatarın taban vücudu MPFB ile yeniden kurulur, saç kafasına oturtulur.
  2. Avatar GLB'sindeki her vücut key'i için kafanın hareketi tek bir afin dönüşüme (kayma, ölçek)
     uydurulur ve saça uygulanır. Böylece saç aynı 7 key'i taşır, kafayla birlikte gider ve
     biçimi bozulmaz.
  3. Key'ler uçtayken saçın içinde kalan köşeler kafa yüzeyinin dışına itilir.
  4. Doku küçültülüp renklendirilir, GLB dışa aktarılır.
"""

import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

BETIK_KLASORU = Path(__file__).resolve().parent
REPO = BETIK_KLASORU.parents[1]
sys.path.insert(0, str(BETIK_KLASORU))

import avatar_olustur  # noqa: E402
from bl_ext.blender_org.mpfb.services import AssetService, HumanService, TargetService  # noqa: E402

# varlik: MakeHuman saç modelinin adı. renk: dokunun ortalama rengi (sRGB 0–255); doku griye
# çevrilip bu renge boyanır, tel ayrıntısı kalır. omuzda_kes: saç omuz hizasında kesilir; uzun
# hali tişörtün sırtını kapatıyor ve kumaşın içine giriyordu.
SACLAR = {
    "kadin": {"varlik": "long01", "renk": (112, 80, 58), "omuzda_kes": True},
    "erkek": {"varlik": "short01", "renk": (82, 66, 54), "omuzda_kes": False},
}
DOKU_BOYUTU = 1024
UCGEN_BUTCESI = 10_000
KAFA_ORANI = 0.88  # boyun bu oranının üstü kafa sayılır (taban vücutta)
PAY_M = 0.003  # saç köşesinin kafa yüzeyinden en az uzaklığı


def saci_oturt(varlik):
    """Taban vücudu kurar, saçı takar; ayakları yerdeki avatara göre yerleşmiş saç nesnesi döner."""
    makro = TargetService.get_default_macro_info_dict()
    makro.update(avatar_olustur.TABAN["makro"])
    insan = HumanService.create_human(feet_on_ground=False, macro_detail_dict=makro)
    for hedef, deger in avatar_olustur.TABAN["hedefler"].items():
        if deger == 0:
            continue
        ad = f"{hedef}-{'incr' if deger > 0 else 'decr'}"
        anahtar = TargetService.load_target(insan, TargetService.target_full_path(ad), name=ad)
        anahtar.slider_max = 10.0
        anahtar.value = abs(deger)

    yol = AssetService.find_asset_absolute_path(f"{varlik}/{varlik}.mhclo", "hair")
    sac = HumanService.add_mhclo_asset(yol, insan, asset_type="Hair", subdiv_levels=0, set_up_rigging=False,
                                       interpolate_weights=False, import_subrig=False, import_weights=False)
    bpy.context.view_layer.update()
    cizim = bpy.context.evaluated_depsgraph_get()
    vucut = bpy.data.meshes.new_from_object(insan.evaluated_get(cizim))
    en_alt = min(v.co.z for v in vucut.vertices)

    mesh = bpy.data.meshes.new_from_object(sac.evaluated_get(cizim))
    mesh.transform(sac.matrix_world)
    for v in mesh.vertices:
        v.co.z -= en_alt
    nesne = bpy.data.objects.new("Hair", mesh)
    bpy.context.collection.objects.link(nesne)
    doku = Path(yol).with_name(f"{varlik}_diffuse.png")
    bpy.data.objects.remove(sac, do_unlink=True)
    bpy.data.objects.remove(insan, do_unlink=True)
    return nesne, doku


def avatar_oku():
    """Avatar GLB'sinden taban köşeler, key başına kaymalar ve üçgenler (Blender ekseni)."""
    onceki = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(avatar_olustur.GLB_YOLU))
    yeni = [n for n in bpy.data.objects if n not in onceki]
    av = next(n for n in yeni if n.type == "MESH" and n.data.shape_keys)
    u = avatar_olustur.ucgenler(av.data)
    mw = np.array(av.matrix_world)
    k = {}
    for blok in av.data.shape_keys.key_blocks:
        dizi = np.empty(len(blok.data) * 3)
        blok.data.foreach_get("co", dizi)
        k[blok.name] = dizi.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
    taban = k.pop("Basis")
    for n in yeni:
        bpy.data.objects.remove(n, do_unlink=True)
    return taban, {ad: h - taban for ad, h in k.items()}, u


def omuzda_kes(nesne, taban):
    """Saçı, boynun iki yanındaki omuz hizasının altında düz bir çizgiyle keser."""
    boy = taban[:, 2].max()
    s = (np.abs(np.abs(taban[:, 0]) - 0.08) < 0.015) & (taban[:, 2] < 0.86 * boy)
    z = taban[s, 2].max()
    bm = bmesh.new()
    bm.from_mesh(nesne.data)
    bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(0, 0, z),
                           plane_no=(0, 0, -1), clear_outer=True)
    bm.to_mesh(nesne.data)
    bm.free()


def kafayi_izle(sac_k, taban, kayma):
    """Kafanın kaymasına en iyi uyan afin dönüşümü saça uygular; saçın kaymasını döner."""
    kafa = taban[:, 2] > KAFA_ORANI * taban[:, 2].max()
    merkez = taban[kafa].mean(0)
    X = np.c_[taban[kafa] - merkez, np.ones(kafa.sum())]
    A = np.linalg.lstsq(X, kayma[kafa], rcond=None)[0]
    return np.c_[sac_k - merkez, np.ones(len(sac_k))] @ A


def disari_it(sac_k, vucut_k, u):
    """Kafa yüzeyine PAY_M'den yakın ya da içeride kalan saç köşelerini dışarı iter."""
    agac = BVHTree.FromPolygons([Vector(p) for p in vucut_k], u.tolist())
    k, sayi = sac_k.copy(), 0
    for i, p in enumerate(sac_k):
        yer, normal, _, _ = agac.find_nearest(Vector(p))
        uzaklik = (Vector(p) - yer).dot(normal)
        if -0.03 < uzaklik < PAY_M:
            k[i] += np.array(normal) * (PAY_M - uzaklik)
            sayi += 1
    return k, sayi


def doku_hazirla(yol, renk):
    """Dokuyu DOKU_BOYUTU'na küçültür, gri tel ayrıntısını verilen renge boyar; RGBA resim döner."""
    kaynak = bpy.data.images.load(str(yol))
    en, boy = kaynak.size
    p = np.empty(en * boy * 4, np.float32)
    kaynak.pixels.foreach_get(p)
    p = p.reshape(boy, en, 4)
    f = en // DOKU_BOYUTU
    a = p[..., 3:]
    blok = lambda x: x.reshape(DOKU_BOYUTU, f, DOKU_BOYUTU, f, -1).mean((1, 3))  # noqa: E731
    alfa = blok(a)
    gri = blok((p[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32))[..., None] * a) / np.maximum(alfa, 1e-4)
    dolu = alfa[..., 0] > 0.5
    ort, sapma = gri[dolu].mean(), gri[dolu].std()
    # Teller belirgin ama yumuşak: parlaklık ortalamanın çevresinde en çok ±%45
    carpan = 1 + np.clip((gri - ort) / max(sapma, 1e-4) * 0.18, -0.45, 0.45)
    carpan[~dolu] = 1
    sonuc = np.concatenate([np.clip(carpan * np.array(renk, np.float32) / 255, 0, 1), alfa], 2)
    resim = bpy.data.images.new("Sac", DOKU_BOYUTU, DOKU_BOYUTU, alpha=True)
    resim.alpha_mode = "CHANNEL_PACKED"
    resim.colorspace_settings.name = "sRGB"
    resim.pixels.foreach_set(sonuc.astype(np.float32).ravel())
    resim.file_format = "PNG"
    resim.pack()
    return resim


def malzeme_bagla(nesne, resim):
    """Mat, iki yüzlü, kesme saydamlıklı (MASK) malzeme: telden kartların sıralama sorunu olmaz."""
    m = bpy.data.materials.new("Sac")
    m.use_nodes = True
    m.use_backface_culling = False
    agac = m.node_tree
    bsdf = agac.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.7
    doku = agac.nodes.new("ShaderNodeTexImage")
    doku.image = resim
    esik = agac.nodes.new("ShaderNodeMath")  # glTF dışa aktarıcısı bunu alphaMode MASK'e çevirir
    esik.operation = "GREATER_THAN"
    esik.inputs[1].default_value = 0.5
    agac.links.new(doku.outputs["Color"], bsdf.inputs["Base Color"])
    agac.links.new(doku.outputs["Alpha"], esik.inputs[0])
    agac.links.new(esik.outputs[0], bsdf.inputs["Alpha"])
    nesne.data.materials.clear()
    nesne.data.materials.append(m)


def disa_aktar(nesne, yol):
    for diger in list(bpy.data.objects):
        if diger is not nesne:
            bpy.data.objects.remove(diger, do_unlink=True)
    nesne.name = nesne.data.name = "Hair"
    for p in nesne.data.polygons:
        p.use_smooth = True
    bpy.ops.object.select_all(action="DESELECT")
    nesne.select_set(True)
    bpy.context.view_layer.objects.active = nesne
    bpy.ops.export_scene.gltf(
        filepath=str(yol), export_format="GLB", use_selection=True, export_yup=True, export_apply=False,
        export_morph=True, export_morph_normal=False, export_skins=False, export_animations=False,
        export_image_format="WEBP", export_image_quality=85, export_draco_mesh_compression_enable=True,
    )


def main(model, varlik=None, yol=None):
    avatar_olustur.model_sec(model)
    avatar_olustur.sahneyi_temizle()
    ayar = SACLAR[model]
    varlik = varlik or ayar["varlik"]
    yol = Path(yol) if yol else REPO / "assets" / "models" / f"sac_{model}.glb"

    nesne, doku = saci_oturt(varlik)
    taban, kaymalar, u = avatar_oku()
    if ayar["omuzda_kes"]:
        omuzda_kes(nesne, taban)
    sac_taban = avatar_olustur.koseler(nesne.data)
    n = len(avatar_olustur.ucgenler(nesne.data))
    assert n <= UCGEN_BUTCESI, f"{varlik}: {n} üçgen, bütçe {UCGEN_BUTCESI}"
    sac_taban, itilen = disari_it(sac_taban, taban, u)
    nesne.data.vertices.foreach_set("co", sac_taban.ravel())
    print(f"{varlik}: {len(sac_taban)} köşe, {n} üçgen; tabanda {itilen} köşe dışarı itildi")

    nesne.shape_key_add(name="Basis", from_mix=False)
    for ad, kayma in kaymalar.items():
        hedef, itilen = disari_it(sac_taban + kafayi_izle(sac_taban, taban, kayma), taban + kayma, u)
        anahtar = nesne.shape_key_add(name=ad, from_mix=False)
        anahtar.data.foreach_set("co", hedef.ravel())
        anahtar.value = 0.0
        print(f"  {ad}: en büyük kayma {np.linalg.norm(hedef - sac_taban, axis=1).max() * 100:.1f} cm, "
              f"{itilen} köşe dışarı itildi")

    malzeme_bagla(nesne, doku_hazirla(doku, ayar["renk"]))
    disa_aktar(nesne, yol)
    print(f"{yol} ({yol.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    ek = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    main(ek[0] if ek else "kadin")
