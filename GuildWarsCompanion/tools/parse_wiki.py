"""Parse raw wiki skill pages into a compact skills.json for the app."""
import json, re, sys, collections

src, dst = sys.argv[1], sys.argv[2]
pages = json.load(open(src + "/raw_pages.json", encoding="utf-8"))


def find_template(text, name):
    m = re.search(r"\{\{\s*" + name + r"\s*\n?\|", text, re.I)
    if not m:
        return None
    i, depth = m.start(), 0
    j = i
    while j < len(text) - 1:
        if text[j:j + 2] == "{{":
            depth += 1; j += 2; continue
        if text[j:j + 2] == "}}":
            depth -= 1; j += 2
            if depth == 0:
                return text[i + 2:j - 2]
            continue
        j += 1
    return None


def split_top(body):
    parts, depth, cur, k = [], 0, "", 0
    while k < len(body):
        two = body[k:k + 2]
        if two in ("{{", "[["):
            depth += 1; cur += two; k += 2; continue
        if two in ("}}", "]]"):
            depth -= 1; cur += two; k += 2; continue
        if body[k] == "|" and depth == 0:
            parts.append(cur); cur = ""; k += 1; continue
        cur += body[k]; k += 1
    parts.append(cur)
    return parts


def infobox(text):
    body = find_template(text, "Skill infobox")
    if body is None:
        return None
    d = {}
    for p in split_top(body)[1:]:
        if "=" in p:
            k, v = p.split("=", 1)
            d[k.strip().lower()] = v.strip()
    return d


FRAC = {"1/4": "¼", "1/2": "½", "3/4": "¾", "1/3": "⅓", "2/3": "⅔"}


def clean(s):
    """Wikitext -> plain text, keeping progression markers as [[gr:a:b:suffix]] tokens."""
    if not s:
        return ""
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    s = re.sub(r"<ref[^>]*/>|<ref.*?</ref>", "", s, flags=re.S)
    s = re.sub(r"<br\s*/?>", " ", s)
    s = re.sub(r"<[^>]+>", "", s)
    for _ in range(6):
        def tpl(m):
            parts = [x.strip() for x in m.group(1).split("|")]
            n = parts[0].lower()
            if n in ("gr", "gr2", "grey range"):
                a, b = parts[1], parts[2]
                extra = "".join(parts[3:])
                return "\u0001%s:%s:%s:%s:%s\u0002" % ("gr" if n != "gr2" else "gr2", a, b, "", extra)
            if n in FRAC:
                return FRAC[n]
            if n in ("gray", "grey", "sic", "nowrap", "small"):
                return parts[1] if len(parts) > 1 else ""
            if n in ("pvp", "pve"):
                return ""
            if n in ("skill icon", "skill link", "w", "s"):
                return parts[1] if len(parts) > 1 else ""
            return parts[-1] if len(parts) > 1 else ""
        s2 = re.sub(r"\{\{([^{}]*)\}\}", tpl, s)
        if s2 == s:
            break
        s = s2
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", s)
    s = re.sub(r"'''?", "", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def num(v):
    v = clean(v)
    if not v:
        return 0
    for k, f in FRAC.items():
        v = v.replace(f, "." + {"¼": "25", "½": "5", "¾": "75", "⅓": "33", "⅔": "67"}[f])
    m = re.search(r"-?\d*\.?\d+", v)
    return float(m.group()) if m else 0


def section(text, title_re):
    m = re.search(r"^==\s*" + title_re + r"\s*==\s*$", text, re.M | re.I)
    if not m:
        return ""
    rest = text[m.end():]
    n = re.search(r"^==[^=].*?==\s*$", rest, re.M)
    return rest[:n.start()] if n else rest


CAMPS = {"Prophecies", "Factions", "Nightfall", "Eye of the North"}


def acquisition(text):
    sec = section(text, "Acquisition")
    capture, other, mode, camp = [], [], None, None
    for line in sec.splitlines():
        ls = line.strip()
        if not ls:
            continue
        low = ls.lower()
        if not ls.startswith("*"):
            if "signet of capture" in low:
                mode = "cap"
            elif ls.startswith(";") or ls.startswith("'''"):
                mode = "other"; other.append(clean(ls.lstrip(";")) + ":")
            camp = None
            continue
        depth = len(ls) - len(ls.lstrip("*"))
        body = ls.lstrip("*").strip()
        txt = clean(body)
        if mode == "cap":
            if txt in CAMPS and depth == 1:
                camp = txt; continue
            m = re.match(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]\s*(.*)", body)
            if not m:
                continue
            boss = (m.group(2) or m.group(1)).strip()
            page = m.group(1).strip()
            rest = m.group(3)
            loc = ""
            pm = re.match(r"\((.*)\)\s*$", rest.strip())
            locs = re.findall(r"\[\[([^\]|]+)(?:\|[^\]]+)?\]\]", rest)
            note = ""
            inner = clean(rest).strip()
            if inner.startswith("(") and inner.endswith(")"):
                inner = inner[1:-1]
            capture.append({"boss": boss, "page": page, "where": inner, "camp": camp})
        else:
            if txt:
                other.append(("  " * (depth - 1)) + "• " + txt)
    return capture, other[:30]


skills, kinds = [], collections.Counter()
for title, text in pages.items():
    if "/" in title:
        continue
    ib = infobox(text)
    if not ib or not ib.get("id"):
        continue
    # some pages carry several ids (e.g. "2051<!-- Luxon -->, 2100<!-- Kurzick -->")
    nums = [int(x) for x in re.findall(r"\d+", re.sub(r"<!--.*?-->", " ", ib["id"], flags=re.S))]
    if not nums:
        continue
    sid, alt_ids = nums[0], nums[1:]
    prof = clean(ib.get("profession", ""))
    attr = clean(ib.get("attribute", ""))
    camp = clean(ib.get("campaign", ""))
    typ = clean(ib.get("type", ""))
    pvp = title.endswith("(PvP)")
    pve_only = ib.get("pve-only", "").lower().startswith("y")
    elite = ib.get("elite", "").lower().startswith("y")
    cap, other = acquisition(text)
    s = {
        "id": sid, "name": clean(ib.get("name", title)) or title, "title": title,
        "prof": prof or "None", "attr": attr or "None", "camp": camp, "type": typ,
        "elite": elite, "pve": pve_only, "pvp": pvp, "hasPvp": ib.get("has-pvp", "").lower().startswith("y"),
        "energy": num(ib.get("energy", "")), "adren": num(ib.get("adrenaline", "")),
        "sac": num(ib.get("sacrifice", "")), "upkeep": num(ib.get("upkeep", "")),
        "overcast": num(ib.get("overcast", "")),
        "cast": num(ib.get("activation", "")), "recharge": num(ib.get("recharge", "")),
        "desc": clean(ib.get("description", "")),
        "concise": clean(ib.get("concise description", "")),
        "capture": cap, "acq": other, "altIds": alt_ids,
        "_raw_flags": {k: ib[k] for k in ib if k in ("npc", "monster", "special", "skill-type", "disambig", "unobtainable", "pvp-only")},
    }
    skills.append(s)
    kinds[(bool(prof), camp)] += 1

print(len(skills), "with infobox ids")
print(kinds.most_common(40))
json.dump(skills, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
