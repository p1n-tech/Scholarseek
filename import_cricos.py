"""
ScholarSeek - import Australian universities and programs from CRICOS
=====================================================================
CRICOS is the Australian government's official register of every course that
international students may take in Australia, with the tuition fee of each course.
It is open data (Creative Commons Attribution) published on data.gov.au, no API key needed.

What is imported
  * only courses that are not expired
  * only Bachelor, Master and Doctoral degrees (no certificates or diplomas)
  * only universities (add --all-providers to also include colleges)
  * tuition: the course's Tuition Fee (AUD, whole course) is turned into a yearly
    amount using the course length in weeks, then converted to USD with --rate

Usage (in the project folder):
  python import_cricos.py --dry-run          # download, show what would be imported, change nothing
  python import_cricos.py                    # import
  python import_cricos.py --file cricos-courses.csv --institutions cricos-institutions.csv
                                             # use files you downloaded yourself from
                                             # https://data.gov.au/data/dataset/cricos
  python import_cricos.py --rate 0.65        # your own AUD -> USD rate

Safe to run again (for example every month, CRICOS is updated monthly): existing rows are
updated, never duplicated. Min GPA / IELTS values you typed in by hand are kept.
Source credit: Commonwealth Register of Institutions and Courses for Overseas Students (CRICOS),
Australian Government Department of Education, data.gov.au, CC BY.
"""
import argparse
import csv
import io
import os
import re
import sys
import urllib.error
import urllib.request

COURSES_URL = ("https://data.gov.au/data/dataset/e5ae7059-bfa8-4fa4-a5c0-c13cf3520193/resource/"
               "48cacf69-2082-415e-9595-f17d0c3a4af0/download/cricos-courses.csv")
INSTITUTIONS_URL = ("https://data.gov.au/data/dataset/e5ae7059-bfa8-4fa4-a5c0-c13cf3520193/resource/"
                    "7f6941f3-5327-4db7-b556-5f16d77f63c1/download/cricos-institutions.csv")
SOURCE = "cricos"
DEFAULT_RATE = 0.66          # 1 AUD in USD (December 2026). Change with --rate.
NOTE = ("Programs and tuition from CRICOS (Australian Government register of courses for international "
        "students). Tuition is converted from AUD and shown per year; confirm current fees on the "
        "university's website.")


def level_of(course_level):
    """CRICOS 'Course Level' -> Bachelor / Master / Doctorate, or None for everything else."""
    v = (course_level or "").strip().lower()
    if v.startswith("bachelor"):
        return "Bachelor"
    if v.startswith("master"):
        return "Master"
    if v.startswith("doctor"):
        return "Doctorate"
    return None


def money(text):
    """'$90,720.00' -> 90720.0 ; '' -> None"""
    t = re.sub(r"[^0-9.]", "", text or "")
    try:
        return float(t) if t else None
    except ValueError:
        return None


def field_name(foe):
    """'0201 - Computer Science' -> 'Computer Science'"""
    return re.sub(r"^\s*\d+\s*-\s*", "", foe or "").strip()


GENERIC = {"philosophy", "research", "philosophy (research)", "research (philosophy)"}


def major_of(row):
    """'Bachelor of Engineering (Robotics) (Honours)' -> 'Engineering (Robotics) (Honours)'.
    'Doctor of Philosophy' says nothing about the subject, so its field of education is used."""
    name = re.sub(r"\s+", " ", (row.get("Course Name") or "")).strip()
    rest = re.sub(r"^(?:the\s+)?(?:bachelor|master|masters|doctor|doctorate)(?:'s)?(?:\s+degree)?\s+(?:of|in)\s+",
                  "", name, flags=re.I).strip()
    field = field_name(row.get("Field of Education 1 Narrow Field")) or field_name(row.get("Field of Education 1 Broad Field"))
    if not rest or rest.lower() in GENERIC or rest.lower().startswith("philosophy") and not re.search(r"\(.+\)", rest):
        rest = field or rest or name
    return rest[:120]


def norm_name(name):
    n = name.lower().replace("&", "and")
    n = re.sub(r"\b(the|ltd|limited|pty|inc)\b", " ", n)
    return re.sub(r"[^a-z0-9]+", " ", n).strip()


