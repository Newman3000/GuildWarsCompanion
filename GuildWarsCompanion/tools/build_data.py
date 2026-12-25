"""Filter parsed skills to player skills, attach PvP variants, fetch icon URLs, write app data."""
import json, sys, time, urllib.request, urllib.parse, os, re

S = sys.argv[1]          # scratchpad
OUT = sys.argv[2]        # app data dir
cats = json.load(open(S + "/wiki/cats.json", encoding="utf-8"))
sk = json.load(open(S + "/skills_all.json", encoding="utf-8"))
camp = set()
for k in ["Core skills", "Prophecies skills", "Factions skills", "Nightfall skills", "Eye of the North skills", "Common skills"]:
    camp |= set(cats[k])
mon = set(cats["Monster skills"])
pvpcat = set(cats["PvP versions of skills"])
TITLE_ATTRS = {"Deldrimor rank", "Asura rank", "Norn rank", "Ebon Vanguard rank", "Lightbringer rank", "Sunspear rank"}
KEEP_NONE = {"Resurrection Signet", "Signet of Capture"}

by_title = {s["title"]: s for s in sk}
player = []
for s in sk:
    t = s["title"]
    if t not in camp or t in mon or t in pvpcat or t.endswith("(PvP)"):
        continue
    if s["prof"] == "None" and not (s["attr"] in TITLE_ATTRS or t in KEEP_NONE):
        continue
    player.append(s)

# PvP variants
for s in player:
    pv = by_title.get(s["title"] + " (PvP)")
    if pv:
        s["pvpv"] = {k: pv[k] for k in ("id", "energy", "adren", "sac", "upkeep", "overcast", "cast", "recharge", "desc", "concise")}

# icons
icon_path = S + "/wiki/icons2.json"
icons = json.load(open(icon_path, encoding="utf-8")) if os.path.exists(icon_path) else {}
old = json.load(open(S + "/wiki/icons.json", encoding="utf-8")) if os.path.exists(S + "/wiki/icons.json") else {}
for s in player:
    if s["title"] not in icons and old.get(s["title"]):
        icons[s["title"]] = old[s["title"]]
want = [s["title"] for s in player if s["title"] not in icons]
UA = "GWBuildMapTool/1.0 (personal offline tool)"
for i in range(0, len(want), 40):
    batch = want[i:i + 40]
    files = {"File:" + t + ".jpg": t for t in batch}
    q = dict(action="query", prop="imageinfo", iiprop="url", titles="|".join(files), format="json", formatversion="2")
    try:
        req = urllib.request.Request("https://wiki.guildwars.com/api.php?" + urllib.parse.urlencode(q), headers={"User-Agent": UA})
        j = json.load(urllib.request.urlopen(req, timeout=60))
    except Exception as e:
        print("icon batch failed", e); time.sleep(10); continue
    norm = {n["to"]: n["from"] for n in j["query"].get("normalized", [])}
    for p in j["query"]["pages"]:
        t = files.get(norm.get(p["title"], p["title"]))
        if t:
            icons[t] = p["imageinfo"][0]["url"] if "imageinfo" in p else None
    json.dump(icons, open(icon_path, "w", encoding="utf-8"))
    print("icons", len(icons)); time.sleep(1.5)

out = []
for s in player:
    s.pop("_raw_flags", None)
    s["icon"] = icons.get(s["title"])
    out.append(s)

# Allegiance skills exist as separate Kurzick and Luxon skills with their own template ids, but the
# wiki gives them one page. Use the wiki's master id list to name both versions and add the missing one.
list_path = S + "/wiki/skill_list.txt"
if not os.path.exists(list_path):
    q = dict(action="query", prop="revisions", rvprop="content", rvslots="main",
             titles="Skill template format/Skill list", format="json", formatversion="2")
    req = urllib.request.Request("https://wiki.guildwars.com/api.php?" + urllib.parse.urlencode(q), headers={"User-Agent": UA})
    j = json.load(urllib.request.urlopen(req, timeout=60))
    open(list_path, "w", encoding="utf-8").write(j["query"]["pages"][0]["revisions"][0]["slots"]["main"]["content"])
master = {}
for m in re.finditer(r"^\|\s*(\d+)\s*\|\|\s*(.*)$", open(list_path, encoding="utf-8-sig").read(), re.M):
    master[int(m.group(1))] = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", m.group(2)).strip()
existing = {s["id"] for s in out}
added = 0
for s in list(out):
    variants = [s["id"]] + (s.get("altIds") or [])
    if len(variants) < 2:
        continue
    for i, sid in enumerate(variants):
        nm = master.get(sid, "")
        label = nm if re.search(r"\((Kurzick|Luxon)\)$", nm) else None
        if i == 0:
            if label:
                s["name"] = label
            continue
        if sid in existing:
            continue
        clone = json.loads(json.dumps(s))
        clone.update(id=sid, aliasOf=s["id"], name=label or s["name"])
        clone.pop("pvpv", None)
        out.append(clone); existing.add(sid); added += 1
for s in out:
    s.pop("altIds", None)
print("extra skill versions added:", added)
out.sort(key=lambda s: (s["prof"], s["attr"], s["name"]))
os.makedirs(OUT, exist_ok=True)
with open(OUT + "/skills.js", "w", encoding="utf-8") as f:
    f.write("// Generated from wiki.guildwars.com on " + time.strftime("%Y-%m-%d") + "\n")
    f.write("window.GW_SKILLS=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
print(len(out), "skills;", sum(1 for s in out if s["icon"]), "icons;", sum(1 for s in out if "pvpv" in s), "pvp variants")
