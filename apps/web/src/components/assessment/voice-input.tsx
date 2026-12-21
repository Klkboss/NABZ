"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePreferences } from "@/components/preferences";
import { sampleTranscript, transcribeAudio } from "@/lib/assist-client";
import { maxAudioBytes, type AssistStatus } from "@/lib/assist-contract";
import type { CopyKey } from "@/lib/i18n";
import { useAssessment } from "./assessment-provider";

type Recording = { blob: Blob; duration: number };
type VoiceState = "idle" | "permission" | "recording" | "ready" | "processing";
const recordingLimit = 25_000;
const preferredFormats = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm", "audio/wav"];

async function pcmRecording(chunks: Blob[]): Promise<Recording> {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await new Blob(chunks).arrayBuffer());
    if (!decoded.length || decoded.duration > 30) throw new Error("Invalid recording duration");
    const rate = 16_000;
    const frames = Math.ceil(decoded.duration * rate);
    const resampler = new OfflineAudioContext(1, frames, rate);
    const source = resampler.createBufferSource(); source.buffer = decoded; source.connect(resampler.destination); source.start();
    const samples = (await resampler.startRendering()).getChannelData(0);
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    const tag = (offset: number, word: string) => { for (let i = 0; i < word.length; i++) view.setUint8(offset + i, word.charCodeAt(i)); };
    tag(0, "RIFF"); view.setUint32(4, buffer.byteLength - 8, true); tag(8, "WAVE"); tag(12, "fmt ");
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    tag(36, "data"); view.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) {
      const sample = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(44 + i * 2, sample < 0 ? sample * 32768 : sample * 32767, true);
    }
    if (buffer.byteLength > maxAudioBytes) throw new Error("Recording too large");
    return { blob: new Blob([buffer], { type: "audio/wav" }), duration: Math.ceil(samples.length / rate * 1000) };
  } finally { await context.close(); }
}

function encoded(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result.split(",")[1]) : reject(new Error("Invalid recording"));
    reader.readAsDataURL(blob);
  });
}

