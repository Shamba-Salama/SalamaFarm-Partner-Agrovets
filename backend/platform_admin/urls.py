from django.urls import path

from .views import (
    AdminOrderListView,
    AdminOverviewView,
    AdminProductListView,
    AdminStoreDetailView,
    AdminStoreListView,
)

urlpatterns = [
    path("overview/", AdminOverviewView.as_view(), name="admin-overview"),
    path("stores/", AdminStoreListView.as_view(), name="admin-store-list"),
    path("stores/<int:pk>/", AdminStoreDetailView.as_view(), name="admin-store-detail"),
    path("products/", AdminProductListView.as_view(), name="admin-product-list"),
    path("orders/", AdminOrderListView.as_view(), name="admin-order-list"),
]
