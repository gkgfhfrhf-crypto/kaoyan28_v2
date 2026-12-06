/* Pure 3-mode timer state machine (exam / focus / countdown — strictly separated business states, zero DOM/IO). */

export const TIMER_MODE = Object.freeze({
  EXAM: "exam",
  FOCUS: "focus",
  COUNTDOWN: "countdown"
});

export function createTimerState({ id, mode = TIMER_MODE.FOCUS, totalSec = 1500, nowMs = Date.now() }) {
  return {
    id: String(id),
    mode,
    totalSec: Math.max(0, Number(totalSec) || 0),
    remainingSec: Math.max(0, Number(totalSec) || 0),
    running: false,
    startedAt: null,
    endAt: null,
    updatedAt: nowMs
  };
}

export function startTimer(state, nowMs = Date.now()) {
  if (state.running) return state;
  return {
    ...state,
    running: true,
    startedAt: nowMs,
    endAt: nowMs + state.remainingSec * 1000,
    updatedAt: nowMs
  };
}

export function tickTimer(state, nowMs = Date.now()) {
  if (!state.running || state.endAt == null) return state;
  const rem = Math.max(0, Math.ceil((state.endAt - nowMs) / 1000));
  return {
    ...state,
    remainingSec: rem,
    running: rem > 0,
    updatedAt: nowMs
  };
}

export function pauseTimer(state, nowMs = Date.now()) {
  const ticked = tickTimer(state, nowMs);
  return {
    ...ticked,
    running: false,
    endAt: null,
    updatedAt: nowMs
  };
}