export function VoiceInput({ status, disabled, onBusyChange }: { status: AssistStatus | null; disabled: boolean; onBusyChange: (busy: boolean) => void }) {
  const { t } = usePreferences();
  const { language, setText, setVoiceUnresolved } = useAssessment();
  const [state, setState] = useState<VoiceState>("idle");
  const [message, setMessage] = useState<CopyKey | null>(null);
  const [isError, setIsError] = useState(false);
  const [consent, setConsent] = useState(false);
  const [recording, setRecording] = useState<Recording | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const operation = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const active = state === "permission" || state === "recording" || state === "processing";
  const live = status?.speech_provider === "sarvam" && status.speech_configured;

  useEffect(() => { onBusyChange(active); }, [active, onBusyChange]);
  useEffect(() => () => {
    operation.current++;
    controller.current?.abort();
    if (timer.current) clearTimeout(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
    stream.current?.getTracks().forEach((track) => track.stop());
  }, []);

  function report(key: CopyKey, error = false) { setMessage(key); setIsError(error); }

  function release() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    recorder.current = null;
  }

  function discard() {
    operation.current++;
    controller.current?.abort();
    if (recorder.current?.state === "recording") recorder.current.stop();
    release();
    setRecording(null);
    setState("idle");
    setMessage(null);
    setConsent(false);
    setVoiceUnresolved(false);
  }

  function stop() {
    if (timer.current) clearTimeout(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  async function start() {
    discard();
    const current = ++operation.current;
    setVoiceUnresolved(true);
    setState("permission");
    report("recordingPermission");
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("Microphone unavailable");
      const format = preferredFormats.find((candidate) => MediaRecorder.isTypeSupported(candidate));
      if (!format) throw new Error("Unsupported format");
      const input = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (current !== operation.current) { input.getTracks().forEach((track) => track.stop()); return; }
      stream.current = input;
      const capture = new MediaRecorder(input, { mimeType: format, audioBitsPerSecond: 64_000 });
      recorder.current = capture;
      const chunks: Blob[] = [];
      let size = 0;
      let exceeded = false;
      const started = performance.now();
      capture.ondataavailable = (event) => {
        if (current !== operation.current || exceeded) return;
        size += event.data.size;
        if (size > maxAudioBytes) { exceeded = true; stop(); return; }
        chunks.push(event.data);
      };
      capture.onerror = () => {
        if (current !== operation.current) return;
        operation.current++;
        release(); setState("idle"); report("recordingLimit", true);
      };
      capture.onstop = async () => {
        if (current !== operation.current) return;
        const duration = Math.max(1, Math.ceil(performance.now() - started));
        release();
        if (exceeded || !size || duration > 30_000) {
          setState("idle"); report("recordingLimit", true); return;
        }
        setState("processing"); report("assistWorking");
        try {
          const converted = await pcmRecording(chunks);
          if (current !== operation.current) return;
          setRecording(converted); setState("ready"); report("recordingReady");
        } catch {
          if (current !== operation.current) return;
          setState("idle"); report("recordingLimit", true);
        }
      };
      capture.start(250);
      timer.current = setTimeout(stop, recordingLimit);
      setState("recording"); report("recordingActive");
    } catch {
      if (current !== operation.current) return;
      release(); setState("idle"); report("recordingDenied", true);
    }
  }

  async function transcript(useDemo: boolean) {
    if (!useDemo && (!live || !consent || !recording)) return;
    const current = ++operation.current;
    const abort = new AbortController();
    controller.current = abort;
    setState("processing"); report("assistWorking");
    setVoiceUnresolved(true);
    try {
      const response = useDemo ? await sampleTranscript({ simulated: true, language }, abort.signal) : await transcribeAudio({
        simulated: true, language, cloud_consent: true, mime_type: "audio/wav",
        duration_ms: recording!.duration, audio_base64: await encoded(recording!.blob),
      }, abort.signal);
      if (current !== operation.current) return;
      if (!response.transcript || response.mode !== (useDemo ? "simulated" : "live")) throw new Error("No transcript");
      setText(response.transcript);
      setVoiceUnresolved(false);
      report(useDemo ? "simulatedTranscript" : "liveTranscript");
    } catch {
      if (current !== operation.current) return;
      report("assistUnavailable", true);
    } finally {
      if (current === operation.current) { setRecording(null); setState("idle"); setConsent(false); controller.current = null; }
    }
  }

  return <section aria-label={t("voiceTitle")} className="space-y-3 rounded-xl border border-border bg-background p-4">
    <h2 className="flex items-center gap-2 font-semibold"><Mic size={21} aria-hidden="true" className="text-primary" />{t("voiceTitle")}</h2>
    <p className="text-sm leading-6 text-muted-foreground">{t("voicePrivacy")}</p>
    <p className="text-sm font-medium text-primary">{t(live ? "liveSpeech" : status?.speech_provider === "demo" ? "demoSpeech" : "unavailableSpeech")}</p>
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" disabled={disabled || active || state === "ready"} onClick={() => void start()}><Mic size={17} aria-hidden="true" />{t("recordingStart")}</Button>
      {state === "recording" && <Button type="button" onClick={stop}><Square size={16} aria-hidden="true" />{t("recordingStop")}</Button>}
      {(state !== "idle" || isError) && <Button type="button" variant="outline" onClick={discard}>{t("recordingCancel")}</Button>}
      <Button type="button" variant="secondary" disabled={disabled || active || state === "ready"} onClick={() => void transcript(true)}>{t("sampleTranscript")}</Button>
    </div>
    {state === "ready" && live && <>
      <label className="flex min-h-12 items-start gap-3 text-sm"><input className="mt-1 size-5 shrink-0 accent-primary" type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />{t("cloudAudioConsent")}</label>
      <Button type="button" disabled={!consent || disabled} onClick={() => void transcript(false)}>{t("transcribe")}</Button>
    </>}
    {message && <p role={isError ? "alert" : "status"} className={isError ? "text-sm font-semibold text-danger" : "text-sm text-muted-foreground"}>{t(message)}</p>}
  </section>;
}
