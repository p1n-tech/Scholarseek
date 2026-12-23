"""
Loads scholarships and study opportunities from opportunities.csv into the database.

Usage:  python import_opportunities.py
Safe to run again: rows are matched by name and updated, never duplicated.
Columns: name, provider, program_type (degree / exchange / credit_transfer / double_degree),
is_funded (true / false), levels (Bachelor|Master|Doctorate), destination_country (or Multiple),
eligible_nationalities (empty = open to everyone), coverage, description, website_url.
"""
import csv
import sys

import psycopg

from server import DSN, ensure_profile_schema

TYPES = {"degree", "exchange", "credit_transfer", "double_degree"}
LEVELS = {"Bachelor", "Master", "Doctorate"}


def split(value):
    return [x.strip() for x in (value or "").split("|") if x.strip()]


def main(path="opportunities.csv"):
    ensure_profile_schema()
    with open(path, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    saved = 0
    with psycopg.connect(DSN) as conn:
        for n, r in enumerate(rows, start=2):
            levels = split(r["levels"])
            if r["program_type"] not in TYPES or not levels or not set(levels) <= LEVELS or not r["name"].strip():
                sys.exit(f"Row {n}: invalid name, program_type or levels.")
            conn.execute(
                "INSERT INTO opportunities (name, provider, program_type, is_funded, levels, destination_country, "
                " eligible_nationalities, coverage, description, website_url) "
                "VALUES (%s, %s, %s, %s, %s::text[], %s, %s::text[], %s, %s, %s) "
                "ON CONFLICT (name) DO UPDATE SET provider = EXCLUDED.provider, program_type = EXCLUDED.program_type, "
                " is_funded = EXCLUDED.is_funded, "
                " levels = EXCLUDED.levels, destination_country = EXCLUDED.destination_country, "
                " eligible_nationalities = EXCLUDED.eligible_nationalities, coverage = EXCLUDED.coverage, "
                " description = EXCLUDED.description, website_url = EXCLUDED.website_url",
                (r["name"].strip(), r["provider"], r["program_type"], r["is_funded"].strip().lower() != "false", levels, r["destination_country"],
                 split(r["eligible_nationalities"]), r["coverage"], r["description"], r["website_url"]),
            )
            saved += 1
    print(f"Done. Saved/updated {saved} opportunities.")


if __name__ == "__main__":
    main(*sys.argv[1:2])
