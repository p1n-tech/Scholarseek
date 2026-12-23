"""
ScholarSeek - automatic university data import
==============================================
Pulls universities, their programs (fields of study) and tuition from the
official U.S. Department of Education "College Scorecard" API and stores them
in your PostgreSQL database. The website reads straight from the database, so
imported universities show up in student searches immediately.

Setup (one time):
  1. Get a free API key: https://api.data.gov/signup/   (it is emailed to you)
  2. In the terminal:    set SCORECARD_API_KEY=your_key_here

Usage:
  python sync_universities.py --dry-run             # show what the API returns, change nothing
  python sync_universities.py                       # import the first 100 schools
  python sync_universities.py --state CA,NY,TX      # only these US states
  python sync_universities.py --limit 0             # import everything (about 2,000+ schools)

Safe to run again and again: existing rows are updated, never duplicated, and
data that is not imported by this script (reviews, users, manual min GPA /
IELTS values, your own universities) is left alone.
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

import psycopg

from server import DSN  # reuse the same database connection string as the website

API_URL = "https://api.data.gov/ed/collegescorecard/v1/schools"
SOURCE = "scorecard"
PAGE_SIZE = 100  # maximum allowed by the API

# Scorecard credential levels -> the wording used in the programs table
LEVELS = {3: "Bachelor", 5: "Master", 6: "Doctorate"}

FIELDS = ",".join([
    "id",
    "school.name",
    "school.city",
    "school.state",
    "school.school_url",
    "latest.cost.tuition.out_of_state",
    "latest.admissions.admission_rate.overall",
    "latest.programs.cip_4_digit",
])


def get(record, dotted):
    """Read 'a.b.c' from nested JSON, or from a flat dict with dotted keys."""
    if not isinstance(record, dict):
        return None
    if dotted in record:
        return record[dotted]
    cur = record
    for part in dotted.split("."):
        if not isinstance(cur, dict) or part not in cur:
            return None
        cur = cur[part]
    return cur


def fetch_page(api_key, page, per_page, states):
    params = {
        "api_key": api_key,
        "fields": FIELDS,
        "school.degrees_awarded.predominant": "3,4",  # mainly bachelor's / graduate schools
        "keys_nested": "true",
        "all_programs_nested": "true",
        "page": page,
        "per_page": per_page,
    }
    if states:
        params["school.state"] = ",".join(states)
    url = API_URL + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "ScholarSeek-sync/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
            return json.load(resp)
    except urllib.error.HTTPError as e:  # never print the URL: it contains the key
        body = e.read().decode("utf-8", "replace")[:300]
        hints = {
            400: "A field name was rejected. Run with --dry-run and send me this message.",
            401: "The API key is missing or invalid.",
            403: "The API key is missing or invalid.",
            429: "Rate limit reached (1,000 requests/hour). Try again later.",
        }
        sys.exit(f"API error {e.code}: {hints.get(e.code, '')}\n{body}")
    except urllib.error.URLError as e:
        sys.exit(f"Cannot reach the API: {e.reason}")


def clean_school(r):
    """Turn one API record into a dict of what we store, or None to skip it."""
    name = (get(r, "school.name") or "").strip()
    tuition = get(r, "latest.cost.tuition.out_of_state")
    if not name or r.get("id") is None or tuition is None:
        return None  # no usable name / no tuition figure -> cannot be budget-searched

    city, state = get(r, "school.city"), get(r, "school.state")
    url = (get(r, "school.school_url") or "").strip()
    if url and not url.lower().startswith(("http://", "https://")):
        url = "https://" + url

    programs, seen = [], set()
    for p in get(r, "latest.programs.cip_4_digit") or []:
        try:
            level = LEVELS.get(int(get(p, "credential.level")))
        except (TypeError, ValueError):
            continue
        title = (p.get("title") or "").strip().rstrip(".")
        if not level or not title or (title, level) in seen:
            continue
        seen.add((title, level))
        programs.append((title[:120], level))
    if not programs:
        return None

    notes = "Source: U.S. Department of Education College Scorecard."
    rate = get(r, "latest.admissions.admission_rate.overall")
    if isinstance(rate, (int, float)):
        notes = f"Admission rate: {rate * 100:.0f}%. " + notes

    return {
        "external_id": str(r["id"]),
        "name": name[:200],
        "city": ", ".join(x for x in (city, state) if x)[:100] or None,
        "website": url[:300] or None,
        "notes": notes,
        "tuition": round(float(tuition), 2),
        "programs": programs,
    }


def ensure_schema(conn):
    """Idempotent: adds the tracking columns this importer needs."""
    conn.execute("ALTER TABLE universities ADD COLUMN IF NOT EXISTS source VARCHAR(30)")
    conn.execute("ALTER TABLE universities ADD COLUMN IF NOT EXISTS external_id VARCHAR(60)")
    conn.execute("ALTER TABLE universities ADD COLUMN IF NOT EXISTS last_synced TIMESTAMPTZ")
    conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_universities_source "
                 "ON universities (source, external_id)")


def us_country_id(conn):
    # Living cost is NOT from the API: it is a rough yearly estimate for the country.
    conn.execute("INSERT INTO countries (name, iso_code, est_living_cost_year) "
                 "VALUES ('United States', 'US', 15000) ON CONFLICT DO NOTHING")
    return conn.execute("SELECT country_id FROM countries WHERE iso_code = 'US'").fetchone()[0]


def save_school(conn, country_id, s):
    uid = conn.execute(
        "INSERT INTO universities (name, country_id, city, website_url, admission_notes, "
        "                          source, external_id, last_synced) "
        "VALUES (%s, %s, %s, %s, %s, %s, %s, now()) "
        "ON CONFLICT (source, external_id) DO UPDATE SET "
        "  name = EXCLUDED.name, city = EXCLUDED.city, website_url = EXCLUDED.website_url, "
        "  admission_notes = EXCLUDED.admission_notes, last_synced = now() "
        "RETURNING university_id",
        (s["name"], country_id, s["city"], s["website"], s["notes"], SOURCE, s["external_id"]),
    ).fetchone()[0]
    # min_gpa / min_ielts are not touched, so values entered by hand survive re-syncs
    conn.cursor().executemany(
        "INSERT INTO programs (university_id, major, degree_level, tuition_per_year) "
        "VALUES (%s, %s, %s, %s) "
        "ON CONFLICT (university_id, major, degree_level) DO UPDATE SET "
        "  tuition_per_year = EXCLUDED.tuition_per_year",
        [(uid, major, level, s["tuition"]) for major, level in s["programs"]],
    )


def main():
    ap = argparse.ArgumentParser(description="Import universities from the College Scorecard API.")
    ap.add_argument("--limit", type=int, default=100, help="max schools to read (0 = all)")
    ap.add_argument("--state", default="", help="comma-separated US states, e.g. CA,NY")
    ap.add_argument("--dry-run", action="store_true", help="print one raw record, change nothing")
    args = ap.parse_args()

    api_key = os.environ.get("SCORECARD_API_KEY", "").strip()
    if not api_key:
        sys.exit("SCORECARD_API_KEY is not set.\n"
                 "Get a free key at https://api.data.gov/signup/ then run:\n"
                 "  set SCORECARD_API_KEY=your_key_here")
    states = [x.strip().upper() for x in args.state.split(",") if x.strip()]

    if args.dry_run:
        data = fetch_page(api_key, 0, 1, states)
        results = data.get("results", [])
        print("Total schools matching:", data.get("metadata", {}).get("total"))
        if results:
            print(json.dumps(results[0], indent=2)[:3000])
            print("\nParsed as:", clean_school(results[0]))
        return

    schools, page, read = [], 0, 0
    while True:
        per_page = PAGE_SIZE if args.limit == 0 else min(PAGE_SIZE, args.limit - read)
        if per_page <= 0:
            break
        results = fetch_page(api_key, page, per_page, states).get("results", [])
        if not results:
            break
        read += len(results)
        schools += [s for s in map(clean_school, results) if s]
        print(f"  read {read} schools...", flush=True)
        page += 1
        time.sleep(0.3)  # be polite to the API

    saved = skipped = 0
    with psycopg.connect(DSN) as conn:
        ensure_schema(conn)
        country_id = us_country_id(conn)
        for s in schools:
            try:
                with conn.transaction():  # one school failing never loses the others
                    save_school(conn, country_id, s)
                saved += 1
            except psycopg.errors.UniqueViolation:
                skipped += 1  # a university with that name already exists from another source
                print("  skipped (name already exists):", s["name"])
    print(f"Done. Saved/updated {saved} universities, skipped {skipped}, "
          f"ignored {read - len(schools)} without tuition or programs.")


if __name__ == "__main__":
    main()
