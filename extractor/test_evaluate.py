import unittest

from .evaluate import evaluate

KEY = {"segment": "AT7", "position": "140", "loop": ["0200", "0205"]}


def guide(*evidence, max_use=1):
    requirement = {"key": KEY, "usage": {"declared": "required"}, "max_use": max_use, "evidence": list(evidence)}
    return {"guide": {"id": "kbx-214"}, "requirements": [requirement]}


def cite(page, *fields):
    return {"page": page, "excerpt": "AT7 Shipment Status Details", "supports": list(fields)}


class CitedPagesTest(unittest.TestCase):
    def test_a_shared_page_is_enough(self):
        reference = guide(cite(6, "usage", "max_use"), cite(18, "usage", "max_use"))
        result = evaluate(guide(cite(18, "usage", "max_use")), reference)
        self.assertEqual(result["pages"], [2, 2])
        self.assertEqual(result["page_misses"], [])

    def test_another_page_is_a_miss(self):
        reference = guide(cite(18, "usage", "max_use"))
        result = evaluate(guide(cite(18, "usage"), cite(19, "max_use")), reference)
        self.assertEqual(result["pages"], [1, 2])
        self.assertEqual(result["page_misses"], [("0200/0205:AT7@140", "max_use", [19], [18])])

    def test_a_value_without_page_is_a_miss(self):
        reference = guide(cite(18, "usage", "max_use"))
        result = evaluate(guide(cite(18, "usage")), reference)
        self.assertEqual(result["page_misses"], [("0200/0205:AT7@140", "max_use", [], [18])])

    def test_a_field_the_reference_leaves_out_is_not_counted(self):
        reference = guide(cite(18, "usage"), max_use=0)
        result = evaluate(guide(cite(18, "usage"), max_use=0), reference)
        self.assertEqual(result["pages"], [1, 1])


if __name__ == "__main__":
    unittest.main()
