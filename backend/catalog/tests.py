from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase
from django.urls import reverse
from rest_framework.test import APITestCase

from accounts.models import VendorUser
from stores.models import AgrovetStore

from .gallery import match_gallery_item, resolve_gallery_item
from .models import Product, ProductClick, ProductImage


class ProductPublicationTests(APITestCase):
    def setUp(self):
        self.vendor = VendorUser.objects.create_user(
            email="vendor@example.com",
            password="test-password",
        )
        self.store = AgrovetStore.objects.create(
            owner=self.vendor,
            name="Test Agrovet",
            town="Nairobi",
            county="Nairobi",
            till="123456",
            attendant_phone="+254700000000",
            open=True,
        )
        self.client.force_authenticate(user=self.vendor)

    def make_product(self, *, name, status=Product.Status.PUBLISHED, active=True, **extra):
        return Product.objects.create(
            store=self.store,
            name=name,
            category=Product.Category.SEEDS,
            price="100.00",
            stock=5,
            status=status,
            active=active,
            **extra,
        )

    def test_uploaded_product_is_published_and_visible_without_review(self):
        response = self.client.post(
            reverse("product-list"),
            {"name": "New seeds", "category": "Seeds", "price": "250.00", "stock": 3},
            format="json",
        )

        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["status"], Product.Status.PUBLISHED)
        self.client.force_authenticate(user=None)
        marketplace = self.client.get(reverse("marketplace-product-list"))
        self.assertEqual(
            [row["id"] for row in marketplace.data["results"]],
            [response.data["id"]],
        )

    def test_marketplace_only_returns_published_active_products_from_open_stores(self):
        published = self.make_product(name="Published")
        self.make_product(name="Hidden", status=Product.Status.DRAFT)
        self.make_product(name="Archived", status=Product.Status.ARCHIVED)
        self.make_product(
            name="Inactive published",
            status=Product.Status.PUBLISHED,
            active=False,
        )

        closed_vendor = VendorUser.objects.create_user(
            email="closed@example.com",
            password="test-password",
        )

        closed_store = AgrovetStore.objects.create(
            owner=closed_vendor,
            name="Closed Agrovet",
            town="Nairobi",
            county="Nairobi",
            till="654321",
            attendant_phone="+254711111111",
            open=False,
        )

        Product.objects.create(
            store=closed_store,
            name="Closed-store published",
            category=Product.Category.SEEDS,
            price="100.00",
            stock=5,
        )

        response = self.client.get(reverse("marketplace-product-list"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [row["id"] for row in response.data["results"]],
            [published.id],
        )

    def test_publish_makes_hidden_product_visible_immediately(self):
        product = self.make_product(name="Show me", status=Product.Status.DRAFT)

        response = self.client.post(reverse("product-publish", args=[product.id]))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], Product.Status.PUBLISHED)

        product.refresh_from_db()
        self.assertEqual(product.status, Product.Status.PUBLISHED)

        marketplace = self.client.get(reverse("marketplace-product-list"))
        self.assertEqual(
            [row["id"] for row in marketplace.data["results"]],
            [product.id],
        )

    def test_status_cannot_be_set_through_product_update(self):
        product = self.make_product(name="No direct status", status=Product.Status.DRAFT)

        response = self.client.patch(
            reverse("product-detail", args=[product.id]),
            {"status": Product.Status.PUBLISHED},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("status", response.data)

        product.refresh_from_db()
        self.assertEqual(product.status, Product.Status.DRAFT)

    def test_unpublish_moves_published_product_back_to_draft(self):
        product = self.make_product(
            name="Unpublish me",
            status=Product.Status.PUBLISHED,
        )

        response = self.client.post(reverse("product-unpublish", args=[product.id]))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], Product.Status.DRAFT)

        product.refresh_from_db()
        self.assertEqual(product.status, Product.Status.DRAFT)

        marketplace = self.client.get(reverse("marketplace-product-list"))
        self.assertEqual(marketplace.data["results"], [])

    def test_unpublish_rejects_draft(self):
        product = self.make_product(name="Still draft", status=Product.Status.DRAFT)

        response = self.client.post(reverse("product-unpublish", args=[product.id]))

        self.assertEqual(response.status_code, 400)

    def test_archive_removes_published_product_from_marketplace(self):
        product = self.make_product(
            name="Archive me",
            status=Product.Status.PUBLISHED,
        )

        response = self.client.post(reverse("product-archive", args=[product.id]))

        marketplace = self.client.get(reverse("marketplace-product-list"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], Product.Status.ARCHIVED)
        self.assertEqual(marketplace.data["results"], [])
    def test_marketplace_exposes_store_payment_details(self):
        self.make_product(name="Pay me")
        self.client.force_authenticate(user=None)

        response = self.client.get(reverse("marketplace-product-list"))

        details = response.data["results"][0]["store"]["payment_details"]
        self.assertEqual(details["method"], "till")
        self.assertEqual(details["till_number"], "123456")
        self.assertTrue(details["configured"])

    def test_marketplace_ignores_invalid_bearer_token(self):
        self.make_product(name="Public")
        self.client.force_authenticate(user=None)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer not-a-real-token")

        response = self.client.get(reverse("marketplace-product-list"))

        self.assertEqual(response.status_code, 200)


