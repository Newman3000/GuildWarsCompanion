"""Convert MappingOut 4 data files + images into the app's maps.js and image folders."""
import json, os, re, shutil, sys, unicodedata, time

MO = sys.argv[1]       # MappingOut4 folder
OUT = sys.argv[2]      # app folder
skills = json.loads(open(OUT + "/data/skills.js", encoding="utf-8").read().split("=", 1)[1].rstrip(";\n"))

def rows(path):
    if not os.path.exists(path):
        return []
    out = []
    for line in open(path, encoding="cp1252"):
        line = line.rstrip("\r\n")
        if not line.strip() or line.startswith(";"):
            continue
        out.append(line.split("\t"))
    return out

def norm(n):
    n = unicodedata.normalize("NFKD", n).lower()
    return re.sub(r"[^a-z0-9]", "", n)

CAMPS = [("01", "Prophecies", "Campaign.01.Prophecies"), ("02", "Factions", "Campaign.02.Factions"),
         ("03", "Nightfall", "Campaign.03.Nightfall"), ("04", "Eye of the North", "Campaign.04.GWEN")]

# elite id -> old name (global namespace)
old_elite = {}
for d in ["Campaign.00.Core"] + [c[2] for c in CAMPS]:
    for r in rows(os.path.join(MO, d, "Elitelist.txt")):
        if len(r) > 2 and r[2].strip():
            old_elite[r[0]] = (r[2].strip(), r[1])

by_norm = {}
for s in skills:
    by_norm.setdefault(norm(s["name"]), s)
RENAMES = {"Gladiator's Defence": "Gladiator's Defense", "Illusionary Weponry": "Illusionary Weaponry",
           "Invoke Lighting": "Invoke Lightning", "Rage of the Nokuta": "Rage of the Ntouka",
           "Ride the Lighting": "Ride the Lightning", "Signet of Illusion": "Signet of Illusions",
           "Siphon of Strength": "Siphon Strength", "Symbols of Inspirations": "Symbols of Inspiration",
           "Vision of Regret": "Visions of Regret"}
unmatched = set()
def skill_for(eid):
    if eid not in old_elite:
        unmatched.add("id " + eid); return None
    name = old_elite[eid][0]
    s = by_norm.get(norm(RENAMES.get(name, name)))
    if not s:
        unmatched.add(name); return None
    return s["id"]

pet_names = {r[0]: {"name": r[1], "lvl": r[2]} for r in rows(os.path.join(MO, "Campaign.00.Core", "PetsList.txt"))}
os.makedirs(OUT + "/img/maps", exist_ok=True)
os.makedirs(OUT + "/img/pets", exist_ok=True)
for f in os.listdir(os.path.join(MO, "Campaign.00.Core", "imgPets")):
    shutil.copy(os.path.join(MO, "Campaign.00.Core", "imgPets", f), OUT + "/img/pets/" + f)

greens = {}
data = {"campaigns": [], "pets": pet_names}
for cid, cname, d in CAMPS:
    base = os.path.join(MO, d)
    for r in rows(os.path.join(base, "Greens.txt")):
        if len(r) >= 2:
            greens.setdefault(r[1].strip(), []).append({"name": r[0].strip(), "stats": [x.strip() for x in r[2:] if x.strip()]})
    zones = {}
    for r in rows(os.path.join(base, "Zones.txt")):
        if len(r) >= 7:
            zones[int(r[0])] = {"id": int(r[0]), "region": r[1], "type": int(r[2]), "vq": r[3] == "1",
                                "x": int(r[4]), "y": int(r[5]), "name": r[6].strip()}
    regions = []
    for r in rows(os.path.join(base, "Regions.txt")):
        rid = r[0]
        img = os.path.join(base, rid + ".jpg")
        if not os.path.exists(img):
            continue
        dst = "img/maps/%s-%s.jpg" % (cid, rid)
        shutil.copy(img, os.path.join(OUT, dst))
        regions.append({"id": rid, "name": r[1].strip(), "img": dst, "zones": [z for z in zones.values() if z["region"] == rid],
                        "bosses": [], "pets": []})
    rmap = {r["id"]: r for r in regions}
    for r in rows(os.path.join(base, "EliteLocations.txt")):
        if len(r) < 5 or r[1] not in rmap:
            continue
        zid = int(r[6]) if len(r) > 6 and r[6].strip().isdigit() else None
        rmap[r[1]]["bosses"].append({
            "skill": skill_for(r[0]), "old": old_elite.get(r[0], ("?",))[0],
            "x": int(r[2]), "y": int(r[3]), "boss": r[4].strip(), "legend": r[5].strip() if len(r) > 5 else "",
            "zone": zones.get(zid, {}).get("name", "") if zid else "",
            "note": r[7].replace("\\n", " ").strip() if len(r) > 7 else ""})
    for r in rows(os.path.join(base, "PetsLocations.txt")):
        if len(r) >= 5 and r[1] in rmap:
            rmap[r[1]]["pets"].append({"pet": r[0], "x": int(r[3]), "y": int(r[4]),
                                        "zone": zones.get(int(r[2]), {}).get("name", ""),
                                        "note": r[5].strip() if len(r) > 5 else ""})
    data["campaigns"].append({"id": cid, "name": cname, "regions": regions})

data["greens"] = greens
with open(OUT + "/data/maps.js", "w", encoding="utf-8") as f:
    f.write("// Map + location data converted from MappingOut 4 (2008); generated " + time.strftime("%Y-%m-%d") + "\n")
    f.write("window.GW_MAPS=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
nb = sum(len(r["bosses"]) for c in data["campaigns"] for r in c["regions"])
nm = sum(1 for c in data["campaigns"] for r in c["regions"] for b in r["bosses"] if b["skill"])
print("bosses", nb, "matched", nm, "pets", sum(len(r["pets"]) for c in data["campaigns"] for r in c["regions"]))
print("unmatched:", sorted(unmatched))
