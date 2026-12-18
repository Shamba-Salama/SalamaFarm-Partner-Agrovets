"""
Read-only, platform-wide API for the SalamaFarm admin dashboard.

Every endpoint requires a staff VendorUser (``is_staff``). Unlike the vendor
API, nothing here is scoped to ``request.user.store`` — these views see every
store. Nothing here writes; changes still go through Django admin.

Counts on store/product lists use correlated subqueries rather than chained
``Count``/``Sum`` annotations, which would multiply across joins.
"""

from datetime import timedelta
from decimal import Decimal

from django.db.models import (
    Count,
    DecimalField,
    IntegerField,
    OuterRef,
    Q,
    Subquery,
    Sum,
    Value,
)
from django.db.models.functions import Coalesce, TruncDate
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import generics, permissions
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import VendorUser
from catalog.models import Product, ProductClick
from crm.models import CustomerOrder
from customers.models import CustomerAccount
from stores.models import AgrovetStore

from .serializers import (
    AdminOrderSerializer,
    AdminProductSerializer,
    AdminStoreDetailSerializer,
    AdminStoreSerializer,
)

IN_APP = CustomerOrder.Channel.IN_APP
ZERO_MONEY = Value(Decimal("0.00"), output_field=DecimalField(max_digits=14, decimal_places=2))


class AdminPagination(PageNumberPagination):
    page_size = 25
    page_size_query_param = "page_size"
    max_page_size = 100


class IsStaff(permissions.BasePermission):
    message = "Admin dashboard access is limited to SalamaFarm staff."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and getattr(user, "is_staff", False))


class StaffOnlyMixin:
    permission_classes = [IsStaff]


def _count_sq(qs, field="store"):
    """Correlated COUNT(*) subquery grouped on ``field`` = OuterRef('pk')."""
    sq = qs.filter(**{field: OuterRef("pk")}).order_by().values(field).annotate(c=Count("pk"))
    return Coalesce(Subquery(sq.values("c"), output_field=IntegerField()), 0)


def _paid_revenue_sq():
    sq = (
        CustomerOrder.objects.filter(store=OuterRef("pk"), channel=IN_APP, paid_at__isnull=False)
        .order_by()
        .values("store")
        .annotate(total=Sum("amount"))
        .values("total")
    )
    return Coalesce(
        Subquery(sq, output_field=DecimalField(max_digits=14, decimal_places=2)), ZERO_MONEY
    )


def annotate_store_stats(qs):
    return qs.annotate(
        product_count=_count_sq(Product.objects.exclude(status=Product.Status.ARCHIVED)),
        live_product_count=_count_sq(
            Product.objects.filter(status=Product.Status.PUBLISHED, active=True)
        ),
        click_count=_count_sq(ProductClick.objects.all()),
        order_count=_count_sq(CustomerOrder.objects.filter(channel=IN_APP)),
        paid_order_count=_count_sq(
            CustomerOrder.objects.filter(channel=IN_APP, paid_at__isnull=False)
        ),
        paid_revenue=_paid_revenue_sq(),
    )


def _bool_param(raw):
    if raw is None or raw == "":
        return None
    return raw.lower() in ("1", "true", "yes")


def _apply_ordering(qs, raw, allowed, default):
    key = raw if raw in allowed else default
    field = allowed[key]
    return qs.order_by(field, "-id" if field.startswith("-") else "id")


