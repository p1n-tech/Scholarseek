"""
ScholarSeek - import UK universities and undergraduate courses from Discover Uni
================================================================================
Discover Uni is the official UK dataset of undergraduate courses (published by HESA / Jisc,
open data under CC BY 4.0). It has no tuition amounts, so imported courses show
"Fee not listed" on ScholarSeek with links to the official course and fee pages.

1. Download the dataset (a .zip) with the download button on https://www.hesa.ac.uk/kisdata
2. Put the .zip in the project folder (next to server.py), then run:

  python import_discoveruni.py --zip "the-file-you-downloaded.zip" --dry-run   # check, change nothing
  python import_discoveruni.py --zip "the-file-you-downloaded.zip"             # import

  (or --folder some_folder   if you already unzipped it)

What is imported
  * universities only (add --all-providers to also include colleges)
  * full-time undergraduate degree courses (no foundation degrees, HNC/HND, certificates)
  * a link to each course page and to its official fees page

Safe to run again: existing rows are updated, never duplicated, and a fee you typed in
yourself (Admin > Edit program) is kept.
Source credit: Contains HESA Data: Copyright Jisc. Discover Uni dataset, CC BY 4.0.
"""
import argparse
import csv
import io
import os
import re
import sys
import zipfile

SOURCE = "discoveruni"
NOTE = ("Undergraduate courses from the official UK Discover Uni dataset (HESA / Jisc, CC BY 4.0). "
        "Tuition for international students is set by each university: see the fees link of each course.")
# Universities whose name does not contain "University"
KNOWN = ("imperial college", "king's college london", "kings college london", "london school of economics",
         "queen mary", "royal holloway", "goldsmiths", "soas", "birkbeck", "royal college of art",
         "royal veterinary college", "london business school", "courtauld", "institute of technology",
         "school of oriental and african")
NOT_DEGREE = re.compile(r"\b(foundation degree|fda|fdsc|fdeng|hnd|hnc|certhe|cert he|diphe|dip he|"
                        r"certificate|diploma|foundation year only|access to)\b", re.I)


def norm_name(name):
    n = name.lower().replace("&", "and").replace("’", "'")
    n = re.sub(r"\b(the|ltd|limited|plc)\b", " ", n)
    return re.sub(r"[^a-z0-9]+", " ", n).strip()


def nice(name):
    """'THE UNIVERSITY OF MANCHESTER' -> 'The University of Manchester';
    'Arts University Bournemouth, the' -> 'The Arts University Bournemouth';
    'Manchester, University of' -> 'University of Manchester'."""
    name = re.sub(r"\s+", " ", name).strip()
    if name == name.upper():
        small = {"of", "and", "the", "for", "in", "at", "on"}
        words = name.lower().split()
        name = " ".join(w if (i and w in small) else w[:1].upper() + w[1:] for i, w in enumerate(words))
    m = re.match(r"^(.*),\s*(the)$", name, re.I)
    if m:
        name = "The " + m.group(1).strip()
    m = re.match(r"^(.*),\s*(university of|the university of)$", name, re.I)
    if m:
        name = ("The " if m.group(2).lower().startswith("the") else "") + "University of " + m.group(1).strip()
    return name


def name_key(name):
    """Same key for 'The University of Manchester', 'University of Manchester' and 'Manchester, University of'."""
    return frozenset(norm_name(name).split()) - {"of", "and", "the"}


def load_tables(zip_path, folder):
    """Returns {'KISCOURSE': [rows], 'INSTITUTION': [rows], ...} from the zip or folder (file names any case)."""
    tables = {}
    if zip_path:
        if not os.path.exists(zip_path):
            sys.exit(f"File not found: {zip_path}")
        with zipfile.ZipFile(zip_path) as z:
            for info in z.infolist():
                base = os.path.basename(info.filename)
                if base.lower().endswith(".csv"):
                    text = z.read(info).decode("utf-8-sig", "replace")
                    tables[base[:-4].upper()] = list(csv.DictReader(io.StringIO(text)))
    else:
        if not os.path.isdir(folder):
            sys.exit(f"Folder not found: {folder}")
        for base in os.listdir(folder):
            if base.lower().endswith(".csv"):
                with open(os.path.join(folder, base), encoding="utf-8-sig", errors="replace") as f:
                    tables[base[:-4].upper()] = list(csv.DictReader(f))
    for need in ("KISCOURSE", "INSTITUTION"):
        if need not in tables:
            sys.exit(f"{need}.csv was not found. Found: {', '.join(sorted(tables)) or 'no CSV files'}. "
                     "Is this the Discover Uni dataset from https://www.hesa.ac.uk/kisdata ?")
    return tables


