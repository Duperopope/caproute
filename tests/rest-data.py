import importlib.util
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("build_rest", ROOT / "tools/build-rest.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class RestData(unittest.TestCase):
    def test_published_schema_and_capacity(self):
        data = json.loads((ROOT / "public/data/rest.json").read_text())
        self.assertIn("bison-fute.gouv.fr", data["source"])
        self.assertIn("Etalab 2.0", data["license"])
        self.assertGreater(len(data["parking"]), 500)
        self.assertEqual(len(data["parking"]) + sum(data["excluded"].values()), data["sourceRecords"])
        ids = set()
        for place in data["parking"]:
            self.assertNotIn(place["id"], ids)
            ids.add(place["id"])
            self.assertTrue(41 <= place["lat"] <= 52)
            self.assertTrue(-6 <= place["lon"] <= 10)
            self.assertGreater(place["capacity"], 0)
            self.assertEqual(place["capacity"], (place["freeCapacity"] or 0) + (place["paidCapacity"] or 0))
            self.assertTrue(place["name"])
            self.assertEqual(place["sourceUpdatedAt"], data["sourceUpdatedAt"])
            self.assertEqual(set(place), {"id", "lat", "lon", "name", "road", "city", "capacity",
                "freeCapacity", "paidCapacity", "detail", "url", "sourceUpdatedAt"})
        self.assertLess(min(p["lat"] for p in data["parking"]), 44)
        self.assertGreater(max(p["lat"] for p in data["parking"]), 50)
        self.assertLess(min(p["lon"] for p in data["parking"]), -1)
        self.assertGreater(max(p["lon"] for p in data["parking"]), 7)

    def test_ambiguous_coordinates_not_silently_converted(self):
        self.assertEqual(module.location("45.75, 4.85"), (45.75, 4.85))
        for value in ["46°01821,6°11771", "4.85,45.75", "", None, "NaN,4", "99,4"]:
            self.assertIsNone(module.location(value))

    def test_unknown_capacity_remains_unknown(self):
        for value in [None, "inconnue", "-1", "2.5"]:
            self.assertIsNone(module.capacity(value))
        self.assertEqual(module.capacity("0"), 0)
        self.assertEqual(module.capacity("35"), 35)


if __name__ == "__main__":
    unittest.main()
