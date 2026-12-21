"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePreferences } from "@/components/preferences";
import { approvedSpeech, assistStatus } from "@/lib/assist-client";
import type { CopyKey } from "@/lib/i18n";

type Playback = "idle" | "loading" | "playing" | "paused";

export function SpeechControl({ templateId, text }: { templateId: string; text: string }) {
  const { locale, t } = usePreferences();
  const [state, setState] = useState<Playback>("idle");
  const [consent, setConsent] = useState(false);
  const [cloud, setCloud] = useState(false);
  const [message, setMessage] = useState<CopyKey | null>(null);
  const [fallback, setFallback] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void assistStatus(controller.signal).then((status) => setCloud(status.speech_provider === "sarvam" && status.speech_configured)).catch(() => {});
    return () => {
      controller.abort(); request.current?.abort();
      if (audio.current) { audio.current.pause(); audio.current.src = ""; }
      if (url.current) URL.revokeObjectURL(url.current);
      if (utterance.current) window.speechSynthesis?.cancel();
    };
  }, []);

  function clear() {
    request.current?.abort(); request.current = null;
    if (audio.current) { audio.current.onended = null; audio.current.onerror = null; audio.current.pause(); audio.current.src = ""; audio.current = null; }
    if (url.current) { URL.revokeObjectURL(url.current); url.current = null; }
    if (utterance.current) { utterance.current.onend = null; utterance.current.onerror = null; window.speechSynthesis?.cancel(); utterance.current = null; }
  }

  function finish(error = false) {
    clear(); setState("idle");
    if (error) setMessage("speechTextOnly");
  }

  async function play() {
    clear();
    const controller = new AbortController();
    request.current = controller;
    setState("loading"); setMessage("assistWorking"); setFallback(false);
    try {
      const result = await approvedSpeech({ simulated: true, template_id: templateId, language: locale, cloud_consent: consent }, controller.signal);
      if (controller.signal.aborted) return;
      if (result.text !== text) throw new Error("Template mismatch");
      if (result.mode === "live" && result.audio_base64) {
        const bytes = Uint8Array.from(atob(result.audio_base64), (char) => char.charCodeAt(0));
        url.current = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
        const player = new Audio(url.current); audio.current = player;
        player.onended = () => finish(); player.onerror = () => finish(true);
        await player.play();
        if (controller.signal.aborted) return;
        setState("playing"); setMessage("speechLive");
        return;
      }
      if (result.mode !== "device") throw new Error("Unavailable speech");
      setFallback(Boolean(result.failure && result.failure !== "consent_required"));
      const synth = window.speechSynthesis;
      if (!synth || typeof SpeechSynthesisUtterance === "undefined") throw new Error("Device unavailable");
      const voice = synth.getVoices().find((candidate) => candidate.localService && candidate.lang.toLowerCase().startsWith(locale));
      if (!voice) throw new Error("No installed local voice");
      const spoken = new SpeechSynthesisUtterance(result.text);
      spoken.voice = voice; spoken.lang = voice.lang;
      utterance.current = spoken;
      spoken.onend = () => finish(); spoken.onerror = () => finish(true);
      synth.speak(spoken); setState("playing"); setMessage("speechLocal");
    } catch {
      if (!controller.signal.aborted) finish(true);
    }
  }

  function pause() {
    if (audio.current) audio.current.pause();
    else if (utterance.current) window.speechSynthesis.pause();
    setState("paused");
  }
  async function resume() {
    try {
      if (audio.current) await audio.current.play();
      else if (utterance.current) window.speechSynthesis.resume();
      setState("playing");
    } catch { finish(true); }
  }

  return <div className="my-3 space-y-2 text-sm">
    {cloud && state === "idle" && <label className="flex min-h-11 items-center gap-2 text-muted-foreground"><input type="checkbox" className="size-5 shrink-0 accent-primary" checked={consent} onChange={(event) => setConsent(event.target.checked)} />{t("cloudSpeechConsent")}</label>}
    <div className="flex flex-wrap items-center gap-2">
      {state === "idle" && <Button type="button" variant="outline" onClick={() => void play()}><Volume2 size={17} aria-hidden="true" />{t("speechPlay")}</Button>}
      {state === "playing" && <Button type="button" variant="outline" onClick={pause}>{t("speechPause")}</Button>}
      {state === "paused" && <Button type="button" variant="outline" onClick={() => void resume()}>{t("speechResume")}</Button>}
      {state !== "idle" && <Button type="button" variant="outline" onClick={() => { finish(); setMessage(null); }}>{t("speechStop")}</Button>}
    </div>
    {fallback && <p className="text-muted-foreground">{t("speechFallback")}</p>}
    {message && <p role="status" className="text-muted-foreground">{t(message)}</p>}
  </div>;
}
