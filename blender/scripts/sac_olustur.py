"""Avatarların saçlarını üretir: assets/models/sac_<model>_<stil>.glb

Çalıştırma (repo kökünden; avatar_<model>.glb hazır olmalı):
    blender --background --python blender/scripts/sac_olustur.py                    # kadının bütün saçları
    blender --background --python blender/scripts/sac_olustur.py -- erkek           # erkeğin bütün saçları
    blender --background --python blender/scripts/sac_olustur.py -- kadin orgu      # yalnız biri

Saç, MakeHuman sistem varlık paketindeki hazır modellerdendir (CC0). Avatardan ayrı bir dosyadır:
avatarın mesh'i, ölçüleri, kalibrasyonu ve kıyafet şablonları saçtan etkilenmez.

Yöntem:
  1. Avatarın taban vücudu MPFB ile yeniden kurulur, saç kafasına oturtulur.
  2. Avatar GLB'sindeki her vücut key'i için kafanın hareketi tek bir afin dönüşüme (kayma, ölçek)
     uydurulur ve saça uygulanır. Böylece saç aynı 7 key'i taşır, kafayla birlikte gider ve
     biçimi bozulmaz.
  3. Key'ler uçtayken saçın içinde kalan köşeler kafa yüzeyinin dışına itilir.
  4. Sırta inen saçlar (at kuyruğu, örgü) tişörtün arkasında kalacak kadar geriye kaydırılır.
  5. Doku küçültülüp griye çevrilir, GLB dışa aktarılır. Rengi uygulama verir (apps/web avatar/sac.ts).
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

# varlik: MakeHuman saç modelinin adı. doku: dosya adı kalıba uymuyorsa. omuzda_kes: saç omuz
# hizasında kesilir; uzun hali tişörtün sırtını kapatıyor ve kumaşın içine giriyordu.
# sirtta: ucu sırta inen saç, tişörtün içine girmesin diye geriye alınır (tişört şablonu hazır olmalı).
# Stil adları apps/web/src/avatar/sac.ts ile aynı olmalı.
SACLAR = {
    "kadin": {
        "duz": {"varlik": "long01", "omuzda_kes": True},
        "kut": {"varlik": "bob02"},
        "atkuyrugu": {"varlik": "ponytail01", "sirtta": True},
        "orgu": {"varlik": "braid01", "sirtta": True},
        "kivircik": {"varlik": "afro01", "doku": "afro_diffuse.png"},
    },
    "erkek": {
        "kisa": {"varlik": "short01"},
        "kakullu": {"varlik": "short02"},
        "yana": {"varlik": "short03"},
        "geriye": {"varlik": "short04"},
        "kivircik": {"varlik": "afro01", "doku": "afro_diffuse.png"},
    },
}
EN_PARLAK = 1.45  # tel parlaklığının üst sınırı; doku buna bölünür (sac.ts'deki DOKU_PAYI ile aynı)
DOKU_BOYUTU = 1024
UCGEN_BUTCESI = 10_000
KAFA_ORANI = 0.88  # boyun bu oranının üstü kafa sayılır (taban vücutta)
PAY_M = 0.003  # saç köşesinin kafa yüzeyinden en az uzaklığı
TISORT_PAYI_M = 0.006  # sırta inen saçın kumaştan uzaklığı
TISORT_BOLLUK = 0.5  # hesapta tişört bu `width` ağırlığıyla giyilmiş sayılır


def saci_oturt(varlik, doku_adi=None):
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
    doku = Path(yol).with_name(doku_adi or f"{varlik}_diffuse.png")
    bpy.data.objects.remove(sac, do_unlink=True)
    bpy.data.objects.remove(insan, do_unlink=True)
    return nesne, doku


def key_oku(yol):
    """Avatar ya da kıyafet GLB'sinden taban köşeler, key başına kaymalar ve üçgenler (Blender ekseni)."""
    onceki = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(yol))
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


def tisortten_uzaklastir(sac_k, tisort_k):
    """Sırta inen saçı, her yükseklikte tişörtün sırtının arkasında kalacak kadar geriye (+Y) kaydırır."""
    adim, orta = 0.01, 0.06
    z = np.arange(sac_k[:, 2].min() - 0.1, tisort_k[:, 2].max() + 0.15, adim)
    gerek = np.zeros(len(z))
    for i, h in enumerate(z):
        s = sac_k[(np.abs(sac_k[:, 0]) < orta) & (np.abs(sac_k[:, 2] - h) < adim) & (sac_k[:, 1] > 0)]
        t = tisort_k[(np.abs(tisort_k[:, 0]) < orta) & (np.abs(tisort_k[:, 2] - h) < 0.02)]
        if len(s) and len(t):
            gerek[i] = max(0, t[:, 1].max() + TISORT_PAYI_M - s[:, 1].min())
    # Çevresindeki en büyük ihtiyaç alınıp yumuşatılır: saç kırılmadan, ensede sıfırdan başlayarak açılır
    r = 4
    genis = np.array([gerek[max(0, i - r):i + r + 1].max() for i in range(len(z))])
    yumusak = np.convolve(np.pad(genis, r, "edge"), np.ones(2 * r + 1) / (2 * r + 1), "valid")
    k = sac_k.copy()
    arkada = sac_k[:, 1] > 0
    k[arkada, 1] += np.interp(sac_k[arkada, 2], z, yumusak)
    return k, yumusak.max()


