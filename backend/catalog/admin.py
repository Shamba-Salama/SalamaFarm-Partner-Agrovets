from django.contrib import admin

from .models import Product, ProductClick, ProductImage


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 0
    fields = ("url", "sort_order", "created_at")
    readonly_fields = ("created_at",)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "store",
        "category",
        "status",
        "sku",
        "manufacturer",
        "price",
        "stock",
        "expiry",
        "active",
        "updated_at",
    )
    list_filter = ("status", "category", "active", "store")
    search_fields = ("name", "description", "sku", "manufacturer", "store__name")
    readonly_fields = ("created_at", "updated_at")
    raw_id_fields = ("store",)
    list_select_related = ("store",)
    list_editable = ("status", "active")
    inlines = [ProductImageInline]


@admin.register(ProductClick)
class ProductClickAdmin(admin.ModelAdmin):
    list_display = ("product", "store", "account", "source", "created_at")
    list_filter = ("store",)
    raw_id_fields = ("product", "store", "account")
    list_select_related = ("product", "store")
    date_hierarchy = "created_at"


@admin.register(ProductImage)
class ProductImageAdmin(admin.ModelAdmin):
    list_display = ("id", "product", "sort_order", "url", "created_at")
    list_filter = ("product__store",)
    search_fields = ("url", "product__name")
    raw_id_fields = ("product",)
    readonly_fields = ("created_at",)
