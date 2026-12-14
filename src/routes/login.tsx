import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LogIn } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AuthCard, authFieldClass, authLabelClass } from "@/components/auth/AuthCard";
import { AuthLoadingScreen, AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { formatApiError } from "@/lib/format-api-error";
import { homePathFor, useAuth } from "@/lib/auth-context";
import { normalizeKenyaPhone } from "@/lib/kenya-locations";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign In | SalamaFarm Partner Portal" },
      {
        name: "description",
        content: "Sign in to your SalamaFarm partner agrovet account.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { login, isAuthenticated, isBootstrapping, vendor } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isBootstrapping && isAuthenticated) {
      void navigate({ to: homePathFor(vendor) });
    }
  }, [isAuthenticated, isBootstrapping, navigate, vendor]);

  const identifier = email.trim();
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
  const isPhone = !identifier.includes("@") && normalizeKenyaPhone(identifier) !== null;
  const valid = (isEmail || isPhone) && password.length >= 8;

  const onSubmit = async () => {
    if (!valid || submitting) return;
    setSubmitting(true);
    try {
      const me = await login(
        isPhone ? (normalizeKenyaPhone(identifier) ?? identifier) : identifier,
        password,
      );
      toast.success("Welcome back!");
      void navigate({ to: homePathFor(me) });
    } catch (err) {
      toast.error(formatApiError(err, "Could not sign in."));
    } finally {
      setSubmitting(false);
    }
  };

  if (isBootstrapping) {
    return <AuthLoadingScreen />;
  }

  return (
    <AuthShell variant="centered">
      <AuthCard
        title="Sign in"
        description="Use the email or phone number and password for your agrovet account."
        badge={{ icon: LogIn, label: "Partner sign in" }}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-email" className={authLabelClass}>
              Email or phone number
            </Label>
            <Input
              id="login-email"
              type="text"
              inputMode="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@agrovet.co.ke or 0712345678"
              className={authFieldClass}
            />
            {identifier.length > 0 && !isEmail && !isPhone && (
              <p className="text-xs text-destructive">
                Enter a valid email address or Kenyan phone number (e.g. 0712345678).
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="login-password" className={authLabelClass}>
                Password
              </Label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-primary underline-offset-4 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="login-password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className={authFieldClass}
              onKeyDown={(e) => {
                if (e.key === "Enter") void onSubmit();
              }}
            />
          </div>

          <Button
            className={cn("h-11 w-full rounded-lg text-sm font-semibold shadow-sm")}
            disabled={!valid || submitting}
            onClick={() => void onSubmit()}
          >
            {submitting ? "Signing in…" : "Sign in"}
          </Button>

          <p className="text-center text-xs leading-relaxed text-muted-foreground">
            No account yet?{" "}
            <Link
              to="/onboarding"
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              Register your agrovet
            </Link>
          </p>
        </div>
      </AuthCard>
    </AuthShell>
  );
}