def doku_hazirla(yol):
    """Dokuyu DOKU_BOYUTU'na küçültür, yalnız gri tel ayrıntısını bırakır; RGBA resim döner."""
    kaynak = bpy.data.images.load(str(yol))
    en, boy = kaynak.size
    p = np.empty(en * boy * 4, np.float32)
    kaynak.pixels.foreach_get(p)
    p = p.reshape(boy, en, 4)
    assert en == boy and en % DOKU_BOYUTU == 0, f"{yol.name}: {en}x{boy}"
    f = en // DOKU_BOYUTU
    a = p[..., 3:]
    blok = lambda x: x.reshape(DOKU_BOYUTU, f, DOKU_BOYUTU, f, -1).mean((1, 3))  # noqa: E731
    alfa = blok(a)
    gri = blok((p[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32))[..., None] * a) / np.maximum(alfa, 1e-4)
    dolu = alfa[..., 0] > 0.5
    ort, sapma = gri[dolu].mean(), gri[dolu].std()
    # Teller belirgin ama yumuşak: parlaklık ortalamanın çevresinde en çok ±%45
    carpan = 1 + np.clip((gri - ort) / max(sapma, 1e-4) * 0.18, 1 - EN_PARLAK, EN_PARLAK - 1)
    carpan[~dolu] = 1
    sonuc = np.concatenate([np.repeat(carpan / EN_PARLAK, 3, 2), alfa], 2)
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


def main(model, stil):
    avatar_olustur.model_sec(model)
    avatar_olustur.sahneyi_temizle()
    ayar = SACLAR[model][stil]
    varlik = ayar["varlik"]
    yol = REPO / "assets" / "models" / f"sac_{model}_{stil}.glb"

    nesne, doku = saci_oturt(varlik, ayar.get("doku"))
    taban, kaymalar, u = key_oku(avatar_olustur.GLB_YOLU)
    if ayar.get("omuzda_kes"):
        omuzda_kes(nesne, taban)
    sac_taban = avatar_olustur.koseler(nesne.data)
    n = len(avatar_olustur.ucgenler(nesne.data))
    assert n <= UCGEN_BUTCESI, f"{varlik}: {n} üçgen, bütçe {UCGEN_BUTCESI}"
    # Önce tişörtten uzaklaştırılır, sonra kafadan dışarı itilir: sırta inen örgü ezilmesin
    ham, tisort = sac_taban, None
    if ayar.get("sirtta"):
        t_taban, t_kayma, _ = key_oku(REPO / "assets" / "models" / f"sablon_tisort_{model}.glb")
        tisort = t_taban + TISORT_BOLLUK * t_kayma["width"]
        sac_taban, geri = tisortten_uzaklastir(ham, tisort)
        print(f"  tişört için {geri * 100:.1f} cm geriye alındı")
    sac_taban, itilen = disari_it(sac_taban, taban, u)
    nesne.data.vertices.foreach_set("co", sac_taban.ravel())
    print(f"{varlik}: {len(sac_taban)} köşe, {n} üçgen; tabanda {itilen} köşe dışarı itildi")

    nesne.shape_key_add(name="Basis", from_mix=False)
    for ad, kayma in kaymalar.items():
        if tisort is None:
            hedef = sac_taban + kafayi_izle(sac_taban, taban, kayma)
        else:
            hedef, _ = tisortten_uzaklastir(ham + kafayi_izle(ham, taban, kayma), tisort + t_kayma[ad])
        hedef, itilen = disari_it(hedef, taban + kayma, u)
        anahtar = nesne.shape_key_add(name=ad, from_mix=False)
        anahtar.data.foreach_set("co", hedef.ravel())
        anahtar.value = 0.0
        print(f"  {ad}: en büyük kayma {np.linalg.norm(hedef - sac_taban, axis=1).max() * 100:.1f} cm, "
              f"{itilen} köşe dışarı itildi")

    malzeme_bagla(nesne, doku_hazirla(doku))
    disa_aktar(nesne, yol)
    print(f"{yol} ({yol.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    ek = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    secilen = ek[0] if ek else "kadin"
    for ad in ek[1:] or SACLAR[secilen]:
        main(secilen, ad)
