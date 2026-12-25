import json, sys, time, urllib.request, urllib.parse
API = "https://wiki.guildwars.com/api.php"
UA = "GWBuildMapTool/1.0 (personal offline tool)"
cats = ["Core skills", "Prophecies skills", "Factions skills", "Nightfall skills",
        "Eye of the North skills", "Common skills", "PvP versions of skills", "Elite skills",
        "Monster skills", "NPC skills", "Unobtainable skills"]
res = {}
for c in cats:
    titles, cont = [], {}
    while True:
        q = dict(action="query", list="categorymembers", cmtitle="Category:" + c, cmlimit=500,
                 cmnamespace=0, format="json", formatversion="2", **cont)
        req = urllib.request.Request(API + "?" + urllib.parse.urlencode(q), headers={"User-Agent": UA})
        j = json.load(urllib.request.urlopen(req, timeout=60))
        titles += [p["title"] for p in j["query"]["categorymembers"]]
        if "continue" not in j: break
        cont = {"cmcontinue": j["continue"]["cmcontinue"]}
        time.sleep(0.4)
    res[c] = titles
    print(c, len(titles))
    time.sleep(0.4)
json.dump(res, open(sys.argv[1], "w", encoding="utf-8"))
