import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock

from model_review import run
from unittest.mock import patch

ENDPOINTS = ("primary.invalid:8080", "backup.invalid:8080")


@patch("model_review.ENDPOINTS", ENDPOINTS)
class ReviewTest(unittest.TestCase):
    def test_failover_resume_and_independent_sample(self):
        with tempfile.TemporaryDirectory() as root:
            directory = Path(root)
            reply = {"choices": [{"message": {"content": "ok"}}]}
            send = Mock(side_effect=[TimeoutError(), (503, {}), (200, reply), (200, reply)])
            wait = Mock()
            def submit(sample):
                return run({"model": "test", "messages": []}, sample, directory, send, wait)
            first = submit("a")
            self.assertEqual(first, submit("a"))
            self.assertEqual(send.call_count, 3)
            self.assertEqual([c.args[0] for c in send.call_args_list], [*ENDPOINTS, ENDPOINTS[0]])
            self.assertEqual(len({c.args[2] for c in send.call_args_list}), 1)
            self.assertNotEqual(first, submit("b"))
            self.assertEqual(len(list(directory.glob("*.json"))), 2)
            self.assertEqual(wait.call_count, 2)

    def test_bad_request_is_terminal(self):
        with tempfile.TemporaryDirectory() as root:
            with self.assertRaisesRegex(ValueError, "401"):
                run({}, "a", Path(root), lambda *_: (401, {}), self.fail)
            self.assertFalse(list(Path(root).glob("*.json")))

    def test_image_encoder_pressure_only(self):
        busy = {"error": {"message": "the image could not be read: museglimmer: no device memory for the image encoder (412 MiB)"}}
        with tempfile.TemporaryDirectory() as root:
            send = Mock(side_effect=[(400, busy), (200, {"choices": ["ok"]})])
            wait = Mock()
            self.assertTrue(run({}, "a", Path(root), send, wait).exists())
            wait.assert_called_once()
            self.assertEqual([c.args[0] for c in send.call_args_list], list(ENDPOINTS))
            for reply in (None, {}, {"error": {"message": "the image could not be read"}}):
                with self.assertRaisesRegex(ValueError, "400"):
                    run({}, "b", Path(root), lambda *_: (400, reply), self.fail)
