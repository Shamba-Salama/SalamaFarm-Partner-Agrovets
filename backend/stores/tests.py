from django.urls import reverse
from rest_framework.test import APITestCase

from accounts.models import VendorUser

from .models import AgrovetStore


class StorePaymentDetailsTests(APITestCase):
    def setUp(self):
        self.vendor = VendorUser.objects.create_user(
            email="pay@example.com",
            password="test-password",
        )
        self.store = AgrovetStore.objects.create(
            owner=self.vendor,
            name="Pay Agrovet",
            town="Nakuru",
            county="Nakuru",
            attendant_phone="+254700000000",
        )
        self.client.force_authenticate(user=self.vendor)
        self.url = reverse("store-detail")

    def test_vendor_sets_paybill_details(self):
        response = self.client.patch(
            self.url,
            {
                "payment_method": "paybill",
                "paybill_number": "522522",
                "paybill_account": "PAYAGRO",
                "payment_account_name": "Pay Agrovet Ltd",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.data)
        details = response.data["payment_details"]
        self.assertEqual(details["method"], "paybill")
        self.assertEqual(details["paybill_number"], "522522")
        self.assertEqual(details["account_number"], "PAYAGRO")
        self.assertEqual(details["account_name"], "Pay Agrovet Ltd")
        self.assertEqual(details["till_number"], "")
        self.assertTrue(details["configured"])

    def test_paybill_requires_number_and_account(self):
        response = self.client.patch(self.url, {"payment_method": "paybill"}, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertIn("paybill_number", response.data)
        self.assertIn("paybill_account", response.data)

    def test_rejects_non_numeric_till(self):
        response = self.client.patch(self.url, {"till": "12ab"}, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertIn("till", response.data)

    def test_send_money_requires_valid_phone(self):
        bad = self.client.patch(
            self.url, {"payment_method": "send_money", "mpesa_phone": "12345"}, format="json"
        )
        good = self.client.patch(
            self.url, {"payment_method": "send_money", "mpesa_phone": "0712 345 678"}, format="json"
        )

        self.assertEqual(bad.status_code, 400)
        self.assertEqual(good.status_code, 200, good.data)
        self.assertEqual(good.data["payment_details"]["phone_number"], "0712345678")

    def test_unrelated_patch_ignores_missing_payment_details(self):
        response = self.client.patch(self.url, {"open": False}, format="json")

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["payment_details"]["configured"])
