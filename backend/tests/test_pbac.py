import pytest
from app.pbac import allowed


@pytest.mark.parametrize(
    "action,facts,expected",
    [
        ("project.view", {"member": True}, True),
        ("project.view", {}, False),
        ("project.update", {"owner": True}, True),
        ("project.update", {"member": True}, False),
        ("project.delete", {"owner": True}, True),
        ("project.delete", {}, False),
        ("task.create", {"member": True}, True),
        ("task.create", {}, False),
        ("task.update", {"member": True, "creator": True}, True),
        ("task.update", {"member": True, "assignee": True}, True),
        ("task.update", {"creator": True}, False),
        ("task.update", {"member": True}, False),
        ("task.delete", {"owner": True, "todo": True}, True),
        ("task.delete", {"owner": True}, False),
        ("task.delete", {"todo": True}, False),
        ("task.complete", {"complete": True}, True),
        ("task.complete", {}, False),
        ("unknown", {}, False),
    ],
)
def test_policy(action, facts, expected):
    assert allowed(action, facts) == expected
