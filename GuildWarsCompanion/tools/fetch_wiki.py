"""Fetch raw wikitext for every page using {{Skill infobox}} from wiki.guildwars.com,
plus icon URLs. Caches to raw_pages.json / icons.json in the out dir."""
import json, sys, time, urllib.request, urllib.parse, os

API = "https://wiki.guildwars.com/api.php"
UA = "GWBuildMapTool/1.0 (personal offline tool)"
out = sys.argv[1]
os.makedirs(out, exist_ok=True)

def call(params):
    params = dict(params, format="json", formatversion="2")
    url = API + "?" + urllib.parse.urlencode(params)
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:
            print("retry", attempt, e, file=sys.stderr)
            time.sleep(3 + attempt * 3)
    raise SystemExit("failed " + url)

raw_path = os.path.join(out, "raw_pages.json")
if os.path.exists(raw_path):
    pages = json.load(open(raw_path, encoding="utf-8"))
else:
    titles, cont = [], {}
    while True:
        j = call(dict(action="query", list="embeddedin", eititle="Template:Skill infobox",
                      einamespace=0, eilimit=500, **cont))
        titles += [p["title"] for p in j["query"]["embeddedin"]]
        if "continue" not in j: break
        cont = {"eicontinue": j["continue"]["eicontinue"]}
    print("titles", len(titles))
    pages = {}
    for i in range(0, len(titles), 50):
        batch = titles[i:i + 50]
        j = call(dict(action="query", prop="revisions", rvprop="content", rvslots="main",
                      titles="|".join(batch)))
        for p in j["query"]["pages"]:
            if "revisions" in p:
                pages[p["title"]] = p["revisions"][0]["slots"]["main"]["content"]
        print("pages", len(pages))
        time.sleep(0.5)
    json.dump(pages, open(raw_path, "w", encoding="utf-8"))

print("done", len(pages), "pages")
