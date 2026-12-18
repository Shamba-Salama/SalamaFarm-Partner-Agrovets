"""Read-only serializers for the platform admin API."""

from rest_framework import serializers

from catalog.models import Product
from crm.models import CustomerOrder
from stores.models import AgrovetStore


class AdminStoreSerializer(serializers.ModelSerializer):
    owner_email = serializers.EmailField(source="owner.email", read_only=True)
    owner_phone = serializers.CharField(source="owner.phone", read_only=True)
    payment_details = serializers.SerializerMethodField()
    product_count = serializers.IntegerField(read_only=True)
    live_product_count = serializers.IntegerField(read_only=True)
    click_count = serializers.IntegerField(read_only=True)
    order_count = serializers.IntegerField(read_only=True)
    paid_order_count = serializers.IntegerField(read_only=True)
    paid_revenue = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)

    class Meta:
        model = AgrovetStore
        fields = (
            "id",
            "name",
            "town",
            "county",
            "owner_email",
            "owner_phone",
            "attendant_phone",
            "open",
            "onboarded",
            "payment_details",
            "product_count",
            "live_product_count",
            "click_count",
            "order_count",
            "paid_order_count",
            "paid_revenue",
            "created_at",
        )
        read_only_fields = fields

    def get_payment_details(self, obj) -> dict:
        return obj.payment_details()


class AdminStoreDetailSerializer(AdminStoreSerializer):
    class Meta(AdminStoreSerializer.Meta):
        fields = AdminStoreSerializer.Meta.fields + ("latitude", "longitude", "updated_at")
        read_only_fields = fields


class AdminProductSerializer(serializers.ModelSerializer):
    store_id = serializers.IntegerField(read_only=True)
    store_name = serializers.CharField(source="store.name", read_only=True)
    click_count = serializers.IntegerField(read_only=True)
    visible_in_app = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "id",
            "name",
            "category",
            "price",
            "stock",
            "status",
            "active",
            "visible_in_app",
            "image",
            "image_emoji",
            "store_id",
            "store_name",
            "click_count",
            "created_at",
        )
        read_only_fields = fields

    def get_visible_in_app(self, obj) -> bool:
        return obj.status == Product.Status.PUBLISHED and obj.active and obj.store.open


class AdminOrderSerializer(serializers.ModelSerializer):
    store_id = serializers.IntegerField(read_only=True)
    store_name = serializers.CharField(source="store.name", read_only=True)
    customer_name = serializers.CharField(source="customer.name", read_only=True)
    customer_phone = serializers.CharField(source="customer.phone", read_only=True)
    is_paid = serializers.SerializerMethodField()
    items = serializers.SerializerMethodField()

    class Meta:
        model = CustomerOrder
        fields = (
            "id",
            "store_id",
            "store_name",
            "customer_name",
            "customer_phone",
            "amount",
            "is_paid",
            "paid_at",
            "mpesa_code",
            "order_type",
            "pickup",
            "status",
            "items",
            "created_at",
        )
        read_only_fields = fields

    def get_is_paid(self, obj) -> bool:
        return obj.paid_at is not None

    def get_items(self, obj) -> list[dict]:
        return [
            {"product_id": i.product_id, "name": i.product.name, "qty": i.qty, "price": str(i.price)}
            for i in obj.items.all()
        ]
