"""Product serializers for the catalog API."""

from django.db import transaction
from rest_framework import serializers

from stores.models import AgrovetStore

from .models import Product, ProductImage


def _normalize_image_url(value):
    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    if not isinstance(value, str):
        raise serializers.ValidationError("Image must be a URL string.")
    url = value.strip()
    if not url.startswith(("http://", "https://")):
        raise serializers.ValidationError("Image URL must start with http:// or https://.")
    return url


class ProductSerializer(serializers.ModelSerializer):
    # Annotated on the vendor queryset; 0 for freshly created instances.
    click_count = serializers.SerializerMethodField()
    images = serializers.ListField(
        child=serializers.URLField(max_length=500),
        required=False,
        allow_empty=True,
    )

    class Meta:
        model = Product
        fields = (
            "id",
            "status",
            "name",
            "category",
            "description",
            "manufacturer",
            "sku",
            "price",
            "stock",
            "expiry",
            "image_emoji",
            "image",
            "images",
            "active",
            "click_count",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "status", "click_count", "created_at", "updated_at")
        # store is never accepted from the client — set in the viewset
        extra_kwargs = {
            "image": {"required": False, "allow_null": True},
            "image_emoji": {"required": False, "allow_blank": True},
            "manufacturer": {"required": False, "allow_blank": True},
            "sku": {"required": False, "allow_blank": True},
        }

    def to_internal_value(self, data):
        if "status" in data:
            raise serializers.ValidationError(
                {"status": "Use the product publication actions to change status."}
            )
        return super().to_internal_value(data)

    def get_click_count(self, obj) -> int:
        return int(getattr(obj, "click_count", 0) or 0)

    def validate_image(self, value):
        return _normalize_image_url(value)

    def validate_images(self, value):
        urls: list[str] = []
        for item in value or []:
            url = _normalize_image_url(item)
            if url:
                urls.append(url)
        return urls

    def to_representation(self, instance):
        data = super().to_representation(instance)
        gallery = list(
            instance.gallery_images.order_by("sort_order", "id").values_list("url", flat=True)
        )
        if not gallery and instance.image:
            gallery = [instance.image]
        data["images"] = gallery
        if not data.get("image") and gallery:
            data["image"] = gallery[0]
        return data

    def _sync_gallery(self, product: Product, images: list[str] | None, *, image_provided: bool):
        """Replace gallery rows when `images` is sent; keep cover `image` in sync."""
        if images is not None:
            product.gallery_images.all().delete()
            ProductImage.objects.bulk_create(
                [
                    ProductImage(product=product, url=url, sort_order=index)
                    for index, url in enumerate(images)
                ]
            )
            cover = images[0] if images else None
            if product.image != cover:
                product.image = cover
                product.save(update_fields=["image", "updated_at"])
            return

        if image_provided:
            # Single-image clients: mirror cover into a one-row gallery when present.
            product.gallery_images.all().delete()
            if product.image:
                ProductImage.objects.create(
                    product=product,
                    url=product.image,
                    sort_order=0,
                )

    @transaction.atomic
    def create(self, validated_data):
        images = validated_data.pop("images", None)
        image_provided = "image" in self.initial_data
        if images is not None and not validated_data.get("image") and images:
            validated_data["image"] = images[0]
        product = super().create(validated_data)
        self._sync_gallery(product, images, image_provided=image_provided)
        return product

    @transaction.atomic
    def update(self, instance, validated_data):
        images = validated_data.pop("images", None)
        image_provided = "image" in self.initial_data
        if images is not None and "image" not in validated_data:
            validated_data["image"] = images[0] if images else None
        product = super().update(instance, validated_data)
        if images is not None:
            self._sync_gallery(product, images, image_provided=False)
        elif image_provided:
            self._sync_gallery(product, None, image_provided=True)
        return product


class PublicStoreSerializer(serializers.ModelSerializer):
    """Nested store card for the public marketplace — no vendor-private fields."""

    payment_details = serializers.SerializerMethodField()

    class Meta:
        model = AgrovetStore
        fields = (
            "id",
            "name",
            "town",
            "county",
            "attendant_phone",
            "latitude",
            "longitude",
            "payment_details",
        )

    def get_payment_details(self, obj: AgrovetStore) -> dict:
        return obj.payment_details()


class ProductClickSerializer(serializers.Serializer):
    source = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")


class PublicProductSerializer(serializers.ModelSerializer):
    """Customer-facing product row for cross-store browse."""

    store = PublicStoreSerializer(read_only=True)
    images = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "id",
            "name",
            "category",
            "description",
            "manufacturer",
            "sku",
            "price",
            "image_emoji",
            "image",
            "images",
            "store",
        )
        read_only_fields = fields

    def get_images(self, instance: Product) -> list[str]:
        gallery = list(
            instance.gallery_images.order_by("sort_order", "id").values_list("url", flat=True)
        )
        if gallery:
            return gallery
        if instance.image:
            return [instance.image]
        return []
