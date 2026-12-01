"""Add 10 fake contacts for the hosted demo.

Uses the app's own PersonStore, so rows look exactly like real saved contacts.
Needs DATABASE_URL and WORKSPACE_USER_ID in the environment. Run from backend/:

    .venv/bin/python scripts/seed_fake_contacts.py

Running it twice does not make duplicates: a contact with the same email is skipped.
"""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from coworker import db  # noqa: E402
from coworker.people import PersonStore  # noqa: E402

FAKE_CONTACTS = [
    ("Maya", "Chen", "Head of Talent", "Lumen Robotics", "maya.chen@lumenrobotics.example", "+1 415 555 0142"),
    ("Daniel", "Okafor", "Engineering Manager", "Brightpath Health", "daniel.okafor@brightpath.example", "+1 510 555 0187"),
    ("Sofia", "Martinez", "Founder & CEO", "Tidewater Analytics", "sofia@tidewater.example", "+1 650 555 0119"),
    ("Ethan", "Park", "Recruiting Lead", "Northwind Energy", "ethan.park@northwind.example", "+1 408 555 0163"),
    ("Priya", "Raman", "VP of Product", "Cobalt Learning", "priya.raman@cobalt.example", "+1 415 555 0175"),
    ("Lucas", "Bennett", "Senior Software Engineer", "Harbor Freightworks", "lucas.bennett@harbor.example", "+1 925 555 0128"),
    ("Aisha", "Rahman", "Partnerships Manager", "Greenline Transit", "aisha.rahman@greenline.example", "+1 510 555 0134"),
    ("Marco", "Rossi", "CTO", "Verde Agritech", "marco@verdeagri.example", "+1 707 555 0156"),
    ("Hannah", "Kim", "University Recruiter", "Pinecrest Systems", "hannah.kim@pinecrest.example", "+1 650 555 0191"),
    ("Jonah", "Weiss", "Investor Relations", "Summit Ridge Capital", "jonah.weiss@summitridge.example", "+1 415 555 0108"),
]


def main() -> int:
    for name in ("DATABASE_URL", "WORKSPACE_USER_ID"):
        if not os.environ.get(name, "").strip():
            print(f"Set {name} first.", file=sys.stderr)
            return 2

    store = PersonStore(tempfile.mkdtemp(prefix="seed-contacts-"))
    import psycopg

    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        existing = {
            str(row[0] or "").lower()
            for row in conn.execute(
                "SELECT email FROM people WHERE user_id = %s AND deleted_at IS NULL",
                (os.environ["WORKSPACE_USER_ID"].strip(),),
            )
        }

    added = 0
    for first, last, title, company, email, phone in FAKE_CONTACTS:
        if email.lower() in existing:
            print(f"skip  {first} {last} (already there)")
            continue
        person = store.keep_from_apollo(
            apollo_id=None,
            first_name=first,
            last_name_obfuscated=last,
            title=title,
            company=company,
        )
        store.apply_enrichment(
            person["person_id"],
            email=email,
            linkedin_url=f"https://www.linkedin.com/in/{first.lower()}-{last.lower()}-fake",
            phone=phone,
        )
        # New people start in the hidden "saved" lane. Contacts shows the board
        # lanes, so put each one on the board: most open, a few mid-conversation.
        lane = "in_conversation" if added in (1, 4, 7) else "open"
        store.set_sequence(
            person["person_id"],
            lane,
            actor="director",
            rationale_summary="Demo contact added by seed script",
        )
        added += 1
        print(f"added {first} {last}, {title} at {company} ({lane})")

    db.close_default()
    print(f"\nDone: {added} added.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
