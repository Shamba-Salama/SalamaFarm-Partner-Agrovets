"""Store-scoped product API + public marketplace browse."""

from datetime import timedelta

from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import parsers, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from core.tenancy import get_vendor_store
from customers.authentication import OptionalCustomerJWTAuthentication
from customers.models import CustomerAccount
from stores.models import AgrovetStore

from .csv_import import parse_products_csv, product_name_key
from .models import Product, ProductClick
from .serializers import (
    ProductClickSerializer,
    ProductSerializer,
    PublicProductSerializer,
)


class MarketplacePagination(PageNumberPagination):
    page_size = 20


class ProductViewSet(viewsets.ModelViewSet):
    """
    CRUD + toggle + CSV import for the authenticated vendor's products.

    All querysets and lookups are scoped to request.user.store — cross-tenant
    ids return 404 (not 403).
    """

    serializer_class = ProductSerializer
    permission_classes = [permissions.IsAuthenticated]
    # JSON for product CRUD; CSV import action attaches MultiPartParser separately.
    parser_classes = [parsers.JSONParser]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_store(self) -> AgrovetStore:
        return get_object_or_404(AgrovetStore, owner=self.request.user)

    def get_queryset(self):
        qs = (
            Product.objects.for_store(self.get_store())
            .annotate(click_count=Count("clicks"))
            .prefetch_related("gallery_images")
        )

        category = self.request.query_params.get("category")
        if category:
            qs = qs.filter(category=category)

        active = self.request.query_params.get("active")
        if active is not None and active != "":
            qs = qs.filter(active=active.lower() in ("1", "true", "yes"))

        pub_status = self.request.query_params.get("status")
        if pub_status:
            qs = qs.filter(status=pub_status)

        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(name__icontains=search)

        return qs

    def perform_create(self, serializer):
        serializer.save(store=self.get_store())

    def perform_update(self, serializer):
        # store must never be reassigned from the body
        serializer.save(store=self.get_store())

    @action(detail=True, methods=["post"])
    def publish(self, request, pk=None):
        """Make a hidden product visible in the mobile app (no review step)."""
        product = self.get_object()
        if product.status == Product.Status.ARCHIVED:
            return Response(
                {"detail": "Archived products cannot be published."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if product.status != Product.Status.PUBLISHED:
            product.status = Product.Status.PUBLISHED
            product.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(product).data)

    @action(detail=True, methods=["post"])
    def unpublish(self, request, pk=None):
        """Hide a product from the mobile app without deleting it."""
        product = self.get_object()
        if product.status != Product.Status.PUBLISHED:
            return Response(
                {"detail": "Only published products can be hidden."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        product.status = Product.Status.DRAFT
        product.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(product).data)

    @action(detail=True, methods=["post"])
    def archive(self, request, pk=None):
        product = self.get_object()
        if product.status != Product.Status.ARCHIVED:
            product.status = Product.Status.ARCHIVED
            product.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(product).data)

    @action(detail=True, methods=["post"], url_path="toggle")
    def toggle(self, request, pk=None):
        product = self.get_object()
        product.active = not product.active
        product.save(update_fields=["active", "updated_at"])
        return Response(self.get_serializer(product).data)

    @action(
        detail=False,
        methods=["post"],
        url_path="import",
        parser_classes=[parsers.MultiPartParser, parsers.FormParser],
    )
    def import_csv(self, request):
        upload = request.FILES.get("file")
        if not upload:
            return Response(
                {"detail": "Upload a CSV file under the form field 'file'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            text = upload.read().decode("utf-8-sig")
            rows = parse_products_csv(text)
        except UnicodeDecodeError:
            return Response(
                {"detail": "CSV must be UTF-8 encoded."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        if not rows:
            return Response(
                {"detail": "No valid product rows found."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        store = self.get_store()
        existing = {
            product_name_key(n)
            for n in Product.objects.filter(store=store)
            .exclude(status=Product.Status.ARCHIVED)
            .values_list("name", flat=True)
        }
        seen: set[str] = set()
        unique_rows: list[dict] = []
        skipped: list[str] = []
        for row in rows:
            key = product_name_key(row["name"])
            if key in existing or key in seen:
                skipped.append(row["name"])
                continue
            seen.add(key)
            unique_rows.append(row)

        with transaction.atomic():
            products = [Product(store=store, **row) for row in unique_rows]
            Product.objects.bulk_create(products)

        return Response(
            {
                "created": len(products),
                "skipped_duplicates": len(skipped),
                "skipped_names": skipped,
                "products": ProductSerializer(
                    products, many=True, context={"request": request}
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )


class MarketplaceProductViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Public cross-store catalog for the customer app.

    No auth. Only active products from open stores. Distinct from the
    vendor-scoped ProductViewSet at /api/v1/products/.
    """

    serializer_class = PublicProductSerializer
    permission_classes = [permissions.AllowAny]
    # Customer token is optional; a stale/foreign token degrades to anonymous
    # instead of 401-ing a public endpoint.
    authentication_classes = [OptionalCustomerJWTAuthentication]
    pagination_class = MarketplacePagination
    http_method_names = ["get", "post", "head", "options"]

    def get_throttles(self):
        if self.action == "click":
            self.throttle_scope = "product-click"
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def get_queryset(self):
        qs = (
            Product.objects.filter(
                status=Product.Status.PUBLISHED,
                active=True,
                store__open=True,
            )
            .select_related("store")
            .prefetch_related("gallery_images")
            .order_by("name", "id")
        )

        category = self.request.query_params.get("category")
        if category:
            qs = qs.filter(category=category)

        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(name__icontains=search)

        return qs

    @action(detail=True, methods=["post"])
    def click(self, request, pk=None):
        """
        POST /api/v1/marketplace/products/{id}/click/

        Fire-and-forget tap tracking from the mobile app. Only counts
        products that are currently visible in the marketplace.
        """
        product = self.get_object()
        serializer = ProductClickSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        account = request.user if isinstance(request.user, CustomerAccount) else None
        ProductClick.objects.create(
            product=product,
            store_id=product.store_id,
            account=account,
            source=serializer.validated_data.get("source", ""),
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProductClicksAnalyticsView(APIView):
    """GET /api/v1/analytics/product-clicks/ — click totals for the vendor dashboard."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, *args, **kwargs):
        store = get_vendor_store(request.user)
        now = timezone.now()
        start_of_day = now.replace(hour=0, minute=0, second=0, microsecond=0)
        week_ago = now - timedelta(days=7)

        totals = ProductClick.objects.filter(store=store).aggregate(
            total=Count("id"),
            today=Count("id", filter=Q(created_at__gte=start_of_day)),
            last_7_days=Count("id", filter=Q(created_at__gte=week_ago)),
        )
        top = (
            Product.objects.for_store(store)
            .annotate(
                clicks_total=Count("clicks"),
                clicks_7d=Count("clicks", filter=Q(clicks__created_at__gte=week_ago)),
            )
            .filter(clicks_total__gt=0)
            .order_by("-clicks_7d", "-clicks_total", "name")[:10]
        )
        return Response(
            {
                "total_clicks": totals["total"],
                "clicks_today": totals["today"],
                "clicks_last_7_days": totals["last_7_days"],
                "top_products": [
                    {
                        "product_id": p.id,
                        "name": p.name,
                        "image_emoji": p.image_emoji,
                        "image": p.image,
                        "clicks_total": p.clicks_total,
                        "clicks_last_7_days": p.clicks_7d,
                    }
                    for p in top
                ],
            }
        )
