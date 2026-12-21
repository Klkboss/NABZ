"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeartPulse, Menu, Moon, ShieldCheck, Sun, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { locales, type CopyKey, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { usePreferences } from "@/components/preferences";
import { Button } from "@/components/ui/button";
import { useWellbeing } from "@/components/wellbeing/wellbeing-provider";
import { CrisisScreen } from "@/components/wellbeing/support";

const links: { href: string; key: CopyKey }[] = [
  { href: "/", key: "home" }, { href: "/assessment", key: "assessment" },
  { href: "/wellbeing", key: "wellbeing" }, { href: "/facilities", key: "navFacilities" },
  { href: "/asha", key: "navAsha" }, { href: "/dashboard", key: "navDashboard" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { t, locale, setLocale, theme, setTheme } = usePreferences();
  const [menu, setMenu] = useState(false);
  const pathname = usePathname();
  const crisis = useWellbeing().state.kind === "crisis";

  function navigation(mobile = false) {
    return links.map(({ href, key }) => {
      const active = href === "/" ? pathname === href : pathname.startsWith(href);
      return (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          onClick={() => setMenu(false)}
          className={cn(
            "flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2",
            active ? "bg-muted text-primary" : "text-muted-foreground",
            mobile && "w-full min-h-12 text-base",
          )}
        >
          {t(key)}
        </Link>
      );
    });
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main-content" className="skip-link">{t("skip")}</a>
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-2 px-4 py-3 sm:px-8">
          <Link href="/" aria-label="NABZ" onClick={() => setMenu(false)} className="flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-primary text-primary-foreground">
              <HeartPulse size={24} strokeWidth={2.25} aria-hidden="true" />
            </span>
            <span className="text-2xl font-bold tracking-[-0.06em] text-foreground">nabz<span className="text-primary">.</span></span>
          </Link>
          {!crisis && <nav className="hidden items-center gap-0.5 xl:flex" aria-label={t("navigation")}>
            {navigation()}
          </nav>}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <label className="sr-only" htmlFor="locale">{t("language")}</label>
            <select id="locale" value={locale} onChange={(event) => setLocale(event.target.value as Locale)}
              className="min-h-11 max-w-[110px] rounded-lg border border-border bg-card px-2 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 sm:px-3">
              {locales.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
            <Button variant="ghost" className="size-11 min-h-11 shrink-0 p-0" type="button"
              aria-label={t(theme === "light" ? "darkTheme" : "lightTheme")}
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
              {theme === "light" ? <Moon size={21} aria-hidden="true" /> : <Sun size={21} aria-hidden="true" />}
            </Button>
            {!crisis && <Button variant="outline" className="size-11 min-h-11 shrink-0 p-0 xl:hidden" type="button"
              aria-label={t(menu ? "closeMenu" : "openMenu")} aria-expanded={menu} aria-controls="mobile-navigation"
              onClick={() => setMenu((previous) => !previous)}>
              {menu ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
            </Button>}
          </div>
        </div>
        {!crisis && <nav id="mobile-navigation" aria-label={t("navigation")} className={cn(
          "mx-auto max-w-[1280px] space-y-1 border-t border-border px-4 py-3 sm:px-8 xl:hidden",
          !menu && "hidden",
        )}>
          {navigation(true)}
        </nav>}
      </header>
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">{crisis ? <CrisisScreen /> : children}</main>
      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-6 text-sm text-muted-foreground sm:px-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2"><HeartPulse size={19} className="text-primary" aria-hidden="true" />
            <span><strong className="font-semibold text-foreground">{t("team")}</strong> · Uday Chahal &amp; Kushagra Chauhan</span>
          </div>
          <span>SnowCode 2026 · AI for Healthcare</span>
          <span className="flex items-center gap-2"><ShieldCheck size={16} className="shrink-0 text-primary" aria-hidden="true" />{t("fictionalOnly")}</span>
        </div>
      </footer>
    </div>
  );
}
