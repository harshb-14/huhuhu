"""Offer rules (pure). Run: .venv/bin/python -m unittest tests.test_offers"""
import os
import unittest

os.environ.setdefault("CLERK_SECRET_KEY", "test")
from huhu.services import offers as o  # noqa: E402

ME = {"user_id": "u1", "email": "me@x.in"}
NOW = "2026-12-17T00:00:00+00:00"


class Block(unittest.TestCase):
    def test_plain_coupon_open_to_all(self):
        self.assertEqual(o.coupon_block({"code": "X"}, member=ME), "")
        self.assertEqual(o.coupon_block({"code": "X"}, member=None), "")

    def test_first_order_only(self):
        c = {"first_order_only": True}
        self.assertEqual(o.coupon_block(c, member=ME, paid_orders=0), "")
        self.assertIn("first orders", o.coupon_block(c, member=ME, paid_orders=1))
        self.assertEqual(o.coupon_block(c, member=None, paid_orders=5), "")  # signed out: decided later

    def test_welcome_code_defaults_to_first_order(self):
        c = o.with_defaults({"code": "WELCOME100"}, "WELCOME100")
        self.assertIn("first orders", o.coupon_block(c, member=ME, paid_orders=2))
        self.assertNotIn("first_order_only", o.with_defaults({"code": "OTHER"}, "WELCOME100"))

    def test_referral_and_student_requirements(self):
        self.assertIn("invite link", o.coupon_block({"requires": "referral"}, member=ME, ref_ok=False))
        self.assertEqual(o.coupon_block({"requires": "referral"}, member=ME, ref_ok=True), "")
        self.assertIn("student", o.coupon_block({"requires": "student"}, member=ME, student_ok=False))
        self.assertEqual(o.coupon_block({"requires": "student"}, member=ME, student_ok=True), "")

    def test_owner_expiry_and_single_use(self):
        c = {"owner_user_id": "u1", "max_uses": 1, "uses": 0, "expires_at": "2027-01-01"}
        self.assertEqual(o.coupon_block(c, member=ME, now=NOW), "")
        self.assertIn("belongs", o.coupon_block(c, member={"user_id": "u2"}, now=NOW))
        self.assertIn("Sign in", o.coupon_block(c, member=None, now=NOW))
        self.assertIn("already been used", o.coupon_block({**c, "uses": 1}, member=ME, now=NOW))
        self.assertIn("expired", o.coupon_block({**c, "expires_at": "2026-01-01"}, member=ME, now=NOW))


class Student(unittest.TestCase):
    def test_college_domains(self):
        for ok in ("a@iitb.ac.in", "b@mit.edu", "c@college.edu.in", "D@X.AC.IN"):
            self.assertTrue(o.college_email_ok(ok), ok)
        for bad in ("a@gmail.com", "a@ac.in.evil.com", "a@fakeedu.com", "", "no-at-sign", "a b@x.ac.in"):
            self.assertFalse(o.college_email_ok(bad), bad)

    def test_extra_domains_env(self):
        os.environ["STUDENT_EXTRA_DOMAINS"] = "mycollege.org"
        try:
            self.assertTrue(o.college_email_ok("x@mycollege.org"))
            self.assertFalse(o.college_email_ok("x@other.org"))
        finally:
            os.environ.pop("STUDENT_EXTRA_DOMAINS")

    def test_active_window_and_code_hash(self):
        self.assertTrue(o.student_active({"student": {"verified_at": "a", "expires_at": "2027-01-01"}}, NOW))
        self.assertFalse(o.student_active({"student": {"verified_at": "a", "expires_at": "2026-01-01"}}, NOW))
        self.assertFalse(o.student_active({}, NOW))
        self.assertEqual(o.hash_code("123456", "u1"), o.hash_code("123456", "u1"))
        self.assertNotEqual(o.hash_code("123456", "u1"), o.hash_code("123456", "u2"))


class Referral(unittest.TestCase):
    def test_codes(self):
        c = o.new_code("HU", 6)
        self.assertEqual(len(c), 8)
        self.assertTrue(set(c[2:]) <= set(o.REF_ALPHABET))
        self.assertEqual(o.normalise_ref(" hu-ab12 cd "), "HUAB12CD")
        self.assertEqual(o.normalise_ref(None), "")

    def test_personal_code(self):
        c = o.personal_code("Harsh Bhardwaj")
        self.assertTrue(c.startswith("HARSH") and len(c) == 10 and set(c[5:]) <= set(o.REF_ALPHABET), c)
        self.assertTrue(o.personal_code("Zoë").startswith("ZOE"))
        self.assertTrue(o.personal_code("").startswith("HU"))
        self.assertTrue(o.personal_code("A").startswith("HU"))
        self.assertTrue(o.personal_code("Priyadarshini Kumar").startswith("PRIYADAR"))
        self.assertNotEqual(o.personal_code("Asha"), o.personal_code("Asha"))
        self.assertEqual(o.normalise_ref(c), c)

    def test_self_referral(self):
        ref = {"user_id": "r", "email": "r@x.in"}
        self.assertTrue(o.same_person(ref, {"user_id": "r"}, "", set()))
        self.assertTrue(o.same_person(ref, {"user_id": "f", "email": "R@x.in"}, "", set()))
        self.assertTrue(o.same_person(ref, {"user_id": "f", "email": "f@x.in"}, "9876543210", {"9876543210"}))
        self.assertFalse(o.same_person(ref, {"user_id": "f", "email": "f@x.in"}, "9111111111", {"9876543210"}))


if __name__ == "__main__":
    unittest.main()