class ProductClickTrackingTests(APITestCase):
    def setUp(self):
        self.vendor = VendorUser.objects.create_user(
            email="clicks@example.com",
            password="test-password",
        )
        self.store = AgrovetStore.objects.create(
            owner=self.vendor,
            name="Click Agrovet",
            town="Nairobi",
            county="Nairobi",
            till="123456",
            attendant_phone="+254700000000",
        )
        self.product = Product.objects.create(
            store=self.store,
            name="Clicked seeds",
            category=Product.Category.SEEDS,
            price="100.00",
            stock=5,
        )

    def test_anonymous_click_is_recorded_and_shown_to_vendor(self):
        url = reverse("marketplace-product-click", args=[self.product.id])
        self.assertEqual(self.client.post(url, {"source": "home"}, format="json").status_code, 204)
        self.assertEqual(self.client.post(url).status_code, 204)

        self.assertEqual(ProductClick.objects.filter(product=self.product).count(), 2)

        self.client.force_authenticate(user=self.vendor)
        products = self.client.get(reverse("product-list"))
        self.assertEqual(products.data[0]["click_count"], 2)

        stats = self.client.get(reverse("product-clicks"))
        self.assertEqual(stats.status_code, 200)
        self.assertEqual(stats.data["total_clicks"], 2)
        self.assertEqual(stats.data["clicks_last_7_days"], 2)
        self.assertEqual(stats.data["top_products"][0]["product_id"], self.product.id)

    def test_click_on_hidden_product_is_not_counted(self):
        self.product.status = Product.Status.DRAFT
        self.product.save()

        response = self.client.post(reverse("marketplace-product-click", args=[self.product.id]))

        self.assertEqual(response.status_code, 404)
        self.assertFalse(ProductClick.objects.exists())

    def test_vendor_only_sees_own_store_clicks(self):
        other = VendorUser.objects.create_user(email="other@example.com", password="x-password")
        AgrovetStore.objects.create(
            owner=other, name="Other", town="Thika", county="Kiambu", attendant_phone="+254722222222"
        )
        self.client.post(reverse("marketplace-product-click", args=[self.product.id]))

        self.client.force_authenticate(user=other)
        stats = self.client.get(reverse("product-clicks"))

        self.assertEqual(stats.data["total_clicks"], 0)
        self.assertEqual(stats.data["top_products"], [])


class ProductCsvImportDuplicateTests(APITestCase):
    def setUp(self):
        self.vendor = VendorUser.objects.create_user(
            email="csv@example.com",
            password="test-password",
        )
        self.store = AgrovetStore.objects.create(
            owner=self.vendor,
            name="CSV Agrovet",
            town="Nairobi",
            county="Nairobi",
            till="123456",
            attendant_phone="+254700000000",
            open=True,
        )
        self.client.force_authenticate(user=self.vendor)

    def test_import_skips_duplicates_in_file_and_inventory(self):
        Product.objects.create(store=self.store, name="DAP Fertilizer", price=3500, stock=50)
        csv_text = "\n".join(
            [
                "product_name,category,price_kes,stock_quantity,unit_description,expiry_date",
                "dap fertilizer,Fertilizer,3500,50,50kg,2028-05-15",
                "CAN Fertilizer,Fertilizer,2800,100,50kg,2027-11-20",
                "CAN  Fertilizer,Fertilizer,2800,100,50kg,2027-11-20",
                "Dairy Meal,Fertilizer,2200,60,70kg,2027-06-15",
            ]
        )
        upload = SimpleUploadedFile("products.csv", csv_text.encode(), content_type="text/csv")
        res = self.client.post("/api/v1/products/import/", {"file": upload}, format="multipart")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["created"], 2)
        self.assertEqual(res.data["skipped_duplicates"], 2)
        names = sorted(Product.objects.filter(store=self.store).values_list("name", flat=True))
        self.assertEqual(names, ["CAN Fertilizer", "DAP Fertilizer", "Dairy Meal"])


