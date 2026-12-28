import unittest

import numpy as np
import pandas as pd

from ml_utils import prepare_features, top_k_metrics


class FeaturePreparationTests(unittest.TestCase):
    def test_drops_duration_and_marks_never_contacted(self):
        features = prepare_features(
            pd.DataFrame({"duration": [40, 120], "pdays": [999, 12]})
        )
        self.assertNotIn("duration", features.columns)
        self.assertEqual(features["was_contacted_before"].tolist(), [0, 1])
        self.assertEqual(features["pdays"].tolist(), [0, 12])

    def test_top_capacity_uses_fraction_of_evaluated_population(self):
        result = top_k_metrics(
            pd.Series(["yes", "no", "yes", "no"]),
            np.array([0.9, 0.8, 0.7, 0.1]),
            fraction=0.5,
        )
        self.assertEqual(result["k"], 2)
        self.assertEqual(result["precision_at_top12_pct"], 0.5)
        self.assertEqual(result["lift_at_top12_pct"], 1.0)


if __name__ == "__main__":
    unittest.main()
