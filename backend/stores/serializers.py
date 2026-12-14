"""Serializers for the current vendor's agrovet store."""

import re

from rest_framework import serializers

from .models import AgrovetStore

_DIGITS = re.compile(r"^\d{5,10}$")
_KE_PHONE = re.compile(r"^(?:\+?254|0)(?:7|1)\d{8}$")


class AgrovetStoreSerializer(serializers.ModelSerializer):
    payment_details = serializers.SerializerMethodField()

    class Meta:
        model = AgrovetStore
        fields = (
            "id",
            "name",
            "town",
            "county",
            "till",
            "attendant_phone",
            "latitude",
            "longitude",
            "open",
            "onboarded",
            "payment_method",
            "paybill_number",
            "paybill_account",
            "mpesa_phone",
            "payment_account_name",
            "payment_details",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "payment_details",
            "created_at",
            "updated_at",
        )

    def get_payment_details(self, obj: AgrovetStore) -> dict:
        return obj.payment_details()

    def validate_till(self, value: str) -> str:
        value = (value or "").strip()
        if value and not _DIGITS.match(value):
            raise serializers.ValidationError("Till number must be 5–10 digits.")
        return value

    def validate_paybill_number(self, value: str) -> str:
        value = (value or "").strip()
        if value and not _DIGITS.match(value):
            raise serializers.ValidationError("Paybill number must be 5–10 digits.")
        return value

    def validate_mpesa_phone(self, value: str) -> str:
        value = re.sub(r"[\s-]", "", value or "")
        if value and not _KE_PHONE.match(value):
            raise serializers.ValidationError("Enter a valid Kenyan M-Pesa number.")
        return value

    def validate(self, attrs):
        attrs = super().validate(attrs)
        # Only enforce completeness when payment fields are being changed, so
        # unrelated PATCHes (e.g. open/closed toggle) never fail on old data.
        payment_keys = {"payment_method", "till", "paybill_number", "paybill_account", "mpesa_phone"}
        if not payment_keys & attrs.keys():
            return attrs

        def current(key):
            if key in attrs:
                return attrs[key]
            return getattr(self.instance, key, "") if self.instance else ""

        method = current("payment_method") or AgrovetStore.PaymentMethod.TILL
        errors = {}
        if method == AgrovetStore.PaymentMethod.TILL and not current("till"):
            errors["till"] = "Till number is required for Buy Goods payments."
        elif method == AgrovetStore.PaymentMethod.PAYBILL:
            if not current("paybill_number"):
                errors["paybill_number"] = "Paybill number is required."
            if not (current("paybill_account") or "").strip():
                errors["paybill_account"] = "Account number is required for Paybill."
        elif method == AgrovetStore.PaymentMethod.SEND_MONEY and not current("mpesa_phone"):
            errors["mpesa_phone"] = "M-Pesa phone number is required for Send Money."
        if errors:
            raise serializers.ValidationError(errors)
        return attrs