def col(row, *names):
    """First non-empty value among the given column names (case-insensitive)."""
    low = {k.upper(): v for k, v in row.items() if k}
    for n in names:
        v = (low.get(n.upper()) or "").strip()
        if v:
            return v
    return ""


def url(v):
    v = (v or "").strip()
    if not v:
        return None
    if not v.lower().startswith(("http://", "https://")):
        v = "https://" + v
    return v[:300]


def award_of(row):
    """Award text if the dataset has one, e.g. 'BSc (Hons)'."""
    for k, v in row.items():
        ku = (k or "").upper()
        if "KISAIM" in ku and ("LABEL" in ku or "NAME" in ku or "DESC" in ku) and (v or "").strip():
            return v.strip()
    return ""


def build(tables, all_providers):
    insts = {}
    for r in tables["INSTITUTION"]:
        ukprn = col(r, "UKPRN", "PUBUKPRN")
        name = col(r, "FIRST_TRADING_NAME", "TRADING_NAME", "LEGAL_NAME", "NAME")
        if ukprn and name:
            insts.setdefault(ukprn, {"name": nice(re.sub(r"\s+", " ", name))[:200],
                                     "website": url(col(r, "PROVURL", "WEBSITE", "URL"))})
    unis, skipped = {}, {"provider": 0, "mode": 0, "level": 0, "title": 0}
    for r in tables["KISCOURSE"]:
        ukprn = col(r, "PUBUKPRN", "UKPRN")
        inst = insts.get(ukprn) or insts.get(col(r, "UKPRN"))
        if not inst:
            skipped["provider"] += 1
            continue
        lname = inst["name"].lower()
        if not all_providers and "universit" not in lname and not any(k in lname for k in KNOWN):
            skipped["provider"] += 1
            continue
        if col(r, "KISMODE") == "2":                          # 1 = full-time, 2 = part-time, 3 = both
            skipped["mode"] += 1
            continue
        title = re.sub(r"\s+", " ", col(r, "TITLE")).strip()
        award = award_of(r)
        if not title:
            skipped["title"] += 1
            continue
        if NOT_DEGREE.search(title) or (award and (NOT_DEGREE.search(award) or not re.match(r"^(b|m|llb|ma\b)", award, re.I))):
            skipped["level"] += 1
            continue
        major = title
        if award and re.match(r"^m", award, re.I) and not re.match(r"^ma\b", award, re.I):
            major = f"{title} ({award.split(' (')[0]})"     # integrated master's, e.g. 'Physics (MPhys)'
        u = unis.setdefault(ukprn, {"code": ukprn, "name": inst["name"], "website": inst["website"], "programs": {}})
        u["programs"].setdefault(major[:120], (url(col(r, "CRSEURL")), url(col(r, "CRSECSTURL"))))
    return unis, skipped


def connect():
    import psycopg
    from server import DSN      # same database connection as the website
    return psycopg.connect(DSN)


