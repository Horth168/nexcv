r"""Logical backup of the NexCV database to a JSON-lines file (works for PostgreSQL and SQLite).
For production also enable your provider's automatic backups (Neon / Render Postgres point-in-time restore).
Usage (from backend/):  .venv\Scripts\python scripts\backup.py backups\nexcv-YYYYMMDD.jsonl"""
import json
import sys
from datetime import date, datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select  # noqa: E402

from app.database import Base, engine  # noqa: E402
from app import models  # noqa: E402,F401


def default(o):
    if isinstance(o, (datetime, date)):
        return o.isoformat()
    return str(o)


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else f"backups/nexcv-{date.today():%Y%m%d}.jsonl")
    out.parent.mkdir(parents=True, exist_ok=True)
    n = 0
    with engine.connect() as conn, out.open("w", encoding="utf-8") as f:
        for table in Base.metadata.sorted_tables:
            for row in conn.execute(select(table)):
                f.write(json.dumps({"table": table.name, "row": dict(row._mapping)}, default=default, ensure_ascii=False) + "\n")
                n += 1
    print(f"Backed up {n} rows to {out}")


if __name__ == "__main__":
    main()
