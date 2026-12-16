"""Turns ../sample-data into the portal's property file (data/properties.json).

Adds what the portal screens need: property type, map position, photos, who Knight Frank
acts for and the date of the figures. Everything is fictional; photos are illustrative.
Run: python scripts/build_data.py
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT.parent / "sample-data"
props = json.loads((SRC / "properties.json").read_text("utf8"))["properties"]

TYPES = {
    "Warehouse": [1, 17, 24, 33, 39], "Distribution park": [7, 13, 14, 15, 45], "Industrial park": [16, 54],
    "Data centre": [18],
    "Shopping centre": [2, 8, 34, 55], "Retail park": [19, 25], "Mall": [40, 46],
    "City-centre office": [3, 9, 20, 26, 41, 47, 56], "Regional office": [27, 28, 29, 35],
    "City hotel": [4, 21, 30, 36, 49, 51], "Resort hotel": [10, 42, 48, 50, 57],
    "Offices and retail": [5, 11], "Homes, offices and retail": [22, 31, 37, 43, 52, 58],
    "Care homes": [6, 32], "Education": [12, 44, 53], "Student housing": [23], "Laboratories": [38], "Medical offices": [59],
}
TYPE_OF = {f"KF-S{n:03d}": t for t, ns in TYPES.items() for n in ns}

POS = {
    "Singapore": (1.35, 103.82), "Osaka": (34.69, 135.5), "Tokyo": (35.68, 139.69), "Bengaluru": (12.97, 77.59),
    "Yokohama": (35.44, 139.64), "Melbourne": (-37.81, 144.96), "Brisbane": (-27.47, 153.03), "Sydney": (-33.87, 151.21),
    "Cairns": (-16.92, 145.77), "Adelaide": (-34.93, 138.6), "Rotterdam": (51.92, 4.48), "Duisburg": (51.43, 6.76),
    "Katowice": (50.26, 19.02), "Zaragoza": (41.65, -0.89), "Lyon": (45.76, 4.84), "Frankfurt": (50.11, 8.68),
    "Leipzig": (51.34, 12.37), "Berlin": (52.52, 13.4), "Lisbon": (38.72, -9.14), "Hamburg": (53.55, 9.99),
    "Vienna": (48.21, 16.37), "Nottingham": (52.95, -1.15), "Leeds": (53.8, -1.55), "London": (51.51, -0.13),
    "Manchester": (53.48, -2.24), "Bristol": (51.45, -2.59), "Edinburgh": (55.95, -3.19), "Bath": (51.38, -2.36),
    "Birmingham": (52.48, -1.9), "Reading": (51.45, -0.97), "Dallas": (32.78, -96.8), "Tampa": (27.95, -82.46),
    "Austin": (30.27, -97.74), "Atlanta": (33.75, -84.39), "San Diego": (32.72, -117.16), "Boston": (42.36, -71.06),
    "Nairobi": (-1.29, 36.82), "Johannesburg": (-26.2, 28.05), "Marrakech": (31.63, -7.98), "Cape Town": (-33.92, 18.42),
    "Dubai": (25.2, 55.27), "Riyadh": (24.71, 46.68), "Abu Dhabi": (24.45, 54.38), "Doha": (25.29, 51.53),
    "Queretaro": (20.59, -100.39), "Calgary": (51.05, -114.07), "Sao Paulo": (-23.55, -46.63),
    "Queenstown": (-45.03, 168.66), "Vancouver": (49.28, -123.12), "Auckland": (-36.85, 174.76),
}

PHOTOS = {
    "Ind": "1586528116311-ad8dd3c8310d 1553413077-190dd305871c 1565610222536-ef125c59da2e 1587293852726-70cdb56c2866 "
           "1494412574643-ff11b0a5c1c3 1601584115197-04ecc0da31d7 1578575437130-527eed3abbec",
    "Ret": "1519567241046-7f570eee3ce6 1481437156560-3205f6a55735 1580793241553-e9f1cce181af 1441986300917-64674bd600d8 "
           "1567401893414-76b7b1e5a7a5",
    "Off": "1479839672679-a46483c0e7c8 1554469384-e58fac16e23a 1448630360428-65456885c650 1494145904049-0dca59b4bbad "
           "1449157291145-7efd050a4d0e 1486406146926-c627a92ad1ab 1511818966892-d7d671e672a2 1464938050520-ef2270bb8ce8 "
           "1488972685288-c3fd157d7c7a 1497366811353-6870744d04b2 1431540015161-0bf868a2d407",
    "Hot": "1566073771259-6a8506099945 1520250497591-112f2f40a3f4 1564501049412-61c2a3083791 1455587734955-081b22074882 "
           "1571003123894-1f0594d2b5d9 1540541338287-41700207dee6 1571896349842-33c89424de2d 1542314831-068cd1dbfeeb "
           "1596436889106-be35e843f974 1551882547-ff40c63fe5fa 1561501900-3701fa6a0864",
    "Mix": "1515263487990-61b07816b324 1487958449943-2429e8be8625 1460317442991-0ec209397118 1545324418-cc1a3fa10c00 "
           "1574362848149-11496d93a7c7 1486325212027-8081e485255e",
}
INSIDE = {
    "Ind": ["1565610222536-ef125c59da2e", "1587293852726-70cdb56c2866"], "Ret": ["1481437156560-3205f6a55735", "1567401893414-76b7b1e5a7a5"],
    "Off": ["1497366216548-37526070297c", "1497366754035-f200968a6e72"], "Hot": ["1578683010236-d716f9a3f461", "1582719478250-c89cae4dc85b"],
    "Mix": ["1497366811353-6870744d04b2", "1441986300917-64674bd600d8"], "Oth": ["1498243691581-b145c3f54a5a", "1519494026892-80bbd2d6fd0d"],
}
FIXED = {
    "Data centre": "1558494949-ef010cbdcc31", "Care homes": "1586773860418-d37222d8fce3", "Student housing": "1574362848149-11496d93a7c7",
    "Laboratories": "1582719471384-894fbb16e074", "Medical offices": "1519494026892-80bbd2d6fd0d",
}
NAMED = {
    "KF-S051": "1551882547-ff40c63fe5fa", "KF-S052": "1487958449943-2429e8be8625", "KF-S021": "1564501049412-61c2a3083791",
    "KF-S012": "1607237138185-eedd9c632b0b", "KF-S044": "1562774053-701939374585", "KF-S053": "1580582932707-520aed937b7b",
}

# Two sample events have already happened when the demo starts
AFTER = {"KF-S026": {"extra": {"averageLeaseYears": 5.1}}, "KF-S019": {"askingPrice": 88_000_000, "netYieldPct": 7.2, "previousPrice": 96_000_000}}

turn, out = {}, []
for p in props:
    k = p["assetClass"][:3]
    kind = TYPE_OF[p["id"]]
    if p["id"] in NAMED:
        main = NAMED[p["id"]]
    elif kind in FIXED:
        main = FIXED[kind]
    else:
        pool = PHOTOS[k].split()
        main = pool[turn.get(k, 0) % len(pool)]
        turn[k] = turn.get(k, 0) + 1
    change = AFTER.get(p["id"], {})
    n = int(p["id"][-3:])
    out.append({
        **p, **{a: b for a, b in change.items() if a != "extra"}, "extra": {**p["extra"], **change.get("extra", {})},
        "propertyType": kind, "lat": POS[p["city"]][0], "lng": POS[p["city"]][1],
        "images": [main] + [i for i in INSIDE[k] if i != main],
        "actingFor": "Knight Frank acts for the seller",
        "figuresFrom": "Seller's information, sample data", "figuresDate": f"2026-{(10, 11, 12)[n % 3]}-{1 + n % 14:02d}",
        "addedOn": f"2026-{(10, 11, 11, 12)[n % 4]}-{1 + (n * 5) % 14:02d}",
    })
for p in out:  # yield must equal net income divided by price
    assert abs(p["netIncome"] / p["askingPrice"] * 100 - p["netYieldPct"]) < 0.06, p["id"]
(ROOT / "data").mkdir(exist_ok=True)
(ROOT / "data/properties.json").write_text(json.dumps(out, indent=1, ensure_ascii=False), "utf8")
print(len(out), "properties written; every yield checked")
