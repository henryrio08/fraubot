"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AudioLines, BookOpen, Check, Copy, Download, Headphones, HelpCircle, Keyboard, LoaderCircle, Mic, Play, RotateCcw, Settings2, Square, Trash2, Volume2, X, Bookmark } from "lucide-react";
import { consumeEvents, partialResult, validResult } from "../lib/assist.mjs";
import { demoAnswer, samples, type Mode, type Answer } from "../lib/demo";
import { DEFAULT_RESPONSE_LENGTH, RESPONSE_LENGTHS, isResponseLength, type ResponseLength } from "../lib/reply-length.mjs";
import RoomChat from "../components/room-chat";
import GuestEntry from "../components/guest-entry";
import { SpeakerTurns, followsSpeaker } from "../lib/speaker-follow.mjs";

type Turn = { id: string; text: string; time: string; source: "live" | "typed" | "demo"; sample?: number; answer?: Answer; mode?: Mode; length?: ResponseLength; busy?: boolean; error?: string; duration?: number; saved?: boolean; speaker?: string; mixed?: boolean; session?: string; ordinal?: number };
type Config = { configured: boolean; signedIn: boolean; authMode?: "chatgpt" | "nickname"; provider: string; limits?: { replies: number; listeningSessions: number; sessionMinutes: number } };
type Tab = "desk" | "notes" | "audio";
type HumorStyle = "dry" | "chaos";
type LearnerLevel = "A1" | "A2" | "B1";
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: any) => void) | null; onerror: ((event: any) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void; abort: () => void };
const modes: { id: Mode; title: string; emoji: string }[] = [
  { id: "funny", title: "frau destroyer", emoji: "" },
  { id: "gibberish", title: "gibberish", emoji: "" },
  { id: "fluent", title: "tryhard", emoji: "" },
  { id: "natural", title: "normal", emoji: "" },
];
const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const uid = () => crypto.randomUUID();

