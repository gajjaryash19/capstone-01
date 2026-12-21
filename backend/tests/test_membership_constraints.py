"""Exercise membership invariants across independent PostgreSQL transactions."""
import pytest
from sqlalchemy.exc import IntegrityError

from backend.app.db.models import Workspace, WorkspaceMember
from backend.tests.test_backend_contract import backend_db

pytestmark = pytest.mark.integration


@pytest.mark.parametrize(("override", "state"), [
    ({}, "23505"),  # Duplicate email in this workspace
    ({"id": "first", "member_email": "second@example.org"}, "23505"),
    ({"workspace_id": "missing"}, "23503"),
    ({"member_email": None}, "23502"),
])
def test_membership_constraints_roll_back_role_and_isolate_cascade(backend_db, override, state):
    _, sessions = backend_db
    fields = dict(id="second", workspace_id="a", owner_id="one", member_email="team@example.org")
    with sessions() as db:
        db.add_all([Workspace(id="a", owner_id="one"), Workspace(id="b", owner_id="two")])
        db.flush()
        db.add(WorkspaceMember(**(fields | {"id": "first", "role": "viewer"})))
        db.add(WorkspaceMember(**(fields | {"id": "other", "workspace_id": "b", "owner_id": "two"})))
        db.commit()

    with sessions() as db:
        db.query(WorkspaceMember).filter_by(id="first").update({"role": "editor"})
        db.add(WorkspaceMember(**(fields | override)))
        with pytest.raises(IntegrityError) as exc:
            db.commit()
        assert exc.value.orig.pgcode == state
        db.rollback()
        assert db.get(WorkspaceMember, "first").role == "viewer"
        assert db.get(WorkspaceMember, "second") is None
        db.query(Workspace).filter_by(id="a").delete()
        db.commit()

    with sessions() as observer:
        assert observer.get(WorkspaceMember, "first") is None
        assert observer.get(WorkspaceMember, "other").workspace_id == "b"