def read_csv(path_or_url, label):
    if path_or_url.lower().startswith(("http://", "https://")):
        print(f"Downloading {label} ...", flush=True)
        req = urllib.request.Request(path_or_url, headers={"User-Agent": "ScholarSeek-import/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=180) as resp:
                raw = resp.read()
        except (urllib.error.URLError, OSError) as e:
            sys.exit(f"Could not download {label}: {e}\n"
                     f"Download it in your browser from https://data.gov.au/data/dataset/cricos "
                     f"and run again with --file / --institutions.")
    else:
        if not os.path.exists(path_or_url):
            sys.exit(f"File not found: {path_or_url}")
        with open(path_or_url, "rb") as f:
            raw = f.read()
    text = raw.decode("utf-8-sig", "replace")
    return list(csv.DictReader(io.StringIO(text)))


def pick(row, *words):
    """Value of the first column whose name contains all the given words (columns may be renamed slightly)."""
    for k, v in row.items():
        if k and all(w in k.lower() for w in words):
            return (v or "").strip()
    return ""


def build(courses, institutions, rate, all_providers):
    sites = {}
    for r in institutions:
        code = pick(r, "provider", "code")
        site = pick(r, "website")
        if code and site:
            if not site.lower().startswith(("http://", "https://")):
                site = "https://" + site
            sites[code] = site[:300]

    unis, skipped = {}, {"expired": 0, "level": 0, "provider": 0, "fee": 0}
    for r in courses:
        if (r.get("Expired") or "").strip().lower() == "yes":
            skipped["expired"] += 1
            continue
        level = level_of(r.get("Course Level"))
        if not level:
            skipped["level"] += 1
            continue
        inst = re.sub(r"\s+", " ", r.get("Institution Name") or "").strip()
        code = (r.get("CRICOS Provider Code") or "").strip()
        if not inst or not code or (not all_providers and "universit" not in inst.lower()):
            skipped["provider"] += 1
            continue
        fee, weeks = money(r.get("Tuition Fee")), money(r.get("Duration (Weeks)"))
        if not fee or not weeks or weeks < 10:
            skipped["fee"] += 1
            continue
        per_year_usd = round(fee / (weeks / 52.0) * rate, 2)
        u = unis.setdefault(code, {"code": code, "name": inst[:200], "website": sites.get(code), "programs": {}})
        key = (major_of(r), level)
        if key not in u["programs"] or per_year_usd < u["programs"][key]:      # same course at several campuses
            u["programs"][key] = per_year_usd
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
    row = conn.execute("SELECT country_id FROM countries WHERE iso_code = 'AU'").fetchone()
    if not row:      # living cost: rough yearly estimate in USD, change it later in the database if you like
        conn.execute("INSERT INTO countries (name, iso_code, est_living_cost_year) VALUES ('Australia', 'AU', 21000) "
                     "ON CONFLICT DO NOTHING")
        row = conn.execute("SELECT country_id FROM countries WHERE iso_code = 'AU'").fetchone()
    au = row[0]
    existing = {}
    for uid, name, src, ext in conn.execute(
            "SELECT university_id, name, source, external_id FROM universities WHERE country_id = %s", (au,)).fetchall():
        existing[norm_name(name)] = (uid, src, ext)

    made = linked = programs = 0
    for u in unis.values():
        hit = conn.execute("SELECT university_id FROM universities WHERE source = %s AND external_id = %s",
                           (SOURCE, u["code"])).fetchone()
        if hit:
            uid = hit[0]
            conn.execute("UPDATE universities SET website_url = COALESCE(website_url, %s), last_synced = now() "
                         "WHERE university_id = %s", (u["website"], uid))
        elif norm_name(u["name"]) in existing:             # a university you already had (e.g. from the seed data)
            uid, src, ext = existing[norm_name(u["name"])]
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
                (u["name"], au, u["website"], NOTE, SOURCE, u["code"])).fetchone()[0]
            made += 1
        for (major, level), tuition in u["programs"].items():
            conn.execute(
                "INSERT INTO programs (university_id, major, degree_level, tuition_per_year) VALUES (%s, %s, %s, %s) "
                "ON CONFLICT (university_id, major, degree_level) DO UPDATE SET tuition_per_year = EXCLUDED.tuition_per_year",
                (uid, major, level, tuition))
            programs += 1
    return made, linked, programs


def main():
    ap = argparse.ArgumentParser(description="Import Australian universities and programs from CRICOS (data.gov.au).")
    ap.add_argument("--file", default=COURSES_URL, help="CRICOS Courses CSV (path or URL)")
    ap.add_argument("--institutions", default=INSTITUTIONS_URL, help="CRICOS Institutions CSV (path or URL), for websites")
    ap.add_argument("--rate", type=float, default=DEFAULT_RATE, help="1 AUD in USD (default %.2f)" % DEFAULT_RATE)
    ap.add_argument("--all-providers", action="store_true", help="also import colleges, not only universities")
    ap.add_argument("--dry-run", action="store_true", help="show what would be imported, change nothing")
    args = ap.parse_args()

    courses = read_csv(args.file, "CRICOS courses")
    need = {"Institution Name", "CRICOS Provider Code", "Course Name", "Course Level", "Duration (Weeks)", "Tuition Fee"}
    missing = need - set(courses[0].keys() if courses else [])
    if missing:
        sys.exit("This does not look like the CRICOS Courses file. Missing columns: " + ", ".join(sorted(missing)))
    try:
        institutions = read_csv(args.institutions, "CRICOS institutions") if args.institutions else []
    except SystemExit as e:
        print(f"  (no websites: {e})")
        institutions = []

    unis, skipped = build(courses, institutions, args.rate, args.all_providers)
    total = sum(len(u["programs"]) for u in unis.values())
    print(f"Read {len(courses):,} CRICOS courses. Skipped: {skipped['expired']:,} expired, "
          f"{skipped['level']:,} not a degree, {skipped['provider']:,} not a university, {skipped['fee']:,} without fee/length.")
    print(f"Ready to import {len(unis):,} universities with {total:,} programs (1 AUD = {args.rate} USD).")
    if args.dry_run:
        for u in list(unis.values())[:5]:
            print(f"\n  {u['name']}  ({u['website'] or 'no website'})")
            for (major, level), t in list(u["programs"].items())[:4]:
                print(f"     {level:9}  {major[:60]:60}  ${t:,.0f}/yr")
        print("\nDry run: nothing was changed. Run without --dry-run to import.")
        return

    with connect() as conn:
        made, linked, programs = save(conn, unis)
    print(f"Done: {made} new universities, {linked} matched to universities you already had, "
          f"{programs:,} programs added or updated. Restart is not needed; search again on the website.")


if __name__ == "__main__":
    main()