export default function Desk() {
  const [tab, setTab] = useState<Tab>("desk"); const [mode, setMode] = useState<Mode>("funny");
  const [humorStyle, setHumorStyle] = useState<HumorStyle>("dry");
  const [learnerLevel, setLearnerLevel] = useState<LearnerLevel>("A2");
  const preferencesRef = useRef<{ humorStyle: HumorStyle; level: LearnerLevel }>({ humorStyle: "dry", level: "A2" });
  const [responseLength, setResponseLength] = useState<ResponseLength>(DEFAULT_RESPONSE_LENGTH); const lengthRef = useRef<ResponseLength>(DEFAULT_RESPONSE_LENGTH);
  const [turns, setTurns] = useState<Turn[]>([]); const turnsRef = useRef<Turn[]>([]);
  const [selected, setSelected] = useState<string | null>(null); const [partial, setPartial] = useState("");
  const [config, setConfig] = useState<Config | null>(null); const [settings, setSettings] = useState(false); const [help, setHelp] = useState(false);
  const configRef = useRef<Config | null>(null); const [guestEntry, setGuestEntry] = useState(false);
  const pendingReply = useRef<{ turn: Turn; mode: Mode; length: ResponseLength; fresh: boolean } | null>(null);
  const [listening, setListening] = useState(false); const [connecting, setConnecting] = useState(false); const [demoRunning, setDemoRunning] = useState(false);
  const [shouting, setShouting] = useState(false); const shoutRef = useRef<HTMLAudioElement | null>(null);
  const [typed, setTyped] = useState(false); const [input, setInput] = useState(""); const [notice, setNotice] = useState("");
  const [level, setLevel] = useState(0); const [testing, setTesting] = useState(false); const [noise, setNoise] = useState(true);
  const [engine, setEngine] = useState<"meta" | "browser">("meta"); const [speakers, setSpeakers] = useState(true); const [autoReply, setAutoReply] = useState(true);
  const [follow, setFollow] = useState("choose"); const followRef = useRef("choose"); const speakerSession = useRef("");
  const [reference, setReference] = useState<{ name: string; url: string } | null>(null); const [copied, setCopied] = useState(false); const [speaking, setSpeaking] = useState(false); const speechRef = useRef<SpeechSynthesisUtterance | null>(null); const [elapsed, setElapsed] = useState(0);
  const modeRef = useRef(mode); const autoRef = useRef(autoReply); const liveRef = useRef(false); const demoIndex = useRef(0); const sequenceRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null); const contextRef = useRef<AudioContext | null>(null); const socketRef = useRef<WebSocket | null>(null);
  const recognitionRef = useRef<Recognition | null>(null); const meterRef = useRef(0); const requestRef = useRef<AbortController | null>(null);
  const demoTimers = useRef<ReturnType<typeof setTimeout>[]>([]); const scrollRef = useRef<HTMLDivElement>(null); const referenceRef = useRef<string | null>(null); const startingRef = useRef(false); const sessionGeneration = useRef(0);

  const updateTurns = (fn: (items: Turn[]) => Turn[]) => { const next = fn(turnsRef.current); turnsRef.current = next; setTurns(next); };
  const patchTurn = (id: string, patch: Partial<Turn>) => updateTurns(items => items.map(t => t.id === id ? { ...t, ...patch } : t));
  useEffect(() => { modeRef.current = mode; }, [mode]); useEffect(() => { autoRef.current = autoReply; }, [autoReply]);
  useEffect(() => { try { const saved = localStorage.getItem("fraubot-response-length"); if (isResponseLength(saved)) { setResponseLength(saved); lengthRef.current = saved; } } catch {} }, []);
  useEffect(() => { try {
    const saved = JSON.parse(localStorage.getItem("fraubot-reply-preferences") || "{}");
    if (saved?.humorStyle === "dry" || saved?.humorStyle === "chaos") { setHumorStyle(saved.humorStyle); preferencesRef.current.humorStyle = saved.humorStyle; }
    if (["A1", "A2", "B1"].includes(saved?.level)) { setLearnerLevel(saved.level); preferencesRef.current.level = saved.level; }
  } catch {} }, []);
  async function refreshConfig() { const response = await fetch("/api/config", { cache: "no-store" }); if (!response.ok) throw new Error("Connection check failed. Try refreshing."); const value = await response.json() as Config; if (typeof value.configured !== "boolean") throw new Error("Connection check failed."); configRef.current = value; setConfig(value); }
  useEffect(() => { void refreshConfig().catch(() => setNotice("Connection check failed. Try refreshing.")); }, []);
  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [turns.length, partial]);
  useEffect(() => { if (!listening) return; const start = Date.now(); const timer = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000); return () => clearInterval(timer); }, [listening]);
  useEffect(() => () => { liveRef.current = false; sessionGeneration.current++; requestRef.current?.abort(); if (speechRef.current) window.speechSynthesis?.cancel(); speechRef.current = null; shoutRef.current?.pause(); demoTimers.current.forEach(clearTimeout); recognitionRef.current?.abort(); streamRef.current?.getTracks().forEach(t => t.stop()); socketRef.current?.close(); void contextRef.current?.close(); cancelAnimationFrame(meterRef.current); if (referenceRef.current) URL.revokeObjectURL(referenceRef.current); }, []);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(""), 8500); return () => clearTimeout(timer); }, [notice]);
  useEffect(() => { if (!settings && !help) return; const handler = (e: KeyboardEvent) => { if (e.key === "Escape") { setSettings(false); setHelp(false); } }; window.addEventListener("keydown", handler); return () => window.removeEventListener("keydown", handler); }, [settings, help]);

  function stopDemo() { demoTimers.current.forEach(clearTimeout); demoTimers.current = []; setDemoRunning(false); setPartial(""); }
  function stopCapture(graceful = true) {
    liveRef.current = false; startingRef.current = false; sessionGeneration.current++;
    recognitionRef.current?.abort(); recognitionRef.current = null;
    streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null;
    cancelAnimationFrame(meterRef.current); setLevel(0); void contextRef.current?.close(); contextRef.current = null;
    const socket = socketRef.current; socketRef.current = null;
    if (socket?.readyState === WebSocket.OPEN && graceful) { socket.send(JSON.stringify({ type: "endStream" })); setTimeout(() => socket.close(), 5000); }
    else socket?.close();
    setListening(false); setConnecting(false); setTesting(false);
  }
  async function attachMicrophone() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Microphone access needs HTTPS and a supported browser.");
    const generation = sessionGeneration.current;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: noise, autoGainControl: true, echoCancellation: true }, video: false });
    if (generation !== sessionGeneration.current) { stream.getTracks().forEach(t => t.stop()); throw new Error("Session cancelled."); }
    streamRef.current = stream;
    const context = new AudioContext(); contextRef.current = context; await context.resume();
    const source = context.createMediaStreamSource(stream); const analyser = context.createAnalyser(); analyser.fftSize = 256; source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    function meter() { analyser.getByteTimeDomainData(data); const rms = Math.sqrt(data.reduce((sum, n) => sum + ((n - 128) / 128) ** 2, 0) / data.length); setLevel(Math.min(1, rms * 5)); meterRef.current = requestAnimationFrame(meter); }
    meter(); stream.getAudioTracks()[0].onended = () => stopCapture(false);
    return { context, source };
  }
  function changeResponseLength(value: string) {
    if (!isResponseLength(value)) return;
    setResponseLength(value); lengthRef.current = value;
    try { localStorage.setItem("fraubot-response-length", value); } catch {}
    const current = turnsRef.current.find(t => t.id === selected) || turnsRef.current.at(-1);
    if (current?.source === "demo") void analyze(current, modeRef.current, value);
  }
  function changePreferences(next: Partial<{ humorStyle: HumorStyle; level: LearnerLevel }>) {
    preferencesRef.current = { ...preferencesRef.current, ...next };
    setHumorStyle(preferencesRef.current.humorStyle); setLearnerLevel(preferencesRef.current.level);
    try { localStorage.setItem("fraubot-reply-preferences", JSON.stringify(preferencesRef.current)); } catch {}
    const current = turnsRef.current.find(t => t.id === selected) || turnsRef.current.at(-1);
    if (current?.source === "demo") void analyze(current);
  }
  function changeFollow(value: string) {
    followRef.current = value; setFollow(value);
    requestRef.current?.abort();
    updateTurns(items => items.map(t => t.busy ? { ...t, busy: false, answer: undefined } : t));
    const latest = turnsRef.current.filter(t => followsSpeaker(t, speakerSession.current, value)).at(-1);
    setSelected(latest?.id || null);
    if (latest && latest.source === "live" && !latest.answer && autoRef.current) void analyze(latest);
  }
  async function analyze(turn: Turn, chosen = modeRef.current, length = lengthRef.current, fresh = false) {
    if (!followsSpeaker(turn, speakerSession.current, followRef.current)) return;
    if (turn.source !== "demo" && configRef.current?.authMode === "nickname" && !configRef.current.signedIn) { pendingReply.current = { turn, mode: chosen, length, fresh }; setGuestEntry(true); return; }
    stopSpeech();
    requestRef.current?.abort();
    updateTurns(items => items.map(t => t.busy ? { ...t, busy: false } : t));
    if (turn.source === "demo") { patchTurn(turn.id, { answer: demoAnswer(turn.sample || 0, chosen, length, preferencesRef.current.humorStyle), mode: chosen, length, busy: false, error: undefined }); return; }
    const controller = new AbortController(); requestRef.current = controller;
    patchTurn(turn.id, { busy: true, error: undefined, mode: chosen, length, answer: undefined }); const start = performance.now();
    let resultText = ""; let completed = false;
    try {
      const response = await fetch("/api/assist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: turn.text, mode: chosen, length, ...preferencesRef.current, fresh, previousReply: fresh ? turn.answer?.german || "" : "", context: turnsRef.current.slice(0, turnsRef.current.findIndex(t => t.id === turn.id)).filter(t => t.source !== "demo" && followsSpeaker(t, speakerSession.current, followRef.current)).slice(-4).map(t => t.text) }), signal: controller.signal });
      if (!response.ok) { const err = await response.json() as { error?: string }; throw new Error(err.error || "Could not generate a reply."); }
      if (!response.body) throw new Error("The response was empty.");
      await consumeEvents(response.body, (event: any) => {
        if (controller.signal.aborted || requestRef.current !== controller) return;
        if (event.type === "response.output_text.delta") { resultText += event.delta; patchTurn(turn.id, { answer: partialResult(resultText) as Answer }); }
        if (event.type === "response.completed") completed = true;
        if (["response.failed", "response.incomplete", "error"].includes(event.type)) throw new Error("The reply could not finish. Please retry.");
      });
      if (controller.signal.aborted || requestRef.current !== controller) return;
      if (!completed) throw new Error("The connection closed before the reply finished. Please retry.");
      const answer = JSON.parse(resultText); if (!validResult(answer)) throw new Error("The reply was incomplete. Please retry.");
      patchTurn(turn.id, { answer, busy: false, duration: performance.now() - start });
    } catch (error) { if (!controller.signal.aborted && requestRef.current === controller) patchTurn(turn.id, { busy: false, answer: undefined, error: error instanceof Error ? error.message : "Connection interrupted." }); }
  }
  function addFinal(text: string, source: Turn["source"] = "live", speaker?: string, sample?: number, ordinal = ++sequenceRef.current, preservePartial = false) {
    if (!text.trim()) return;
    const turn: Turn = { id: uid(), text: text.trim(), time: now(), source, sample, speaker, ordinal, session: source === "live" ? speakerSession.current : undefined };
    const isLatest = !turnsRef.current.some(t => (t.ordinal || 0) > ordinal);
    updateTurns(items => [...items, turn].sort((a, b) => (a.ordinal || 0) - (b.ordinal || 0)).slice(-80));
    if (!preservePartial) setPartial("");
    if (isLatest && followsSpeaker(turn, speakerSession.current, followRef.current)) { setSelected(turn.id); if (autoRef.current || source !== "live") void analyze(turn); }
  }
  async function startSession() {
    stopSpeech();
    if (listening || connecting || demoRunning) { stopDemo(); stopCapture(); return; }
    if (startingRef.current) return;
    if (!config?.signedIn) { if (config?.authMode === "nickname") setGuestEntry(true); else setNotice("Sign in to use live translation and replies."); return; }
    if (engine === "meta" && !config?.configured) { setSettings(true); return; }
    startingRef.current = true; setConnecting(true); setNotice(""); stopDemo();
    speakerSession.current = uid();
    const nextFollow = engine === "browser" || !speakers || followRef.current === "all" ? "all" : "choose";
    followRef.current = nextFollow; setFollow(nextFollow); setSelected(null);
    try {
      const { context, source } = await attachMicrophone();
      if (!startingRef.current) return;
      if (engine === "browser") {
        const Constructor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (!Constructor) throw new Error("Browser captions are unavailable here. Use Chrome or connect Meta speech.");
        const recognition: Recognition = new Constructor(); recognitionRef.current = recognition;
        recognition.lang = "de-DE"; recognition.continuous = true; recognition.interimResults = true;
        recognition.onresult = event => { let interim = ""; for (let i = event.resultIndex; i < event.results.length; i++) { if (event.results[i].isFinal) addFinal(event.results[i][0].transcript); else interim += event.results[i][0].transcript; } setPartial(interim); };
        recognition.onerror = event => { if (["aborted", "no-speech"].includes(event.error)) return; setNotice("Speech recognition stopped: " + event.error + ". Check microphone permissions or try Meta speech."); stopCapture(false); };
        recognition.onend = () => { if (liveRef.current) { try { recognition.start(); } catch { stopCapture(false); } } };
        liveRef.current = true; recognition.start(); setListening(true); setConnecting(false); setElapsed(0);
      } else {
        await context.audioWorklet.addModule("/pcm-worklet.js");
        const socket = new WebSocket(`${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/api/speech?speakers=${speakers ? "1" : "0"}`); socketRef.current = socket;
        let ready = false; const attribution = new SpeakerTurns(); const ids = new Map<number, string>(); const ordering = new Map<number, number>(); let currentTurn = 0;
        const session = speakerSession.current;
        const timer = setTimeout(() => { if (!ready) { setNotice("Speech connection timed out. Check Meta API access and school network settings."); stopCapture(false); } }, 20000);
        socket.onmessage = event => {
          try {
            const message = JSON.parse(event.data);
            if (speakerSession.current !== session || (message.type === "ready" && socketRef.current !== socket)) return;
            if (message.type === "ready") {
              ready = true; clearTimeout(timer); liveRef.current = true; setListening(true); setConnecting(false); setElapsed(0);
              const node = new AudioWorkletNode(context, "pcm-stream"); const silent = context.createGain(); silent.gain.value = 0;
              source.connect(node); node.connect(silent).connect(context.destination);
              node.port.onmessage = e => { if (liveRef.current && socket.readyState === WebSocket.OPEN) { if (socket.bufferedAmount > 240000) { setNotice("The network is falling behind. Session stopped to avoid delayed captions."); stopCapture(false); } else socket.send(e.data); } };
            } else if (message.type === "speechStart") { currentTurn = message.turnId; ordering.set(currentTurn, ++sequenceRef.current); }

            else if (message.type === "transcript") setPartial(message.transcript || "");
            else if (message.type === "speechComplete" && !speakers) { addFinal(message.transcript, "live", undefined, undefined, ordering.get(message.turnId), message.turnId !== currentTurn); ordering.delete(message.turnId); }
            else if (message.type === "error") { setNotice(message.message || "Speech service error."); stopCapture(false); }
            if (speakers) for (const result of attribution.accept(message)) {
              let id = ids.get(result.turnId);
              if (!id) {
                id = uid(); ids.set(result.turnId, id);
                const turn: Turn = { id, text: result.text, source: "live", time: now(), session, speaker: result.speaker, mixed: result.mixed, ordinal: ordering.get(result.turnId) || ++sequenceRef.current };
                updateTurns(items => [...items, turn].sort((a, b) => (a.ordinal || 0) - (b.ordinal || 0)).slice(-80));
              } else patchTurn(id, { speaker: result.speaker, mixed: result.mixed });
              if (message.type === "speechComplete" && message.turnId === currentTurn) setPartial("");
              const turn = turnsRef.current.find(t => t.id === id);
              if (!turn) continue;
              if (!followsSpeaker(turn, session, followRef.current)) {
                if (turn.busy) { requestRef.current?.abort(); patchTurn(turn.id, { busy: false, answer: undefined }); }
                continue;
              }
              const latest = turnsRef.current.filter(t => followsSpeaker(t, session, followRef.current)).at(-1);
              if (latest?.id === turn.id && autoRef.current && !turn.answer && !turn.busy) { setSelected(turn.id); void analyze(turn); }
            }
          } catch { setNotice("An unreadable speech event was received."); }
        };
        socket.onerror = () => { if (speakerSession.current !== session) return; clearTimeout(timer); setNotice("Could not connect to Meta speech. Check the API key, model access, and network."); stopCapture(false); };
        socket.onclose = event => { clearTimeout(timer); if (socketRef.current === socket) { const wasLive = liveRef.current; stopCapture(false); if (wasLive && event.code !== 1000) setNotice("The speech connection dropped. Your transcript is still here; start again to reconnect."); } };
      }
    } catch (error) { stopCapture(false); setNotice(error instanceof Error ? error.message : "Could not start the microphone."); }
  }
  function runDemo() {
    stopSpeech();
    stopCapture(false); stopDemo(); setTab("desk"); setDemoRunning(true); const sample = demoIndex.current++ % samples.length;
    const words = samples[sample].text.split(" ");
    words.forEach((_, i) => demoTimers.current.push(setTimeout(() => setPartial(words.slice(0, i + 1).join(" ")), 110 * (i + 1))));
    demoTimers.current.push(setTimeout(() => { addFinal(samples[sample].text, "demo", undefined, sample); setDemoRunning(false); }, 110 * words.length + 400));
  }
  function clearSession() { stopSpeech(); stopDemo(); stopCapture(false); requestRef.current?.abort(); updateTurns(() => []); setSelected(null); setPartial(""); setElapsed(0); speakerSession.current = ""; if (followRef.current !== "all") { followRef.current = "choose"; setFollow("choose"); } setNotice("Cleared."); }
  function submitTyped(e: FormEvent) { e.preventDefault(); if (!input.trim()) return; addFinal(input, "typed"); setInput(""); setTyped(false); }
  const active = turns.find(t => t.id === selected && followsSpeaker(t, speakerSession.current, follow)) || turns.filter(t => followsSpeaker(t, speakerSession.current, follow)).at(-1);
  const detectedSpeakers = [...new Set(turns.filter(t => t.session === speakerSession.current && t.speaker && !t.mixed).map(t => t.speaker!).concat(follow !== "all" && follow !== "choose" ? [follow] : []))]; const chosenMode = modes.find(m => m.id === mode)!;
  const modeSelect = (next: Mode) => { setMode(next); modeRef.current = next; if (active) void analyze(active, next); };
  function exportNotes() {
    const text = turns.map(t => `[${t.time}] ${t.source === "demo" ? "EXAMPLE" : "GERMAN"}: ${t.text}\n${t.answer?.translation ? "ENGLISH: " + t.answer.translation : ""}\n${t.answer?.german ? "SUGGESTED REPLY (" + t.mode + "): " + t.answer.german + "\nMEANING: " + t.answer.english : ""}`).join("\n\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" })); const link = document.createElement("a"); link.href = url; link.download = "leute-session.txt"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function copyReply() { if (!active?.answer?.german) return; try { await navigator.clipboard.writeText(active.answer.german); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setNotice("Clipboard unavailable. Select the reply text to copy it."); } }
  function stopSpeech() {
    speechRef.current = null; window.speechSynthesis?.cancel(); setSpeaking(false);
  }
  function speakReply(rate = .85) {
    if (active?.answer?.german) speakText(active.answer.german, rate);
  }
  function speakText(text: string, rate = .85) {
    if (!("speechSynthesis" in window)) { setNotice("Speech playback is unavailable in this browser."); return; }
    if (listening || connecting || testing) { setNotice("Stop the microphone before playback so it doesn’t hear itself."); return; }
    stopSpeech();
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "de-DE"; speech.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(v => v.lang.toLowerCase() === "de-de") || voices.find(v => v.lang.toLowerCase().startsWith("de"));
    if (voice) speech.voice = voice;
    speechRef.current = speech; setSpeaking(true);
    speech.onend = () => { if (speechRef.current === speech) { speechRef.current = null; setSpeaking(false); } };
    speech.onerror = event => { if (speechRef.current !== speech) return; speechRef.current = null; setSpeaking(false); if (!["canceled", "interrupted"].includes(event.error)) setNotice("German audio is unavailable here. You can still read the German reply."); };
    window.speechSynthesis.speak(speech);
  }
  function shoutLeute() {
    stopDemo();
    if (liveRef.current || startingRef.current || testing) stopCapture();
    stopSpeech();
    const audio = shoutRef.current;
    if (!audio) return;
    audio.pause(); audio.currentTime = 0; audio.volume = 1;
    void audio.play().catch(error => { if (error?.name === "AbortError") return; setShouting(false); setNotice("Couldn’t play LEUTE. Try again."); });
  }
  async function testMicrophone() { stopSpeech(); if (testing) { stopCapture(false); return; } stopCapture(false); setTesting(true); try { await attachMicrophone(); } catch (e) { stopCapture(false); setNotice(e instanceof Error ? e.message : "Microphone unavailable."); } }

  return <div className="app-shell">
    <header className="site-header">
      <div className="brand-lockup"><button className="wordmark" onClick={() => setTab("desk")} aria-label="LEUTE home">fraubot<span>_</span></button><span className="project-name">classroom soundboard</span></div>
      <nav className="utility-nav" aria-label="Tools">
        <RoomChat guestAccess={config?.authMode === "nickname"} onJoin={() => setGuestEntry(true)} />
        <button aria-label="History" title="History" className={tab === "notes" ? "utility-button selected" : "utility-button"} onClick={() => setTab(tab === "notes" ? "desk" : "notes")}><BookOpen size={18} /><span>History</span>{turns.length > 0 && <b>{turns.length}</b>}</button>
        <button aria-label="Mic check" title="Mic check" className={tab === "audio" ? "utility-button selected" : "utility-button"} onClick={() => setTab(tab === "audio" ? "desk" : "audio")}><Headphones size={18} /><span>Mic check</span></button>
        <button className="utility-button settings-button" aria-label="Settings" onClick={() => setSettings(true)}><Settings2 size={20} /></button>
      </nav>
    </header>

    <main>
      {config && !config.signedIn && <div className="sign-in-banner"><span>{config.authMode === "nickname" ? "Pick a nickname to use the mic, replies, and chat." : "Sign in for live replies and chat."}</span>{config.authMode === "nickname" ? <button className="plain-button" onClick={() => setGuestEntry(true)}>Enter</button> : <a className="plain-button" href="/signin-with-chatgpt?return_to=%2F" target="_top">Sign in</a>}</div>}
      {tab === "desk" && <>
        <section className="control-bar" aria-label="Listening controls">
          <button className={`listen-button ${listening || connecting ? "is-live" : ""}`} onClick={startSession}>
            {connecting ? <LoaderCircle className="spin" size={27} /> : listening || demoRunning ? <Square size={24} fill="currentColor" /> : <Mic size={29} />}
            {connecting ? "connecting…" : listening || demoRunning ? "stop listening" : "listen"}
          </button>
          <button className={`shout-button ${shouting ? "is-shouting" : ""}`} onClick={shoutLeute} aria-label="LEUTE" aria-busy={shouting} title="Play the LEUTE clip">LEUTE!</button>
          <div className="quick-actions">
            <button className="plain-button" onClick={() => setTyped(!typed)} aria-expanded={typed} aria-label="Type German instead"><Keyboard size={18} />Type it</button>
            <button className="plain-button" onClick={runDemo} disabled={demoRunning}><Play size={17} />Demo</button>
          </div>
          <div className="mic-status" role="status">
            <div className={`mini-meter ${demoRunning ? "demo-meter" : ""}`} aria-hidden="true">{Array.from({ length: 13 }, (_, i) => <i key={i} style={{ height: 6 + (i % 5) * 4, background: level > i / 13 ? "var(--ink)" : undefined }} />)}</div>
            <span>{listening ? "Mic is on" : connecting ? "One sec…" : demoRunning ? "Demo running" : "Mic is off"}</span>
            {listening && <time>{Math.floor(elapsed / 60).toString().padStart(2, "0")}:{(elapsed % 60).toString().padStart(2, "0")}</time>}
          </div>
        </section>

        <div className="speaker-follow">
          <label htmlFor="follow-speaker">Follow</label>
          <select id="follow-speaker" value={follow} disabled={engine !== "meta" || !speakers} onChange={e => changeFollow(e.target.value)}>
            <option value="all">All speakers</option><option value="choose">Choose a speaker…</option>
            {detectedSpeakers.map(label => <option key={label} value={label}>Speaker {label}</option>)}
          </select>
          <span role="status">{engine !== "meta" ? "Speaker selection requires Meta." : !speakers ? "Enable speaker labels in Settings." : follow === "choose" ? "Listen, then choose her speaker from the captions. Replies wait until you choose." : follow === "all" ? "Replies from everyone." : `Replies from Speaker ${follow}.`}</span>
          {engine === "meta" && <small>Labels reset each session. This filters captions; the mic still sends all audio to Meta.</small>}
        </div>

        {typed && <form className="type-form paper-panel" onSubmit={submitTyped}>
          <label htmlFor="german-input">What did they say?</label>
          <textarea id="german-input" autoFocus maxLength={2500} value={input} onChange={e => setInput(e.target.value)} placeholder="Paste some German here…" />
          <div><button type="button" className="plain-button" onClick={() => setTyped(false)}>Cancel</button><button className="solid-button" disabled={!input.trim()}>Translate</button></div>
        </form>}

        <section className="mode-picker" aria-label="Reply mode">
          {modes.map(m => <button key={m.id} className={`mode-button mode-${m.id} ${mode === m.id ? "chosen" : ""}`} onClick={() => modeSelect(m.id)} aria-pressed={mode === m.id}>
            <span><strong>{m.title}</strong><small>{m.id === "funny" ? "classroom comebacks" : m.id === "gibberish" ? "german-shaped nonsense" : m.id === "fluent" ? "absurdly overqualified" : "a regular answer"}</small></span><span className="mode-check">{mode === m.id && <Check size={14} strokeWidth={3} />}</span>
          </button>)}
        </section>
        <div className="reply-preferences">

          <label>Length<select aria-label="Reply length" value={responseLength} onChange={e => changeResponseLength(e.target.value)}>{RESPONSE_LENGTHS.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
          {mode === "funny" && <div className="delivery-picker" role="group" aria-label="Humor delivery"><span>Delivery</span><div><button aria-pressed={humorStyle === "dry"} onClick={() => changePreferences({ humorStyle: "dry" })}>dry</button><button aria-pressed={humorStyle === "chaos"} onClick={() => changePreferences({ humorStyle: "chaos" })}>chaos</button></div></div>}

        </div>

        <div className="desk-grid">
          <section className="paper-panel transcript-panel">
            <div className="panel-heading"><h1><AudioLines size={16} />transcript</h1><span className="language-tag">DE / EN</span></div>
            <div className="transcript-scroll" ref={scrollRef} role="log" aria-label="Conversation transcript" aria-live="polite">
              {!turns.length && !partial && <div className="empty-conversation"><span className="idle-caption">mic off</span><p>Listen or type a sentence.</p><button className="text-button" onClick={runDemo}>Load an example</button></div>}
              {turns.map(t => <div key={t.id} className={`speaker-turn ${!followsSpeaker(t, speakerSession.current, follow) ? "not-followed" : ""}`}>
                <button className={`transcript-turn ${active?.id === t.id ? "active" : ""}`} onClick={() => { setSelected(t.id); if (t.mode) { setMode(t.mode); modeRef.current = t.mode; } if (!t.answer && !t.busy) void analyze(t); }}>
                  <div className="turn-meta"><span>{t.source === "demo" ? "DEMO" : t.source === "typed" ? "TYPED" : t.mixed ? "MULTIPLE SPEAKERS" : t.speaker ? `SPEAKER ${t.speaker}` : speakers ? "SPEAKER PENDING" : "GERMAN"}</span><time>{t.time}</time>{t.saved && <Bookmark size={12} />}</div>
                  <p lang="de">{t.text}</p><div className="turn-translation">{t.answer?.translation || (t.busy ? "Translating…" : !followsSpeaker(t, speakerSession.current, follow) ? "Not followed" : "Click to translate")}</div>
                </button>
                {t.source === "live" && t.speaker && !t.mixed && t.session === speakerSession.current && <button className="follow-caption" aria-pressed={follow === t.speaker} onClick={() => changeFollow(t.speaker!)}>{follow === t.speaker ? `Following ${t.speaker}` : `Follow Speaker ${t.speaker}`}</button>}
              </div>)}
              {partial && <div className="transcript-turn partial"><div className="turn-meta">{demoRunning ? "DEMO · SIMULATED AUDIO" : "LISTENING"}</div><p lang="de">{partial}<span className="text-cursor" /></p></div>}
            </div>
            <div className="transcript-bottom"><span>{turns.length} {turns.length === 1 ? "line" : "lines"}</span><button className="text-button" onClick={clearSession} disabled={!turns.length && !partial}><Trash2 size={14} />Clear</button></div>
          </section>

          <section className={`reply-card mode-accent-${mode}`} aria-live="polite" aria-busy={active?.busy || false}>
            <div className="panel-heading"><h2>{chosenMode.title}</h2><span className="reply-mode-tag">reply</span></div>
            {active?.source === "demo" && <span className="example-label">PREWRITTEN DEMO</span>}
            {active?.error ? <div className="reply-error"><HelpCircle size={30} /><h3>Could not generate a reply.</h3><p>{active.error}</p><button className="solid-button" onClick={() => config?.configured ? void analyze(active) : setSettings(true)}>{config?.configured ? "Try again" : "Open settings"}</button></div> : active?.answer?.german ? <div className="answer-content">
              <p className="german-reply" lang="de">{active.answer.german}</p>
              <p className="english-reply">{active.answer.english || "Translating the reply…"}</p>
              {mode === "gibberish" && <span className="nonsense-label">Invented words. No literal translation.</span>}
            </div> : <div className="reply-empty"><h3>{active?.busy ? "Generating reply…" : follow === "choose" && engine === "meta" && speakers ? "Choose a speaker after she talks." : "No reply yet."}</h3></div>}
            <div className="reply-actions">
              <button onClick={copyReply} disabled={!active?.answer?.german}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "Copied" : "Copy"}</button>
              <button onClick={() => speaking ? stopSpeech() : speakReply()} disabled={!active?.answer?.german} aria-label={speaking ? "Stop reply audio" : "Hear the German reply"}>{speaking ? <Square size={16} /> : <Volume2 size={18} />}<span>{speaking ? "Stop" : "Hear it"}</span></button>
              <button className="regenerate" aria-label="Regenerate reply" disabled={!active || active.busy || !followsSpeaker(active, speakerSession.current, follow)} onClick={() => active && void analyze(active, modeRef.current, lengthRef.current, true)}><RotateCcw size={17} /><span>Again</span></button>
            </div>
          </section>
        </div>
      </>}


      {tab === "notes" && <section className="paper-panel notes-panel">
        <div className="panel-heading"><h1>HISTORY <span className="count">{turns.length}</span></h1><div className="heading-actions"><button className="plain-button" onClick={exportNotes} disabled={!turns.length}><Download size={16} />Save text</button><button className="icon-button" aria-label="Back to listening" onClick={() => setTab("desk")}><X size={20} /></button></div></div>
        {!turns.length ? <div className="simple-empty"><span aria-hidden="true">📋</span><h2>No history yet.</h2><button className="solid-button" onClick={() => setTab("desk")}>Back to listening</button></div> : <div className="notes-list">{turns.map(t => <article key={t.id}><div className="turn-meta">{t.source === "demo" ? "DEMO" : t.time}<button className="icon-button" aria-label={t.saved ? "Remove bookmark" : "Bookmark utterance"} onClick={() => patchTurn(t.id, { saved: !t.saved })}><Bookmark size={17} fill={t.saved ? "currentColor" : "none"} /></button></div><h3 lang="de">{t.text}</h3><p>{t.answer?.translation || "Not translated yet."}</p>{t.answer?.german && <div className="note-answer"><span>{modes.find(m => m.id === t.mode)?.title || "REPLY"}</span><p lang="de">{t.answer.german}</p><small>{t.answer.english}</small></div>}</article>)}</div>}
        <div className="notes-footer"><span>Gone when you reload. Save it if you want it.</span><button className="text-button" onClick={clearSession} disabled={!turns.length}><Trash2 size={14} />Clear</button></div>
      </section>}

      {tab === "audio" && <section className="audio-section"><div className="section-heading"><h1>MICROPHONE</h1><button className="plain-button" onClick={() => setTab("desk")}>Back to listening</button></div><div className="audio-grid">
        <section className="paper-panel audio-card"><h2>Microphone test</h2><p>Try your Chromebook from the seat you’ll use. This checks volume, not word accuracy.</p><div className="large-meter">{Array.from({ length: 32 }, (_, i) => <i key={i} style={{ background: level > i / 32 ? "var(--purple)" : undefined }} />)}</div><div className="meter-label"><span>QUIET</span><span>VERY LOUD</span></div><button className="solid-button" onClick={testMicrophone}>{testing ? <Square size={16} /> : <Mic size={17} />}{testing ? "Stop test" : "Test mic"}</button><small>Local test. No transcription.</small></section>
        <section className="paper-panel audio-card"><h2>Voice reference</h2><span className="not-ready-tag">FILTER NOT CONNECTED</span><p>You can preview a sample here. It won’t isolate anyone’s voice yet.</p><label className="upload-zone"><Headphones size={24} /><strong>{reference ? "Pick another sample" : "Pick an audio file"}</strong><span>Up to 10 MB. Stays in this tab.</span><input type="file" accept="audio/*" onChange={e => { const file = e.target.files?.[0]; if (!file) return; if (file.size > 10 * 1024 * 1024) { setNotice("Pick a file under 10 MB."); return; } if (referenceRef.current) URL.revokeObjectURL(referenceRef.current); const url = URL.createObjectURL(file); referenceRef.current = url; setReference({ name: file.name, url }); e.target.value = ""; }} /></label>
          {reference && <div className="reference-preview"><div><span>{reference.name}</span><button className="icon-button" aria-label="Remove voice reference" onClick={() => { URL.revokeObjectURL(reference.url); referenceRef.current = null; setReference(null); }}><X size={16} /></button></div><audio controls src={reference.url} /><small>Preview only. Nothing is uploaded.</small></div>}<small>Use a sample its speaker has agreed to share.</small>
        </section>
      </div></section>}

      <footer className="site-footer"><span>Use the mic with everyone’s permission.</span><button className="connection-button" onClick={() => setSettings(true)}>{config?.configured ? "connected" : "connection settings"}</button></footer>
    </main>

    {guestEntry && <GuestEntry onClose={() => { setGuestEntry(false); pendingReply.current = null; }} onJoined={async () => { await refreshConfig(); setGuestEntry(false); const pending = pendingReply.current; pendingReply.current = null; if (pending) void analyze(pending.turn, pending.mode, pending.length, pending.fresh); }} />}
    <audio ref={shoutRef} src="/leute.wav" preload="auto" onPlay={() => setShouting(true)} onEnded={() => setShouting(false)} onError={() => { setShouting(false); setNotice("The LEUTE clip couldn’t load. Try refreshing."); }} />
    {notice && <div className="toast" role="status"><HelpCircle size={19} /><span>{notice}</span><button className="icon-button" aria-label="Dismiss notification" onClick={() => setNotice("")}><X size={17} /></button></div>}
    {(settings || help) && <div className="modal-backdrop" onClick={() => { setSettings(false); setHelp(false); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Tab") return; const nodes = e.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), summary'); const first = nodes[0]; const last = nodes[nodes.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); } }}>
      <button className="modal-close icon-button" aria-label="Close dialog" onClick={() => { setSettings(false); setHelp(false); }} autoFocus><X size={23} /></button>
      <h2 id="dialog-title">{settings ? "SETTINGS" : "HOW TO USE"}</h2>
      {settings ? <>
        <div className="settings-field"><label htmlFor="german-level">German complexity</label><select id="german-level" value={learnerLevel} onChange={e => changePreferences({ level: e.target.value as LearnerLevel })}><option value="A1">Simple</option><option value="A2">Everyday</option><option value="B1">More complex</option></select></div>
        <div className="settings-field"><label htmlFor="response-length">Response length</label><select id="response-length" value={responseLength} onChange={e => changeResponseLength(e.target.value)}>{RESPONSE_LENGTHS.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}</select><small>Tryhard stays a little longer than Normal. Applies to new replies and Again.</small></div>
        <div className="connection-card"><strong>{config?.configured ? "Meta connected" : "Meta key needed"}</strong>{!config?.configured && <><p>Add MODEL_API_KEY to the server secrets. Keep the key out of GitHub and browser code.</p><a href="https://dev.meta.ai/" target="_blank" rel="noreferrer">Meta dashboard</a></>}</div>
        <div className="settings-field"><label htmlFor="speech-engine">Microphone service</label><select id="speech-engine" value={engine} disabled={listening || connecting} onChange={e => { setEngine(e.target.value as "meta" | "browser"); changeFollow(e.target.value === "browser" ? "all" : "choose"); }}><option value="meta">Meta</option><option value="browser">Chrome captions</option></select><small>Chrome captions need browser support. Translation and replies still use Meta.</small></div>
        <label className="toggle-row"><div><strong>Reduce background noise</strong><span>Mic processing, not a voice filter.</span></div><input type="checkbox" checked={noise} disabled={listening || testing || connecting} onChange={e => setNoise(e.target.checked)} /></label>
        <label className="toggle-row"><div><strong>Label different speakers</strong><span>Meta only. Enables Follow. Can add delay.</span></div><input type="checkbox" checked={speakers} disabled={listening || connecting || engine !== "meta"} onChange={e => { setSpeakers(e.target.checked); changeFollow(e.target.checked ? "choose" : "all"); }} /></label>
        <label className="toggle-row"><div><strong>Auto-translate and reply</strong><span>Off? Click a caption to process it.</span></div><input type="checkbox" checked={autoReply} onChange={e => setAutoReply(e.target.checked)} /></label>
        <details className="privacy-details"><summary>Where does the audio go?</summary><p>Live audio goes to Meta or Chrome’s speech service. Text goes to Meta. This app saves no recordings or transcript history on its server; provider retention policies still apply. Listening stops after 10 minutes.</p></details>
        <p className="usage-note">Daily limits: 60 replies and 6 listening sessions per person. Each listening session lasts up to 10 minutes. Shared site limits also apply.</p>
        <div className="modal-bottom"><button className="text-button" onClick={() => { setSettings(false); setHelp(true); }}>How to use this</button><button className="solid-button" onClick={() => setSettings(false)}>Done</button></div>
      </> : <><ol className="how-list"><li>Hit <strong>Listen</strong> or type some German.</li><li>Pick <strong>Normal, tryhard, frau destroyer, or Gibberish.</strong></li><li>Read the translation and choose what to say.</li></ol><p className="help-note">Demo uses prewritten examples. Gibberish is intentionally wrong. Voice isolation isn’t connected.</p><button className="solid-button" onClick={() => { setHelp(false); runDemo(); }}>Try the demo</button></>}
    </section></div>}
  </div>;
}