class AdminOverviewView(StaffOnlyMixin, APIView):
    """GET /api/v1/admin/overview/ — headline totals + 30-day daily activity."""

    def get(self, request, *args, **kwargs):
        now = timezone.now()
        d7 = now - timedelta(days=7)
        d30 = now - timedelta(days=30)

        stores = AgrovetStore.objects.all()
        store_totals = stores.aggregate(
            total=Count("id"),
            open=Count("id", filter=Q(open=True)),
            new_30d=Count("id", filter=Q(created_at__gte=d30)),
        )
        # payment_details() decides "configured" per method; mirror it in SQL.
        store_totals["payment_configured"] = stores.filter(
            Q(payment_method=AgrovetStore.PaymentMethod.TILL, till__gt="")
            | Q(payment_method=AgrovetStore.PaymentMethod.PAYBILL, paybill_number__gt="")
            | Q(payment_method=AgrovetStore.PaymentMethod.SEND_MONEY, mpesa_phone__gt="")
        ).count()

        products = Product.objects.aggregate(
            total=Count("id", filter=~Q(status=Product.Status.ARCHIVED)),
            live=Count(
                "id",
                filter=Q(status=Product.Status.PUBLISHED, active=True, store__open=True),
            ),
            new_7d=Count("id", filter=Q(created_at__gte=d7)),
            new_30d=Count("id", filter=Q(created_at__gte=d30)),
        )
        clicks = ProductClick.objects.aggregate(
            total=Count("id"),
            last_7d=Count("id", filter=Q(created_at__gte=d7)),
            last_30d=Count("id", filter=Q(created_at__gte=d30)),
        )
        in_app = CustomerOrder.objects.filter(channel=IN_APP)
        paid = Q(paid_at__isnull=False)
        orders = in_app.aggregate(
            total=Count("id"),
            paid=Count("id", filter=paid),
            unpaid=Count("id", filter=Q(paid_at__isnull=True)),
            last_7d=Count("id", filter=Q(created_at__gte=d7)),
            last_30d=Count("id", filter=Q(created_at__gte=d30)),
            paid_revenue=Coalesce(Sum("amount", filter=paid), ZERO_MONEY),
            paid_revenue_30d=Coalesce(
                Sum("amount", filter=paid & Q(paid_at__gte=d30)), ZERO_MONEY
            ),
        )

        return Response(
            {
                "generated_at": now,
                "vendors": VendorUser.objects.filter(is_staff=False).count(),
                "customers": CustomerAccount.objects.count(),
                "stores": store_totals,
                "products": products,
                "clicks": clicks,
                "orders": {
                    **orders,
                    "paid_revenue": str(orders["paid_revenue"]),
                    "paid_revenue_30d": str(orders["paid_revenue_30d"]),
                },
                "daily": self._daily_series(now, in_app),
            }
        )

    @staticmethod
    def _daily_series(now, in_app):
        """30 calendar days (oldest first), zero-filled."""
        today = timezone.localdate(now)
        start_day = today - timedelta(days=29)
        tz = timezone.get_current_timezone()

        def by_day(qs, field, **agg):
            rows = (
                qs.filter(**{f"{field}__date__gte": start_day})
                .annotate(day=TruncDate(field, tzinfo=tz))
                .values("day")
                .annotate(**agg)
            )
            return {r["day"]: r for r in rows}

        clicks = by_day(ProductClick.objects.all(), "created_at", n=Count("id"))
        orders = by_day(in_app, "created_at", n=Count("id"))
        revenue = by_day(
            in_app.filter(paid_at__isnull=False), "paid_at", total=Sum("amount")
        )
        new_products = by_day(Product.objects.all(), "created_at", n=Count("id"))

        series = []
        for i in range(30):
            day = start_day + timedelta(days=i)
            series.append(
                {
                    "date": day.isoformat(),
                    "clicks": clicks.get(day, {}).get("n", 0),
                    "orders": orders.get(day, {}).get("n", 0),
                    "paid_revenue": str(revenue.get(day, {}).get("total") or Decimal("0.00")),
                    "new_products": new_products.get(day, {}).get("n", 0),
                }
            )
        return series


class AdminStoreListView(StaffOnlyMixin, generics.ListAPIView):
    """GET /api/v1/admin/stores/ — every agrovet store with activity counts."""

    serializer_class = AdminStoreSerializer
    pagination_class = AdminPagination
    ORDERING = {
        "name": "name",
        "newest": "-created_at",
        "clicks": "-click_count",
        "orders": "-order_count",
        "revenue": "-paid_revenue",
        "products": "-product_count",
    }

    def get_queryset(self):
        qs = annotate_store_stats(AgrovetStore.objects.select_related("owner"))
        params = self.request.query_params

        search = params.get("search", "").strip()
        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(town__icontains=search)
                | Q(county__icontains=search)
                | Q(owner__email__icontains=search)
            )
        is_open = _bool_param(params.get("open"))
        if is_open is not None:
            qs = qs.filter(open=is_open)
        county = params.get("county")
        if county:
            qs = qs.filter(county__iexact=county)

        return _apply_ordering(qs, params.get("ordering"), self.ORDERING, "newest")