def save(conn, unis):
    conn.execute("ALTER TABLE universities ADD COLUMN IF NOT EXISTS source VARCHAR(30)")
    conn.execute("ALTER TABLE universities ADD COLUMN IF NOT EXISTS external_id VARCHAR(60)")
    conn.execute("ALTER TABLE universities ADD COLUMN IF NOT EXISTS last_synced TIMESTAMPTZ")
    conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_universities_source ON universities (source, external_id)")
    conn.execute("ALTER TABLE programs ALTER COLUMN tuition_per_year DROP NOT NULL")
    conn.execute("ALTER TABLE programs ADD COLUMN IF NOT EXISTS fee_url VARCHAR(300)")
    conn.execute("ALTER TABLE programs ADD COLUMN IF NOT EXISTS course_url VARCHAR(300)")
    row = conn.execute("SELECT country_id FROM countries WHERE iso_code = 'GB'").fetchone()
    if not row:      # living cost: rough yearly estimate in USD, change it later in the database if you like
        conn.execute("INSERT INTO countries (name, iso_code, est_living_cost_year) VALUES ('United Kingdom', 'GB', 15000) "
                     "ON CONFLICT DO NOTHING")
        row = conn.execute("SELECT country_id FROM countries WHERE iso_code = 'GB'").fetchone()
    gb = row[0]
    existing = {}                       # universities that did not come from this import, by name key
    for uid, name, src in conn.execute(
            "SELECT university_id, name, source FROM universities WHERE country_id = %s", (gb,)).fetchall():
        if src != SOURCE:
            existing.setdefault(name_key(name), (uid, src))

    made = linked = programs = merged = renamed = 0
    for u in unis.values():
        hit = conn.execute("SELECT university_id, name FROM universities WHERE source = %s AND external_id = %s",
                           (SOURCE, u["code"])).fetchone()
        same = existing.get(name_key(u["name"]))
        if hit and same:
            # imported earlier as a second copy of a university you already had: move its courses there, drop the copy
            conn.execute("UPDATE programs p SET university_id = %s WHERE p.university_id = %s AND NOT EXISTS "
                         "(SELECT 1 FROM programs q WHERE q.university_id = %s AND q.major = p.major "
                         " AND q.degree_level = p.degree_level)", (same[0], hit[0], same[0]))
            conn.execute("DELETE FROM universities WHERE university_id = %s", (hit[0],))
            hit = None
            merged += 1
        if hit:
            uid = hit[0]
            if hit[1] != u["name"] and not conn.execute(
                    "SELECT 1 FROM universities WHERE name = %s AND country_id = %s", (u["name"], gb)).fetchone():
                conn.execute("UPDATE universities SET name = %s WHERE university_id = %s", (u["name"], uid))
                renamed += 1
            conn.execute("UPDATE universities SET website_url = COALESCE(website_url, %s), last_synced = now() "
                         "WHERE university_id = %s", (u["website"], uid))
        elif same:                                        # a university you already had
            uid, src = same
            if not src:
                conn.execute("UPDATE universities SET source = %s, external_id = %s, last_synced = now(), "
                             "website_url = COALESCE(website_url, %s) WHERE university_id = %s",
                             (SOURCE, u["code"], u["website"], uid))
            linked += 1
        else:
            uid = conn.execute(
                "INSERT INTO universities (name, country_id, website_url, admission_notes, source, external_id, last_synced) "
                "VALUES (%s, %s, %s, %s, %s, %s, now()) "
                "ON CONFLICT (name, country_id) DO UPDATE SET last_synced = now() RETURNING university_id",
                (u["name"], gb, u["website"], NOTE, SOURCE, u["code"])).fetchone()[0]
            made += 1
        for major, (course_url, fee_url) in u["programs"].items():
            conn.execute(
                "INSERT INTO programs (university_id, major, degree_level, tuition_per_year, course_url, fee_url) "
                "VALUES (%s, %s, 'Bachelor', NULL, %s, %s) "
                "ON CONFLICT (university_id, major, degree_level) DO UPDATE SET "
                "course_url = EXCLUDED.course_url, fee_url = EXCLUDED.fee_url",          # a fee typed in by hand is kept
                (uid, major, course_url, fee_url))
            programs += 1
    return made, linked, programs, merged, renamed


def main():
    ap = argparse.ArgumentParser(description="Import UK universities and undergraduate courses from Discover Uni (HESA).")
    ap.add_argument("--zip", help="the Discover Uni .zip downloaded from https://www.hesa.ac.uk/kisdata")
    ap.add_argument("--folder", help="or: the folder with the unzipped CSV files")
    ap.add_argument("--all-providers", action="store_true", help="also import colleges, not only universities")
    ap.add_argument("--dry-run", action="store_true", help="show what would be imported, change nothing")
    args = ap.parse_args()
    if not args.zip and not args.folder:
        ap.error("give --zip FILE.zip (download it from https://www.hesa.ac.uk/kisdata) or --folder FOLDER")

    tables = load_tables(args.zip, args.folder)
    unis, skipped = build(tables, args.all_providers)
    total = sum(len(u["programs"]) for u in unis.values())
    print(f"Read {len(tables['KISCOURSE']):,} courses from {len(tables['INSTITUTION']):,} providers. Skipped: "
          f"{skipped['provider']:,} not a university, {skipped['mode']:,} part-time only, "
          f"{skipped['level']:,} not a degree, {skipped['title']:,} without a title.")
    print(f"Ready to import {len(unis):,} universities with {total:,} courses (fee not listed, with fee page links).")
    if args.dry_run:
        print("\nColumns found in KISCOURSE.csv:", ", ".join(list(tables["KISCOURSE"][0].keys())[:40]))
        print("Columns found in INSTITUTION.csv:", ", ".join(list(tables["INSTITUTION"][0].keys())[:25]))
        for u in list(unis.values())[:4]:
            print(f"\n  {u['name']}  ({u['website'] or 'no website'})")
            for major, (c, f) in list(u["programs"].items())[:4]:
                print(f"     {major[:55]:55}  fees: {f or '-'}")
        print("\nDry run: nothing was changed. Run without --dry-run to import.")
        return
    with connect() as conn:
        made, linked, programs, merged, renamed = save(conn, unis)
    print(f"Done: {made} new universities, {linked} matched to universities you already had, "
          f"{programs:,} courses added or updated.")
    if merged or renamed:
        print(f"Tidied up: {merged} duplicate universities merged, {renamed} names fixed (e.g. 'X, the' -> 'The X').")
    print("Search for 'United Kingdom' on the website.")


if __name__ == "__main__":
    main()
