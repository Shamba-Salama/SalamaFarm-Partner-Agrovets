import { Link } from "@tanstack/react-router";
import type { SVGProps } from "react";

import { BrandLogo } from "@/components/BrandLogo";

const COMPANY_LINKS = [
  { label: "About", href: "#about" },
  { label: "Features", href: "#features" },
  { label: "Contact", href: "mailto:partners@salamafarm.com" },
  { label: "Privacy Policy", href: "#privacy" },
  { label: "Terms", href: "#terms" },
] as const;

const PLATFORM_LINKS = [
  { label: "Agrovet Dashboard", to: "/login" as const },
  { label: "Product Management", to: "/login" as const },
  { label: "Orders", to: "/login" as const },
  { label: "Farmer Communication", to: "/login" as const },
] as const;

const SOCIAL_LINKS = [
  { label: "TikTok", href: "https://www.tiktok.com/@salamafarm", Icon: TikTokIcon },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/salamafarm", Icon: LinkedInIcon },
  { label: "X / Twitter", href: "https://x.com/salamafarm", Icon: XIcon },
  { label: "Instagram", href: "https://www.instagram.com/salamafarm", Icon: InstagramIcon },
  { label: "Facebook", href: "https://www.facebook.com/salamafarm", Icon: FacebookIcon },
] as const;

export function SiteFooter() {
  return (
    <footer className="relative z-10 border-t border-primary/10 bg-sidebar text-sidebar-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[1.2fr_1fr_1fr] lg:gap-12 lg:px-12 lg:py-14">
        <div className="max-w-sm">
          <BrandLogo tone="sidebar" markClassName="h-10" />
          <p className="mt-4 text-sm leading-6 text-sidebar-foreground/75">
            Salama Farm Technologies — helping agrovet partners manage products, serve farmers, and
            grow with confidence.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {SOCIAL_LINKS.map(({ label, href, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="grid h-9 w-9 place-items-center rounded-full border border-sidebar-border bg-sidebar-accent/50 text-sidebar-foreground/85 transition hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              >
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-xs font-bold tracking-[0.16em] text-sidebar-foreground/55 uppercase">
            Company
          </h2>
          <ul className="mt-4 space-y-2.5">
            {COMPANY_LINKS.map((item) => (
              <li key={item.label}>
                <a
                  href={item.href}
                  className="text-sm text-sidebar-foreground/80 transition hover:text-sidebar-foreground"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-bold tracking-[0.16em] text-sidebar-foreground/55 uppercase">
            Platform
          </h2>
          <ul className="mt-4 space-y-2.5">
            {PLATFORM_LINKS.map((item) => (
              <li key={item.label}>
                <Link
                  to={item.to}
                  className="text-sm text-sidebar-foreground/80 transition hover:text-sidebar-foreground"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-sidebar-border/80">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-5 text-xs text-sidebar-foreground/60 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <p>© 2026 Salama Farm Technologies. All rights reserved.</p>
          <p>Rooted in community. Growing with partners.</p>
        </div>
      </div>

      {/* Placeholder anchors for Privacy / Terms until dedicated pages exist */}
      <div id="privacy" className="sr-only" aria-hidden>
        Privacy Policy
      </div>
      <div id="terms" className="sr-only" aria-hidden>
        Terms
      </div>
    </footer>
  );
}

type IconProps = SVGProps<SVGSVGElement> & { className?: string };

function TikTokIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .56.04.82.12v-3.4a6.22 6.22 0 0 0-.82-.06A6.33 6.33 0 0 0 3.16 15.3a6.33 6.33 0 0 0 6.33 6.33 6.33 6.33 0 0 0 6.33-6.33V8.7a8.18 8.18 0 0 0 4.77 1.52V6.84a4.85 4.85 0 0 1-1-.15Z" />
    </svg>
  );
}

function LinkedInIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M4.98 3.5C4.98 4.88 3.88 6 2.5 6S0 4.88 0 3.5 1.12 1 2.5 1s2.48 1.12 2.48 2.5zM.5 8.5h4V23h-4V8.5zM8.5 8.5h3.8v2h.05c.53-1 1.84-2.05 3.79-2.05 4.05 0 4.8 2.67 4.8 6.15V23h-4v-6.6c0-1.57-.03-3.59-2.19-3.59-2.19 0-2.53 1.71-2.53 3.48V23h-3.92V8.5z" />
    </svg>
  );
}

function XIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M18.244 2H21.5l-7.5 8.57L22.5 22h-6.59l-5.16-6.74L5.1 22H1.84l8.03-9.17L1.5 2h6.75l4.66 6.16L18.244 2zm-1.16 18h1.82L7.08 3.94H5.13L17.084 20z" />
    </svg>
  );
}

function InstagramIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7zm5 3.5A4.5 4.5 0 1 1 7.5 12 4.5 4.5 0 0 1 12 7.5zm0 2A2.5 2.5 0 1 0 14.5 12 2.5 2.5 0 0 0 12 9.5zM17.75 6.25a1 1 0 1 1-1 1 1 1 0 0 1 1-1z" />
    </svg>
  );
}

function FacebookIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M14 9h3V6h-3c-2.2 0-4 1.8-4 4v2H7v3h3v7h3v-7h3.1l.9-3H13v-2c0-.6.4-1 1-1z" />
    </svg>
  );
}
