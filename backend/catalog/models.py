"""Catalog / inventory models."""

from django.db import models

from core.models import BaseStoreOwnedModel


class Product(BaseStoreOwnedModel):
    """Shelf item for an agrovet store."""

    class Status(models.TextChoices):
        # No review step: uploads go straight to PUBLISHED (visible in the app).
        # DRAFT means the vendor chose to hide the product from the app.
        DRAFT = "draft", "Hidden"
        PUBLISHED = "published", "Published"
        ARCHIVED = "archived", "Archived"

    class Category(models.TextChoices):
        FERTILIZER = "Fertilizer", "Fertilizer"
        SEEDS = "Seeds", "Seeds"
        VET_SUPPLIES = "Vet Supplies", "Vet Supplies"
        PESTICIDES = "Pesticides", "Pesticides"

    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.PUBLISHED,
    )
    name = models.CharField(max_length=160)
    category = models.CharField(max_length=32, choices=Category.choices)
    description = models.TextField(blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    stock = models.PositiveIntegerField(default=0)
    expiry = models.DateField(null=True, blank=True)
    image_emoji = models.CharField(max_length=8, blank=True, default="📦")
    image = models.URLField(
        max_length=500,
        blank=True,
        null=True,
        help_text="Public HTTPS URL of the product photo (stored in R2 or CDN).",
    )
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "product"
        verbose_name_plural = "products"

    def __str__(self) -> str:
        return self.name


class ProductClick(models.Model):
    """One tap on a product in the customer mobile app (for vendor analytics)."""

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="clicks",
    )
    # Denormalized so per-store aggregates don't need a join through Product.
    store = models.ForeignKey(
        "stores.AgrovetStore",
        on_delete=models.CASCADE,
        related_name="product_clicks",
    )
    account = models.ForeignKey(
        "customers.CustomerAccount",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="product_clicks",
    )
    source = models.CharField(
        max_length=32,
        blank=True,
        help_text="Optional app surface the tap came from, e.g. 'search' or 'home'.",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["store", "created_at"]),
            models.Index(fields=["product", "created_at"]),
        ]

    def __str__(self) -> str:
        return f"click product={self.product_id} at {self.created_at:%Y-%m-%d %H:%M}"
