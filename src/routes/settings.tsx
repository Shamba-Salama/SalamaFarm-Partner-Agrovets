import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PortalLayout } from "@/components/portal/PortalLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError } from "@/lib/api-client";
import { formatApiError } from "@/lib/format-api-error";
import { usePortal } from "@/lib/portal-store";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/lib/store-api";

const DIGITS = /^\d{5,10}$/;
const KE_PHONE = /^(?:\+?254|0)(?:7|1)\d{8}$/;

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Store Settings | SalamaFarm Partner Portal" },
      {
        name: "description",
        content:
          "Update your agrovet store profile and the M-Pesa payment details customers see at checkout.",
      },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { profile, updateStore } = usePortal();
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const formFromProfile = () => ({
    name: profile.name,
    town: profile.town,
    county: profile.county,
    till: profile.till,
    attendantPhone: profile.attendantPhone,
    latitude: profile.latitude != null ? String(profile.latitude) : "",
    longitude: profile.longitude != null ? String(profile.longitude) : "",
    paymentMethod: profile.paymentMethod,
    paybillNumber: profile.paybillNumber,
    paybillAccount: profile.paybillAccount,
    mpesaPhone: profile.mpesaPhone,
    paymentAccountName: profile.paymentAccountName,
  });
  const [form, setForm] = useState(formFromProfile);

  useEffect(() => {
    setForm(formFromProfile());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const parseCoord = (raw: string): number | null | "invalid" => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    if (!Number.isFinite(n)) return "invalid";
    return n;
  };

  const latParsed = parseCoord(form.latitude);
  const lngParsed = parseCoord(form.longitude);

  const paymentError = (() => {
    const till = form.till.trim();
    const paybill = form.paybillNumber.trim();
    const phone = form.mpesaPhone.replace(/[\s-]/g, "");
    if (till && !DIGITS.test(till)) return "Till number must be 5–10 digits.";
    if (paybill && !DIGITS.test(paybill)) return "Paybill number must be 5–10 digits.";
    if (phone && !KE_PHONE.test(phone)) return "Enter a valid Kenyan M-Pesa number.";
    if (form.paymentMethod === "till" && !till) return "Enter your till number.";
    if (form.paymentMethod === "paybill" && (!paybill || !form.paybillAccount.trim()))
      return "Enter both the paybill number and the account number.";
    if (form.paymentMethod === "send_money" && !phone) return "Enter the M-Pesa phone number.";
    return null;
  })();

  const valid =
    form.name.trim().length > 1 &&
    form.town.trim().length > 1 &&
    form.county.trim().length > 1 &&
    paymentError === null &&
    form.attendantPhone.trim().length > 8 &&
    latParsed !== "invalid" &&
    lngParsed !== "invalid" &&
    // Both set or both empty — partial pins are rejected.
    ((latParsed === null && lngParsed === null) ||
      (typeof latParsed === "number" && typeof lngParsed === "number"));

  const onUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not available in this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setLocating(false);
        toast.success("Location filled — save to apply.");
      },
      (err) => {
        setLocating(false);
        toast.error(err.message || "Could not read your current location.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const onSave = async () => {
    if (!valid || submitting) return;

    // After `valid`, coords are both numbers or both null — never "invalid".
    const latitude = typeof latParsed === "number" ? latParsed : null;
    const longitude = typeof lngParsed === "number" ? lngParsed : null;

    setSubmitting(true);
    try {
      await updateStore({
        name: form.name.trim(),
        town: form.town.trim(),
        county: form.county.trim(),
        till: form.till.trim(),
        attendantPhone: form.attendantPhone.trim(),
        paymentMethod: form.paymentMethod,
        paybillNumber: form.paybillNumber.trim(),
        paybillAccount: form.paybillAccount.trim(),
        mpesaPhone: form.mpesaPhone.replace(/[\s-]/g, ""),
        paymentAccountName: form.paymentAccountName.trim(),
        latitude,
        longitude,
      });
      toast.success("Store profile saved");
    } catch (err) {
      toast.error(err instanceof ApiError ? formatApiError(err) : "Could not save store profile.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout title="Store Settings" subtitle="Update how farmers find and pay your agrovet">
      <div className="mx-auto max-w-2xl space-y-5">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Store profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Store name" value={form.name} onChange={set("name")} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Town / location" value={form.town} onChange={set("town")} />
              <Field label="County" value={form.county} onChange={set("county")} />
            </div>
            <Field
              label="Attendant phone"
              value={form.attendantPhone}
              onChange={set("attendantPhone")}
            />

            <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
              <div>
                <p className="text-sm font-medium text-foreground">Payment details</p>
                <p className="text-xs text-muted-foreground">
                  Customers see these at checkout in the SalamaFarm mobile app and pay you directly.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label>Payment method</Label>
                <Select
                  value={form.paymentMethod}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, paymentMethod: v as PaymentMethod }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                      <SelectItem key={m} value={m}>
                        {PAYMENT_METHOD_LABELS[m]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {form.paymentMethod === "till" && (
                <Field
                  label="Till number"
                  value={form.till}
                  onChange={set("till")}
                  placeholder="e.g. 5123456"
                  inputMode="numeric"
                />
              )}
              {form.paymentMethod === "paybill" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Paybill (business) number"
                    value={form.paybillNumber}
                    onChange={set("paybillNumber")}
                    placeholder="e.g. 522522"
                    inputMode="numeric"
                  />
                  <Field
                    label="Account number"
                    value={form.paybillAccount}
                    onChange={set("paybillAccount")}
                    placeholder="e.g. your bank account no."
                  />
                </div>
              )}
              {form.paymentMethod === "send_money" && (
                <Field
                  label="M-Pesa phone number"
                  value={form.mpesaPhone}
                  onChange={set("mpesaPhone")}
                  placeholder="07XX XXX XXX"
                  inputMode="tel"
                />
              )}
              <Field
                label="Name shown on M-Pesa (optional)"
                value={form.paymentAccountName}
                onChange={set("paymentAccountName")}
                placeholder={form.name || "Defaults to your store name"}
              />
              {paymentError ? (
                <p className="text-xs text-destructive">{paymentError}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Customers will see:{" "}
                  <span className="font-medium text-foreground">
                    {PAYMENT_METHOD_LABELS[form.paymentMethod]} ·{" "}
                    {form.paymentMethod === "till"
                      ? `Till ${form.till.trim()}`
                      : form.paymentMethod === "paybill"
                        ? `Paybill ${form.paybillNumber.trim()}, Acc ${form.paybillAccount.trim()}`
                        : form.mpesaPhone.trim()}{" "}
                    · {form.paymentAccountName.trim() || form.name.trim()}
                  </span>
                </p>
              )}
            </div>

            <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
              <div>
                <p className="text-sm font-medium text-foreground">Map pin (GPS)</p>
                <p className="text-xs text-muted-foreground">
                  Used for customer Get Directions and arrival tracking. Leave blank to clear.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Latitude"
                  value={form.latitude}
                  onChange={set("latitude")}
                  placeholder="-1.286389"
                  inputMode="decimal"
                />
                <Field
                  label="Longitude"
                  value={form.longitude}
                  onChange={set("longitude")}
                  placeholder="36.817223"
                  inputMode="decimal"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={locating}
                onClick={onUseCurrentLocation}
              >
                {locating ? "Locating…" : "Use My Current Location"}
              </Button>
            </div>

            <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              Verification status:{" "}
              <span className="font-semibold text-foreground">
                {profile.onboarded ? "Verified Merchant" : "Pending Verification"}
              </span>
              . License upload is not wired to the API yet (see below).
            </div>
            <Button disabled={!valid || submitting} onClick={() => void onSave()}>
              {submitting ? "Saving…" : "Save changes"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">License / permit upload</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">Known gap:</strong> there is no backend endpoint
              for business permit or agrochemical license upload yet (README Step 2). This control
              is disabled and does not upload or mark you verified.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="license-file">Upload permit / license</Label>
              <Input id="license-file" type="file" disabled accept=".pdf,image/*" />
            </div>
            <Button type="button" disabled variant="secondary">
              Upload (unavailable)
            </Button>
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input value={value} onChange={onChange} placeholder={placeholder} inputMode={inputMode} />
    </div>
  );
}
