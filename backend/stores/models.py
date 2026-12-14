"""Agrovet store profiles — one store per vendor."""

from django.conf import settings
from django.db import models


class AgrovetStore(models.Model):
    """Tenant root: a single agrovet store owned by one VendorUser."""

    owner = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="store",
    )
    name = models.CharField(max_length=120)
    town = models.CharField(max_length=80)
    county = models.CharField(max_length=80)
    class PaymentMethod(models.TextChoices):
        TILL = "till", "M-Pesa Buy Goods (Till)"
        PAYBILL = "paybill", "M-Pesa Paybill"
        SEND_MONEY = "send_money", "M-Pesa Send Money / Pochi"

    # Payment details the vendor sets manually; shown to customers at checkout.
    payment_method = models.CharField(
        max_length=16,
        choices=PaymentMethod.choices,
        default=PaymentMethod.TILL,
    )
    till = models.CharField(max_length=20, blank=True, default="")
    paybill_number = models.CharField(max_length=20, blank=True, default="")
    paybill_account = models.CharField(
        max_length=40,
        blank=True,
        default="",
        help_text="Account number customers enter for Paybill payments.",
    )
    mpesa_phone = models.CharField(
        max_length=20,
        blank=True,
        default="",
        help_text="Phone number for Send Money / Pochi la Biashara.",
    )
    payment_account_name = models.CharField(
        max_length=80,
        blank=True,
        default="",
        help_text="Name customers should see on the M-Pesa confirmation.",
    )
    attendant_phone = models.CharField(max_length=20)
    latitude = models.FloatField(
        null=True,
        blank=True,
        help_text="Store map pin — used for customer Get Directions / arrival.",
    )
    longitude = models.FloatField(
        null=True,
        blank=True,
        help_text="Store map pin — used for customer Get Directions / arrival.",
    )
    open = models.BooleanField(default=True)
    onboarded = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "agrovet store"
        verbose_name_plural = "agrovet stores"

    def __str__(self) -> str:
        return self.name

    def payment_details(self) -> dict:
        """Customer-facing checkout payment info (only the active method's fields)."""
        method = self.payment_method
        details = {
            "method": method,
            "method_label": self.get_payment_method_display(),
            "account_name": self.payment_account_name or self.name,
            "till_number": "",
            "paybill_number": "",
            "account_number": "",
            "phone_number": "",
        }
        if method == self.PaymentMethod.TILL:
            details["till_number"] = self.till
            configured = bool(self.till)
        elif method == self.PaymentMethod.PAYBILL:
            details["paybill_number"] = self.paybill_number
            details["account_number"] = self.paybill_account
            configured = bool(self.paybill_number)
        else:
            details["phone_number"] = self.mpesa_phone
            configured = bool(self.mpesa_phone)
        details["configured"] = configured
        return details
