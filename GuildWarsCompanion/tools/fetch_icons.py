import json, os, sys, time, urllib.request
APP = sys.argv[1]
skills = json.loads(open(APP + "/data/skills.js", encoding="utf-8").read().split("=", 1)[1].rstrip(";\n"))
os.makedirs(APP + "/img/skills", exist_ok=True)
UA = "GWBuildMapTool/1.0 (personal offline tool)"
ok = fail = 0
for s in skills:
    dst = "%s/img/skills/%d.jpg" % (APP, s["id"])
    if os.path.exists(dst) or not s.get("icon"):
        continue
    for attempt in range(3):
        try:
            req = urllib.request.Request(s["icon"], headers={"User-Agent": UA})
            data = urllib.request.urlopen(req, timeout=30).read()
            open(dst, "wb").write(data); ok += 1; break
        except Exception as e:
            time.sleep(5 * (attempt + 1))
    else:
        fail += 1; print("fail", s["name"], flush=True)
    time.sleep(0.15)
print("downloaded", ok, "failed", fail)
