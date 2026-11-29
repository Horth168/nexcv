"""Alembic environment: the database URL always comes from app settings (DATABASE_URL / backend/.env)."""
from alembic import context

from app import models  # noqa: F401 - registers tables
from app.database import Base, engine

target_metadata = Base.metadata


def run_migrations_online() -> None:
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata,
                          render_as_batch=connection.dialect.name == "sqlite", compare_type=True)
        with context.begin_transaction():
            context.run_migrations()


run_migrations_online()
