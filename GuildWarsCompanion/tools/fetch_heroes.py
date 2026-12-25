"""Fetch the list of heroes and their professions from wiki.guildwars.com into data/heroes.js."""
import json, re, sys, time, urllib.request, urllib.parse

API = "https://wiki.guildwars.com/api.php"
UA = "GWBuildMapTool/1.0 (personal offline tool)"
OUT = sys.argv[1]
CATS = ["Prophecies heroes", "Factions heroes", "Nightfall heroes", "Eye of the North heroes", "Core heroes", "Beyond heroes"]
# the wiki's hero pages give no profession for these
OVERRIDES = {"Ghost of Althea": "Mesmer"}
ABBR = {"w": "Warrior", "r": "Ranger", "mo": "Monk", "n": "Necromancer", "me": "Mesmer", "e": "Elementalist",
        "a": "Assassin", "rt": "Ritualist", "p": "Paragon", "d": "Dervish"}


def call(**params):
    params.update(format="json", formatversion="2")
    req = urllib.request.Request(API + "?" + urllib.parse.urlencode(params), headers={"User-Agent": UA})
    return json.load(urllib.request.urlopen(req, timeout=60))


found = {}
for cat in CATS:
    cont = {}
    while True:
        j = call(action="query", list="categorymembers", cmtitle="Category:" + cat, cmlimit=500, cmnamespace=0, **cont)
        for p in j["query"]["categorymembers"]:
            found.setdefault(p["title"], cat.replace(" heroes", ""))
        if "continue" not in j:
            break
        cont = {"cmcontinue": j["continue"]["cmcontinue"]}
    time.sleep(0.3)

titles = sorted(found)
heroes = []
for i in range(0, len(titles), 50):
    j = call(action="query", prop="revisions", rvprop="content", rvslots="main", titles="|".join(titles[i:i + 50]), redirects=1)
    for p in j["query"]["pages"]:
        text = p.get("revisions", [{}])[0].get("slots", {}).get("main", {}).get("content", "")
        m = re.search(r"\{\{\s*NPC infobox(.*?)\n\}\}", text, re.S | re.I)
        if not m or not re.search(r"\|\s*service\s*=\s*Hero", m.group(1), re.I):
            continue
        pr = re.search(r"\|\s*profession\s*=\s*([A-Za-z]+)", m.group(1))
        prof = ABBR.get(pr.group(1).lower(), "") if pr else ""
        prof = OVERRIDES.get(p["title"], prof)
        heroes.append({"name": p["title"], "prof": prof, "camp": found.get(p["title"], "")})
    time.sleep(0.5)

heroes.sort(key=lambda h: (h["prof"] or "~", h["name"]))
with open(OUT, "w", encoding="utf-8") as f:
    f.write("// Heroes from wiki.guildwars.com, generated " + time.strftime("%Y-%m-%d") + "\n")
    f.write("window.GW_HEROES=" + json.dumps(heroes, ensure_ascii=False) + ";\n")
print(len(titles), "pages,", len(heroes), "heroes")
for h in heroes:
    print(" ", h["prof"] or "?", "|", h["name"], "|", h["camp"])
