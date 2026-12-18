"""Serializers for vendor auth and registration."""

from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from stores.kenya import normalize_kenya_phone, resolve_kenya_county
from stores.models import AgrovetStore

from .models import VendorUser


class StoreSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = AgrovetStore
        fields = (
            "id",
            "name",
            "town",
            "county",
            "till",
            "attendant_phone",
            "open",
            "onboarded",
        )


class VendorMeSerializer(serializers.ModelSerializer):
    store = StoreSummarySerializer(read_only=True)

    class Meta:
        model = VendorUser
        # is_staff lets the frontend route SalamaFarm staff to the admin dashboard.
        fields = ("id", "email", "phone", "is_staff", "created_at", "store")
        read_only_fields = fields


class RegisterStoreSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    town = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    county = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    till = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    attendant_phone = serializers.CharField(
        max_length=20, required=False, allow_blank=True, default=""
    )

    def validate_county(self, value: str) -> str:
        if not (value or "").strip():
            raise serializers.ValidationError("County is required.")
        county = resolve_kenya_county(value)
        if not county:
            raise serializers.ValidationError("Choose a valid Kenya county.")
        return county

    def validate_attendant_phone(self, value: str) -> str:
        normalized = normalize_kenya_phone(value)
        if not normalized:
            raise serializers.ValidationError(
                "Enter a valid Kenyan mobile number (e.g. 0712345678)."
            )
        return normalized


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8, trim_whitespace=False)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    store = RegisterStoreSerializer(required=False)

    def validate_email(self, value: str) -> str:
        email = value.strip().lower()
        if VendorUser.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("A vendor with this email already exists.")
        return email

    def validate_phone(self, value: str) -> str:
        if not (value or "").strip():
            return ""
        normalized = normalize_kenya_phone(value)
        if not normalized:
            raise serializers.ValidationError(
                "Enter a valid Kenyan mobile number (e.g. 0712345678)."
            )
        if VendorUser.objects.filter(phone=normalized).exists():
            raise serializers.ValidationError("A vendor with this phone number already exists.")
        return normalized

    def create(self, validated_data: dict) -> VendorUser:
        store_data = validated_data.pop("store", None) or {}
        password = validated_data.pop("password")
        with transaction.atomic():
            user = VendorUser.objects.create_user(password=password, **validated_data)
            store = AgrovetStore.objects.create(
                owner=user,
                name=store_data.get("name", ""),
                town=store_data.get("town", ""),
                county=store_data.get("county", ""),
                till=store_data.get("till", ""),
                attendant_phone=store_data.get("attendant_phone", "") or user.phone,
                open=True,
                onboarded=False,
            )
        return user

    def to_representation(self, instance: VendorUser) -> dict:
        return VendorMeSerializer(instance, context=self.context).data


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value: str) -> str:
        return value.strip().lower()


class ResetPasswordSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_password(self, value: str) -> str:
        validate_password(value)
        return value


class EmailOrPhoneTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    JWT login that accepts either the account email or its phone number in
    the ``email`` field. A phone number is resolved to the account's email
    before the normal password check runs.
    """

    def validate(self, attrs):
        identifier = str(attrs.get(self.username_field) or "").strip()
        if identifier and "@" not in identifier:
            phone = normalize_kenya_phone(identifier)
            user = None
            if phone:
                matches = list(VendorUser.objects.filter(phone=phone)[:2])
                # Ambiguous (legacy duplicate) phones fall through to a normal failed login.
                if len(matches) == 1:
                    user = matches[0]
            attrs[self.username_field] = user.email if user else identifier
        elif identifier:
            match = VendorUser.objects.filter(email__iexact=identifier).only("email").first()
            attrs[self.username_field] = match.email if match else identifier
        return super().validate(attrs)