class ProductImageTests(APITestCase):
    def setUp(self):
        self.vendor = VendorUser.objects.create_user(
            email="images@example.com",
            password="test-password",
        )
        self.store = AgrovetStore.objects.create(
            owner=self.vendor,
            name="Image Agrovet",
            town="Nairobi",
            county="Nairobi",
            till="123456",
            attendant_phone="+254700000000",
            open=True,
        )
        self.client.force_authenticate(user=self.vendor)

    def make_product(self, *, name, **extra):
        return Product.objects.create(
            store=self.store,
            name=name,
            category=Product.Category.SEEDS,
            price="100.00",
            stock=5,
            **extra,
        )

    def test_create_accepts_manufacturer_sku_and_images(self):
        response = self.client.post(
            reverse("product-list"),
            {
                "name": "YaraMila",
                "category": Product.Category.FERTILIZER,
                "description": "Use as directed",
                "manufacturer": "Yara",
                "sku": "YM-50",
                "price": "4500.00",
                "stock": 12,
                "images": [
                    "https://cdn.example.com/a.jpg",
                    "https://cdn.example.com/b.jpg",
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["manufacturer"], "Yara")
        self.assertEqual(response.data["sku"], "YM-50")
        self.assertEqual(
            response.data["images"],
            [
                "https://cdn.example.com/a.jpg",
                "https://cdn.example.com/b.jpg",
            ],
        )
        self.assertEqual(response.data["image"], "https://cdn.example.com/a.jpg")

        product = Product.objects.get(pk=response.data["id"])
        self.assertEqual(product.gallery_images.count(), 2)
        self.assertEqual(product.image, "https://cdn.example.com/a.jpg")

    def test_patch_images_replaces_gallery_and_cover(self):
        product = self.make_product(
            name="Photo product",
            image="https://cdn.example.com/old.jpg",
        )
        ProductImage.objects.create(
            product=product,
            url="https://cdn.example.com/old.jpg",
            sort_order=0,
        )

        response = self.client.patch(
            reverse("product-detail", args=[product.id]),
            {
                "images": [
                    "https://cdn.example.com/new1.jpg",
                    "https://cdn.example.com/new2.jpg",
                ]
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["images"],
            [
                "https://cdn.example.com/new1.jpg",
                "https://cdn.example.com/new2.jpg",
            ],
        )
        product.refresh_from_db()
        self.assertEqual(product.image, "https://cdn.example.com/new1.jpg")
        self.assertEqual(
            list(product.gallery_images.order_by("sort_order").values_list("url", flat=True)),
            [
                "https://cdn.example.com/new1.jpg",
                "https://cdn.example.com/new2.jpg",
            ],
        )

    def test_marketplace_includes_images_and_manufacturer(self):
        product = self.make_product(
            name="Market item",
            status=Product.Status.PUBLISHED,
            manufacturer="Bayer",
            sku="BY-1",
            image="https://cdn.example.com/cover.jpg",
        )
        ProductImage.objects.create(
            product=product,
            url="https://cdn.example.com/cover.jpg",
            sort_order=0,
        )
        ProductImage.objects.create(
            product=product,
            url="https://cdn.example.com/extra.jpg",
            sort_order=1,
        )

        response = self.client.get(reverse("marketplace-product-list"))

        self.assertEqual(response.status_code, 200)
        row = response.data["results"][0]
        self.assertEqual(row["manufacturer"], "Bayer")
        self.assertEqual(row["sku"], "BY-1")
        self.assertEqual(
            row["images"],
            [
                "https://cdn.example.com/cover.jpg",
                "https://cdn.example.com/extra.jpg",
            ],
        )


class GalleryMatchTests(SimpleTestCase):
    def test_matches_ridomil_variant_names(self):
        item = match_gallery_item("Ridomil Gold MZ 68WG")

        self.assertIsNotNone(item)
        self.assertEqual(item.id, "ridomil-gold")

    def test_matches_milking_salve(self):
        item = match_gallery_item("Milking Salve Teat Jelly")
        self.assertIsNotNone(item)
        self.assertEqual(item.id, "ckl-milking-salve")

    def test_does_not_map_h614_to_h629(self):
        self.assertIsNone(match_gallery_item("Hybrid Maize Seed H614"))
        self.assertIsNone(match_gallery_item("[MP] Maize Seed H614"))

    def test_does_not_map_dudukrin_to_duduthrin(self):
        self.assertIsNone(match_gallery_item("Dudukrin Pet Shampoo"))

    def test_does_not_match_generic_fertilizer(self):
        self.assertIsNone(match_gallery_item("DAP Fertilizer 50KG"))

    def test_category_fallback_only_when_requested(self):
        name_only = resolve_gallery_item(
            "DAP Fertilizer 50KG",
            "Fertilizer",
            1,
            fill_category=False,
        )

        self.assertIsNone(name_only)

        filled = resolve_gallery_item(
            "DAP Fertilizer 50KG",
            "Fertilizer",
            1,
            fill_category=True,
        )

        self.assertIsNotNone(filled)

        item, reason = filled

        self.assertEqual(reason, "category")
        self.assertEqual(item.category, "Fertilizer")

    def test_infers_seeds_when_catalog_category_is_wrong(self):
        filled = resolve_gallery_item(
            "Hybrid Maize Seed H614",
            "Fertilizer",
            3,
            fill_category=True,
        )

        self.assertIsNotNone(filled)

        item, reason = filled

        self.assertEqual(reason, "category")
        self.assertEqual(item.category, "Seeds")

    def test_infers_pesticides_for_insecticide_mislabeled_as_fertilizer(self):
        filled = resolve_gallery_item(
            "Belt 480 SC Insecticide",
            "Fertilizer",
            7,
            fill_category=True,
        )

        self.assertIsNotNone(filled)

        item, _reason = filled

        self.assertEqual(item.category, "Pesticides")
