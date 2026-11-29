r"""Create or promote an admin account.   Usage (from backend/):
    .venv\Scripts\python scripts\create_admin.py admin@yourdomain.com
You will be asked for a password (not echoed). Existing users are promoted to admin."""
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import SessionLocal  # noqa: E402
from app.models import Role, User  # noqa: E402
from app.security import hash_password  # noqa: E402
from app.services.audit import log  # noqa: E402


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit("Usage: python scripts/create_admin.py EMAIL")
    email = sys.argv[1].strip().lower()
    db = SessionLocal()
    user = db.query(User).filter(User.email == email).first()
    if user is None:
        pw = getpass.getpass("New admin password (min 12 chars): ")
        if len(pw) < 12:
            sys.exit("Password too short")
        user = User(email=email, email_verified=True, password_hash=hash_password(pw), display_name="Admin", role=Role.admin)
        db.add(user)
        db.flush()
        print("Admin created:", email)
    else:
        user.role = Role.admin
        print("User promoted to admin:", email)
    log(db, "admin.create", target_type="user", target_id=user.id, detail={"via": "cli"})
    db.commit()


if __name__ == "__main__":
    main()
