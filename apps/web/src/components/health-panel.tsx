"use client";

import { useEffect, useState } from "react";
import { Database, Server, RefreshCw, CircleCheck, CircleAlert, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { healthSchema, type Health } from "@/lib/health";
import { usePreferences } from "@/components/preferences";

export function HealthPanel() {
  const { t } = usePreferences();
  const [report, setReport] = useState<Health | null>(null);
  const [check, setCheck] = useState(0);
  const [pending, setPending] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      let nextReport: Health;
      try {
        const response = await fetch("/api/health", {
          cache: "no-store",
          signal: controller.signal,
        });
        nextReport = healthSchema.parse(await response.json());
      } catch {
        nextReport = { status: "unreachable" };
      }
      if (!controller.signal.aborted) {
        setReport(nextReport);
        setPending(false);
      }
    }
    void refresh();
    return () => controller.abort();
  }, [check]);

  const connected = report !== null && report.status !== "unreachable";
  const ready = report?.status === "ok";
  const StatusIcon = pending ? LoaderCircle : ready ? CircleCheck : CircleAlert;
  const statusText = pending ? t("checkingConnection") : ready ? t("systemsOperational") : t("serviceAttention");

  return (
    <Card className="p-5 sm:p-6" aria-labelledby="health-heading">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{t("systemStatus")}</p>
          <h2 id="health-heading" className="mt-1 text-2xl font-bold tracking-tight">{t("healthHeading")}</h2>
        </div>
        <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-primary">{t("prototype")}</span>
      </div>

      <div role="status" aria-live="polite" className="my-6 rounded-xl bg-muted/60 p-4">
        <p className="flex items-center gap-2 font-semibold">
          <StatusIcon aria-hidden="true" size={20} className={pending ? "animate-spin text-primary" : ready ? "text-success" : "text-warning"} />
          {statusText}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {pending ? t("checkingDetails") : ready ? t("healthyDetails") : connected ? t("degradedDetails") : t("unreachableDetails")}
        </p>
      </div>

      <dl className="divide-y divide-border border-y border-border text-sm" aria-label={t("systemStatus")}>
        <div className="flex items-center justify-between gap-4 py-3">
          <dt className="flex items-center gap-3 text-muted-foreground"><Server aria-hidden="true" size={18} className="shrink-0" /> {t("backend")}</dt>
          <dd className="text-right font-semibold">{pending ? t("checking") : connected ? t("connected") : t("unreachable")}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-3">
          <dt className="flex items-center gap-3 text-muted-foreground"><Database aria-hidden="true" size={18} className="shrink-0" /> {t("database")}</dt>
          <dd className="text-right font-semibold">{pending ? t("checking") : ready ? t("ready") : connected ? t("unavailable") : t("unknown")}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-3">
          <dt className="text-muted-foreground">{t("apiVersion")}</dt>
          <dd className="font-semibold">{!pending && connected ? report.version : "—"}</dd>
        </div>
      </dl>

      <Button
        className="mt-6 w-full"
        disabled={pending}
        onClick={() => { setPending(true); setCheck((previous) => previous + 1); }}
      >
        <RefreshCw size={16} aria-hidden="true" /> {t("checkConnection")}
      </Button>
      <p className="mt-3 text-center text-xs text-muted-foreground">{t("noKeys")}</p>
    </Card>
  );
}