class AdminStoreDetailView(StaffOnlyMixin, APIView):
    """GET /api/v1/admin/stores/{id}/ — one store with its top products and recent orders."""

    def get(self, request, pk, *args, **kwargs):
        store = get_object_or_404(
            annotate_store_stats(AgrovetStore.objects.select_related("owner")), pk=pk
        )
        top_products = (
            Product.objects.filter(store=store)
            .select_related("store")
            .annotate(click_count=Count("clicks"))
            .order_by("-click_count", "name")[:10]
        )
        recent_orders = (
            CustomerOrder.objects.filter(store=store, channel=IN_APP)
            .select_related("store", "customer")
            .prefetch_related("items__product")
            .order_by("-created_at")[:10]
        )
        data = AdminStoreDetailSerializer(store).data
        data["top_products"] = AdminProductSerializer(top_products, many=True).data
        data["recent_orders"] = AdminOrderSerializer(recent_orders, many=True).data
        return Response(data)


class AdminProductListView(StaffOnlyMixin, generics.ListAPIView):
    """GET /api/v1/admin/products/ — products across all stores."""

    serializer_class = AdminProductSerializer
    pagination_class = AdminPagination
    ORDERING = {
        "clicks": "-click_count",
        "newest": "-created_at",
        "name": "name",
        "price": "-price",
    }

    def get_queryset(self):
        params = self.request.query_params
        qs = Product.objects.select_related("store").annotate(
            click_count=_count_sq(ProductClick.objects.all(), field="product"),
        )

        search = params.get("search", "").strip()
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(store__name__icontains=search))
        if params.get("store"):
            qs = qs.filter(store_id=params["store"]) if params["store"].isdigit() else qs.none()
        status = params.get("status")
        if status in Product.Status.values:
            qs = qs.filter(status=status)
        category = params.get("category")
        if category:
            qs = qs.filter(category=category)

        return _apply_ordering(qs, params.get("ordering"), self.ORDERING, "clicks")


class AdminOrderListView(StaffOnlyMixin, generics.ListAPIView):
    """
    GET /api/v1/admin/orders/ — purchases placed in the mobile app.

    Filters: ``paid`` (true/false), ``store``, ``date_from`` / ``date_to``
    (YYYY-MM-DD, on created_at), ``search`` (customer name/phone, M-Pesa code).
    Response adds ``summary`` totals for the whole filtered set.
    """

    serializer_class = AdminOrderSerializer
    pagination_class = AdminPagination

    def get_queryset(self):
        params = self.request.query_params
        qs = CustomerOrder.objects.filter(channel=IN_APP).select_related("store", "customer")

        paid = _bool_param(params.get("paid"))
        if paid is not None:
            qs = qs.filter(paid_at__isnull=not paid)
        if params.get("store"):
            qs = qs.filter(store_id=params["store"]) if params["store"].isdigit() else qs.none()
        date_from = parse_date(params.get("date_from") or "")
        if date_from:
            qs = qs.filter(created_at__date__gte=date_from)
        date_to = parse_date(params.get("date_to") or "")
        if date_to:
            qs = qs.filter(created_at__date__lte=date_to)
        search = params.get("search", "").strip()
        if search:
            qs = qs.filter(
                Q(customer__name__icontains=search)
                | Q(customer__phone__icontains=search)
                | Q(mpesa_code__icontains=search)
            )
        return qs.order_by("-created_at", "-id")

    def list(self, request, *args, **kwargs):
        qs = self.filter_queryset(self.get_queryset())
        summary = qs.aggregate(
            total=Count("id"),
            paid=Count("id", filter=Q(paid_at__isnull=False)),
            unpaid=Count("id", filter=Q(paid_at__isnull=True)),
            paid_revenue=Coalesce(Sum("amount", filter=Q(paid_at__isnull=False)), ZERO_MONEY),
        )
        summary["paid_revenue"] = str(summary["paid_revenue"])

        page = self.paginate_queryset(qs.prefetch_related("items__product"))
        data = self.get_serializer(page, many=True).data
        response = self.get_paginated_response(data)
        response.data["summary"] = summary
        return response
