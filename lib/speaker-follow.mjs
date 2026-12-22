// Meta labels timestamped spans, not the most recently opened turn. Keep
// attribution separate from completion so delayed labels cannot tag a new voice.
export class SpeakerTurns {
  turns = new Map();
  spans = [];
  starts = [];

  accept(event) {
    const ms = event.audioProcessedMs;
    if (!Number.isFinite(ms) || ms < 0) return [];
    if (event.type === "speechStart" && Number.isInteger(event.turnId)) {
      if (!this.turns.has(event.turnId)) {
        this.turns.set(event.turnId, { id: event.turnId, start: ms, lastText: ms, text: null });
        this.starts.push(ms);
      }
    } else if (event.type === "transcript") {
      const turn = [...this.turns.values()].filter(t => t.start <= ms && t.end === undefined).sort((a, b) => b.start - a.start)[0];
      if (turn) turn.lastText = Math.max(turn.lastText, ms);
    } else if (event.type === "speaker" && typeof event.label === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(event.label)) {
      const start = Math.max(0, ...this.starts.filter(time => time < ms), ...this.spans.filter(s => s.end < ms).map(s => s.end));
      if (!this.spans.some(s => s.start === start && s.end === ms && s.label === event.label)) this.spans.push({ start, end: ms, label: event.label });
    } else if ((event.type === "speechEnd" || event.type === "speechComplete") && Number.isInteger(event.turnId)) {
      const turn = this.turns.get(event.turnId);
      if (turn) {
        turn.end ??= ms;
        if (event.type === "speechComplete" && typeof event.transcript === "string") turn.text = event.transcript;
      }
    }
    const updates = [];
    for (const turn of this.turns.values()) {
      if (turn.text === null) continue;
      const nextStart = this.starts.filter(time => time > turn.start).sort((a, b) => a - b)[0];
      const end = Math.min(turn.end ?? turn.lastText, nextStart ?? Infinity);
      const spans = this.spans.filter(s => s.end > turn.start && s.start < end);
      const labels = new Set(spans.map(s => s.label));
      // A label needs to cover the final observed text, not merely the start.
      // Unknown or mixed turns stay visible but never trigger focused replies.
      const covered = spans.some(s => s.start <= (turn.lastText > turn.start ? turn.lastText : end) && s.end >= (turn.lastText > turn.start ? turn.lastText : end));
      const speaker = labels.size === 1 && covered ? [...labels][0] : undefined;
      const mixed = labels.size > 1;
      const signature = JSON.stringify([turn.text, speaker, mixed]);
      if (turn.signature !== signature) {
        turn.signature = signature;
        updates.push({ turnId: turn.id, text: turn.text, speaker, mixed });
      }
    }
    // Bound a long session without discarding attribution for unfinished turns.
    if (this.turns.size > 160) {
      for (const [id, turn] of this.turns) { if (this.turns.size <= 120) break; if (turn.text !== null) this.turns.delete(id); }
      const earliest = Math.min(...[...this.turns.values()].map(t => t.start));
      this.spans = this.spans.filter(s => s.end >= earliest);
      this.starts = this.starts.filter(time => time >= earliest);
    }
    return updates;
  }
}

/** @param {{source: string, session?: string, speaker?: string, mixed?: boolean}} turn
 * @param {string} session @param {string} follow */
export function followsSpeaker(turn, session, follow) {
  if (turn.source !== "live") return true;
  if (follow === "all") return true;
  return follow !== "choose" && turn.session === session && !turn.mixed && turn.speaker === follow;
}
