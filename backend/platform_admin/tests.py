from decimal import Decimal

from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import VendorUser
from catalog.models import Product, ProductClick
from crm.models import Customer, CustomerOrder, OrderItem
from stores.models import AgrovetStore


class PlatformAdminApiTests(APITestCase):
    def setUp(self):
        self.staff = VendorUser.objects.create_user(
            email="staff@salamafarm.test", password="pw-123456", is_staff=True
        )
        self.vendor_a = VendorUser.objects.create_user(email="a@test.com", password="pw-123456")
        self.vendor_b = VendorUser.objects.create_user(email="b@test.com", password="pw-123456")
        self.store_a = AgrovetStore.objects.create(
            owner=self.vendor_a, name="Alpha Agro", town="Nakuru", county="Nakuru",
            till="123456", attendant_phone="+254700000001",
        )
        self.store_b = AgrovetStore.objects.create(
            owner=self.vendor_b, name="Beta Agro", town="Thika", county="Kiambu",
            attendant_phone="+254700000002", open=False,
        )
        self.seeds = self._product(self.store_a, "Maize seeds")
        self.dap = self._product(self.store_a, "DAP")
        self.hidden = self._product(self.store_a, "Old stock", status=Product.Status.DRAFT)
        self.vaccine = self._product(self.store_b, "Vaccine")

        for _ in range(3):
            ProductClick.objects.create(product=self.seeds, store=self.store_a)
        ProductClick.objects.create(product=self.dap, store=self.store_a)
        ProductClick.objects.create(product=self.vaccine, store=self.store_b)

        customer = Customer.objects.create(store=self.store_a, name="Wanjiru", phone="0711000000")
        self.paid = self._order(customer, "500.00", paid=True, items=[(self.seeds, 2), (self.dap, 1)])
        self.unpaid = self._order(customer, "300.00", paid=False, items=[(self.dap, 1)])
        # Offline orders must not count as mobile purchases.
        self._order(customer, "999.00", paid=True, channel=CustomerOrder.Channel.OFFLINE_SMS)

    def _product(self, store, name, status=Product.Status.PUBLISHED):
        return Product.objects.create(
            store=store, name=name, category=Product.Category.SEEDS,
            price="100.00", stock=5, status=status,
        )

    def _order(self, customer, amount, *, paid, items=(), channel=CustomerOrder.Channel.IN_APP):
        order = CustomerOrder.objects.create(
            store=customer.store, customer=customer, channel=channel,
            order_type=CustomerOrder.OrderType.COUNTER_PICKUP,
            pickup=CustomerOrder.Pickup.AWAITING_PICKUP, amount=amount,
            paid_at=timezone.now() if paid else None, mpesa_code="QAB12CD" if paid else "",
        )
        for product, qty in items:
            OrderItem.objects.create(order=order, product=product, qty=qty, price=product.price)
        return order

    def test_requires_staff(self):
        urls = [
            reverse("admin-overview"),
            reverse("admin-store-list"),
            reverse("admin-store-detail", args=[self.store_a.id]),
            reverse("admin-product-list"),
            reverse("admin-order-list"),
        ]
        for url in urls:
            self.assertEqual(self.client.get(url).status_code, 401, url)
        self.client.force_authenticate(self.vendor_a)
        for url in urls:
            self.assertEqual(self.client.get(url).status_code, 403, url)

    def test_me_reports_staff_flag(self):
        self.client.force_authenticate(self.staff)
        self.assertTrue(self.client.get("/api/v1/auth/me/").data["is_staff"])

    def test_overview_totals(self):
        self.client.force_authenticate(self.staff)
        data = self.client.get(reverse("admin-overview")).data

        self.assertEqual(data["vendors"], 2)
        self.assertEqual(data["stores"]["total"], 2)
        self.assertEqual(data["stores"]["open"], 1)
        self.assertEqual(data["stores"]["payment_configured"], 1)
        self.assertEqual(data["products"]["total"], 4)
        # Hidden product and closed store's product are not live.
        self.assertEqual(data["products"]["live"], 2)
        self.assertEqual(data["clicks"]["total"], 5)
        self.assertEqual(data["orders"]["total"], 2)
        self.assertEqual(data["orders"]["paid"], 1)
        self.assertEqual(data["orders"]["unpaid"], 1)
        self.assertEqual(Decimal(data["orders"]["paid_revenue"]), Decimal("500.00"))
        self.assertEqual(len(data["daily"]), 30)
        self.assertEqual(data["daily"][-1]["clicks"], 5)
        self.assertEqual(data["daily"][-1]["orders"], 2)

    def test_store_list_counts_do_not_multiply_across_joins(self):
        self.client.force_authenticate(self.staff)
        res = self.client.get(reverse("admin-store-list"), {"ordering": "clicks"})

        self.assertEqual(res.status_code, 200)
        alpha = res.data["results"][0]
        self.assertEqual(alpha["name"], "Alpha Agro")
        self.assertEqual(alpha["owner_email"], "a@test.com")
        self.assertEqual(alpha["product_count"], 3)
        self.assertEqual(alpha["live_product_count"], 2)
        self.assertEqual(alpha["click_count"], 4)
        self.assertEqual(alpha["order_count"], 2)
        self.assertEqual(alpha["paid_order_count"], 1)
        self.assertEqual(Decimal(alpha["paid_revenue"]), Decimal("500.00"))
        self.assertTrue(alpha["payment_details"]["configured"])
        self.assertFalse(res.data["results"][1]["payment_details"]["configured"])

    def test_store_list_filters(self):
        self.client.force_authenticate(self.staff)
        by_search = self.client.get(reverse("admin-store-list"), {"search": "b@test"})
        closed = self.client.get(reverse("admin-store-list"), {"open": "false"})

        self.assertEqual([s["name"] for s in by_search.data["results"]], ["Beta Agro"])
        self.assertEqual([s["name"] for s in closed.data["results"]], ["Beta Agro"])

    def test_store_detail(self):
        self.client.force_authenticate(self.staff)
        data = self.client.get(reverse("admin-store-detail", args=[self.store_a.id])).data

        self.assertEqual(data["top_products"][0]["name"], "Maize seeds")
        self.assertEqual(data["top_products"][0]["click_count"], 3)
        self.assertEqual(len(data["recent_orders"]), 2)  # offline order excluded

    def test_products_sorted_by_clicks_with_visibility(self):
        self.client.force_authenticate(self.staff)
        res = self.client.get(reverse("admin-product-list"))

        rows = res.data["results"]
        self.assertEqual(rows[0]["name"], "Maize seeds")
        self.assertEqual(rows[0]["click_count"], 3)
        by_name = {r["name"]: r for r in rows}
        self.assertTrue(by_name["DAP"]["visible_in_app"])
        self.assertFalse(by_name["Old stock"]["visible_in_app"])
        self.assertFalse(by_name["Vaccine"]["visible_in_app"])  # store closed

        filtered = self.client.get(
            reverse("admin-product-list"), {"store": self.store_b.id}
        )
        self.assertEqual([r["name"] for r in filtered.data["results"]], ["Vaccine"])

    def test_orders_are_in_app_only_with_summary(self):
        self.client.force_authenticate(self.staff)
        res = self.client.get(reverse("admin-order-list"))

        self.assertEqual(res.data["count"], 2)
        self.assertEqual(res.data["summary"]["paid"], 1)
        self.assertEqual(Decimal(res.data["summary"]["paid_revenue"]), Decimal("500.00"))
        paid_row = next(r for r in res.data["results"] if r["is_paid"])
        self.assertEqual(paid_row["customer_name"], "Wanjiru")
        self.assertEqual(len(paid_row["items"]), 2)

        unpaid = self.client.get(reverse("admin-order-list"), {"paid": "false"})
        self.assertEqual([r["id"] for r in unpaid.data["results"]], [self.unpaid.id])
