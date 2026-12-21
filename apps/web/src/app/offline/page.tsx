export default function OfflinePage() {
  return <section className="mx-auto max-w-xl space-y-5 px-4 py-12">
    <h1 className="text-3xl font-bold">Offline / ऑफ़लाइन</h1>
    <p>Open the cached ASHA workspace for supported fictional encounters. Other workflows require a connection to the local services.</p>
    <p>समर्थित काल्पनिक मामलों के लिए आशा कार्यक्षेत्र खोलें।</p>
    {/* Ordinary document navigation works without Next.js route data. */}
    <a href="/asha" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-primary-foreground">Open ASHA / आशा खोलें</a>
  </section>;
}
