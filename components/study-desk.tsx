"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, Check, GraduationCap, RotateCcw, Volume2, X } from "lucide-react";
import content from "../data/study.json";
import { reviewAnswer, reviewQueue, type StudyState } from "../lib/study.mjs";

export type StudySection = "drills" | "phrases" | "saved";
type Drill = typeof content.drills[number];
type QuizItem = Drill & { choices: string[] };
type Props = {
  study: StudyState | null;
  updateStudy: (change: (previous: StudyState) => StudyState) => void;
  storageNotice: string;
  initialSection: StudySection;
  onHear: (text: string) => void;
  onBack: () => void;
};

function shuffled<T,>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [next[i], next[j]] = [next[j], next[i]]; }
  return next;
}

export default function StudyDesk({ study, updateStudy, storageNotice, initialSection, onHear, onBack }: Props) {
  const [section, setSection] = useState<StudySection>(initialSection);
  const [topic, setTopic] = useState("mixed");
  const [round, setRound] = useState<QuizItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [results, setResults] = useState<{ id: string; correct: boolean }[]>([]);
  const [revealed, setRevealed] = useState<string[]>([]);
  const [reviewNotice, setReviewNotice] = useState("");
  const questionRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (round && !picked) questionRef.current?.focus(); }, [round, index, picked]);
  useEffect(() => { if (picked) feedbackRef.current?.focus(); }, [picked]);

  if (!study) return <section className="paper-panel study-loading" role="status">Opening your practice…</section>;
  const current = round?.[index];
  const finished = !!round && index >= round.length;
  const correct = results.filter(r => r.correct).length;
  const missed = round?.filter(q => results.some(r => r.id === q.id && !r.correct)) || [];
  const practiced = content.drills.filter(q => study.progress[q.id]?.attempts).length;
  const due = content.drills.filter(q => study.progress[q.id]?.dueAt <= Date.now()).length;
  const activeTopic = content.topics.find(t => t.id === topic);
  const savedDue = study.cards.filter(c => c.review.dueAt <= Date.now()).length;

  function start(items?: Drill[]) {
    const pool = content.drills.filter(q => topic === "mixed" || q.topic === topic);
    const queue = items || reviewQueue(shuffled(pool), study!.progress);
    setRound(queue.map(q => ({ ...q, choices: shuffled(q.options) })));
    setIndex(0); setPicked(null); setResults([]);
  }
  function answer(choice: string) {
    if (!current || picked) return;
    const right = choice === current.answer;
    setPicked(choice); setResults(items => [...items, { id: current.id, correct: right }]);
    updateStudy(previous => ({ ...previous, progress: { ...previous.progress, [current.id]: reviewAnswer(previous.progress[current.id], right) } }));
  }
  function rateCard(id: string, remembered: boolean) {
    updateStudy(previous => ({ ...previous, cards: previous.cards.map(c => c.id === id ? { ...c, review: reviewAnswer(c.review, remembered) } : c) }));
    setRevealed(ids => ids.filter(value => value !== id));
    setReviewNotice(remembered ? "Got it. We’ll space out the next review." : "Back in a minute. No points lost.");
  }

  return <section className="study-desk" aria-label="German practice">
    <div className="study-intro">
      <div><span className="study-eyebrow"><GraduationCap size={17} />THE PART THAT SAVES YOUR GRADE</span><h1>less panic.<br /><span>more German.</span></h1><p>Five questions. Learn the bit you missed. Walk in with something to say.</p></div>
      <div className="study-stats"><strong>{practiced}<span> / {content.drills.length}</span></strong><span>questions practiced</span><small>{due ? `${due} ready to revisit` : "a little now beats a lot at midnight"}</small></div>
    </div>
    <div className="study-navigation"><div className="study-tabs" role="group" aria-label="Practice tools">
      <button aria-pressed={section === "drills"} onClick={() => setSection("drills")}>Quick practice</button>
      <button aria-pressed={section === "phrases"} onClick={() => setSection("phrases")}>Class survival</button>
      <button aria-pressed={section === "saved"} onClick={() => setSection("saved")}>Saved lines <span>{study.cards.length}</span></button>
    </div><button className="text-button" onClick={onBack}>Back to listening</button></div>
    {storageNotice && <p className="study-storage-notice" role="status">{storageNotice}</p>}

    {section === "drills" && <>
      {!round ? <div className="study-start-grid">
        <section className="paper-panel practice-start"><span className="study-eyebrow">A SMALL HEAD START</span><h2>Make the mistakes<br />here first.</h2><p>Pick the right German. Get the reason, even when you’re right. Missed questions come back sooner.</p>
          <fieldset className="topic-picker"><legend>What needs work?</legend><button aria-pressed={topic === "mixed"} onClick={() => setTopic("mixed")}>Mix it up</button>{content.topics.map(t => <button key={t.id} aria-pressed={topic === t.id} onClick={() => setTopic(t.id)}>{t.title}</button>)}</fieldset>
          <button className="solid-button study-start-button" onClick={() => start()}><PlayMark />Start five questions</button><small>Your progress stays in this browser. No login needed.</small>
        </section>
        <aside className="paper-panel rule-shelf"><div className="panel-heading"><h2>THE BITS THAT KEEP COMING UP</h2></div>{(activeTopic ? [activeTopic] : content.topics).map(t => <details key={t.id}><summary>{t.title}<span>+</span></summary><p>{t.rule}</p><p className="rule-example" lang="de">{t.example}</p></details>)}<p className="rule-shelf-note">Try recalling first. Open a rule when you need it.</p></aside>
      </div> : finished ? <section className="paper-panel round-finished">
        <span className="study-eyebrow">ROUND DONE</span><h2 ref={questionRef} tabIndex={-1}>{correct}<span> / {round.length}</span></h2><p>{correct === round.length ? "okay, you knew things." : "good. now you know what to work on."}</p>
        {missed.length > 0 && <div className="missed-list"><h3>Take these with you</h3>{missed.map(q => <div key={q.id}><p lang="de">{q.completed}</p><span>{q.explanation}</span></div>)}</div>}
        <div className="study-finish-actions">{missed.length > 0 && <button className="solid-button" onClick={() => start(missed)}><RotateCcw size={17} />Retry {missed.length} missed</button>}<button className="plain-button" onClick={() => { setRound(null); setPicked(null); }}>Choose another round</button></div>
        <small>Reviews are spaced out as you remember. A missed answer returns sooner.</small>
      </section> : current && <section className="paper-panel quiz-card">
        <div className="panel-heading"><span>{content.topics.find(t => t.id === current.topic)?.title} · {current.level}</span><span>{index + 1} / {round.length}</span><button className="icon-button" aria-label="End practice round" onClick={() => { setRound(null); setPicked(null); }}><X size={19} /></button></div>
        <div className="quiz-body"><p className="quiz-situation">{current.prompt}</p><h2 ref={questionRef} tabIndex={-1} lang={current.german.includes("___") ? "de" : "en"}>{current.german}</h2><p className="quiz-instruction">Say your answer in your head, then choose.</p>
          <div className="quiz-choices" role="group" aria-label="Choose the correct German">{current.choices.map(choice => <button key={choice} disabled={!!picked} onClick={() => answer(choice)} lang="de" className={picked ? choice === current.answer ? "is-correct" : choice === picked ? "is-wrong" : "" : ""}>{choice}{picked && choice === current.answer && <Check size={20} />}{picked && choice === picked && choice !== current.answer && <X size={20} />}</button>)}</div>
          {picked && <div className={`quiz-feedback ${picked === current.answer ? "correct" : "missed"}`} tabIndex={-1} ref={feedbackRef}><strong>{picked === current.answer ? "yes. that’s the one." : "okay, rematch after this round."}</strong><p lang="de">{current.completed}</p><span>{current.translation}</span><p className="quiz-explanation">{current.explanation}</p><div><button className="text-button" onClick={() => onHear(current.completed)}><Volume2 size={17} />Hear it</button><button className="solid-button" onClick={() => { setIndex(n => n + 1); setPicked(null); }}>{index + 1 === round.length ? "See results" : "Next question"}</button></div></div>}
        </div>
      </section>}
    </>}

    {section === "phrases" && <><div className="study-section-heading"><h2>Called on. Brain gone.</h2><p>Real German for the moments when you need a second.</p></div><div className="phrase-grid">{content.phrases.map(phrase => <article className="paper-panel phrase-card" key={phrase.id}><span className="study-eyebrow">{phrase.title}</span><h3 lang="de">{phrase.german}</h3><p>{phrase.english}</p><details><summary>How to use it</summary><p>{phrase.note}</p></details><button className="text-button" aria-label={`Hear: ${phrase.german}`} onClick={() => onHear(phrase.german)}><Volume2 size={17} />Hear it</button></article>)}</div></>}

    {section === "saved" && <><div className="study-section-heading"><h2>Words you can actually keep.</h2><p>{study.cards.length ? `${savedDue} ready to review. Read the English, try the German, then reveal it.` : "Save a Normal or frau destroyer reply from the desk. Come back and see if you can say it without looking."}</p></div>
      {!study.cards.length ? <div className="paper-panel saved-empty"><Bookmark size={34} /><h3>Your next good sentence goes here.</h3><p>Saved lines and review progress stay in this browser after a reload.</p><button className="solid-button" onClick={onBack}>Find a line to save</button></div> : <>
        <p className="saved-note">Playful replies keep their tone. Adapt sample details to your own life.</p><p className="study-review-notice" role="status">{reviewNotice}</p><div className="saved-grid">{[...study.cards].sort((a, b) => a.review.dueAt - b.review.dueAt).map(card => <article key={card.id} className="paper-panel saved-card"><div className="saved-card-meta"><span>{card.review.dueAt <= Date.now() ? "READY TO REVIEW" : "REVIEW LATER"}</span><button className="icon-button" aria-label={`Delete saved line: ${card.english}`} onClick={() => updateStudy(previous => ({ ...previous, cards: previous.cards.filter(c => c.id !== card.id) }))}><X size={18} /></button></div><h3>{card.english}</h3><p className="saved-source" lang="de">Prompt: {card.source}</p>{revealed.includes(card.id) ? <div className="saved-reveal"><p lang="de">{card.german}</p>{card.note && <span>{card.note}</span>}<button className="text-button" onClick={() => onHear(card.german)}><Volume2 size={17} />Hear it</button><div className="card-rating"><button className="plain-button" onClick={() => rateCard(card.id, false)}>Again soon</button><button className="solid-button" onClick={() => rateCard(card.id, true)}><Check size={16} />Got it</button></div></div> : <button className="plain-button" onClick={() => setRevealed(ids => [...ids, card.id])}>Show German</button>}</article>)}</div>
      </>}
    </>}

    <div className="study-sources"><strong>Need exam practice?</strong><a href="https://www.goethe.de/en/m/spr/prf/ueb/pa1.html" target="_blank" rel="noreferrer">Goethe A1</a><a href="https://www.goethe.de/ins/us/en/spr/prf/ueb/pa2.html" target="_blank" rel="noreferrer">Goethe A2</a><span>Free official listening, reading, writing and speaking material.</span></div>
  </section>;
}

function PlayMark() { return <span aria-hidden="true">▶</span>; }
