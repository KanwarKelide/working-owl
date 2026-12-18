import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Watch } from '../types'

// Session state: $.state is per session, so the toggle starts off in every new session.
const watch = atom({ plugin: 'working-owl', key: 'watch' } as const, {
  isOn: false,
  resumeAt: null,
  intervalMin: 30,
} as Watch)

const KNOB_MAX = 5
const FRAME_MS = 30
const FLASH_MS = 10_000
const WHITE = '#ffffff'
const BLACK = '#000000'
const MSG_ON = 'Working Owl is on. If a usage limit stops this session, it resumes when the limit resets.'
const MSG_OFF = 'Working Owl is off. A usage limit will pause this session until you return.'
const BUFFER_MS = 2 * 60_000 // resume 2 minutes after the published reset
const MINUTE = 60_000
const COMMAND = 'working-owl'

const RESUME_TEXT =
  'Your usage limit has reset. Continue the task from exactly where it stopped. ' +
  'Re-read any files or state you need first, and do not redo finished steps.'

// The pending resume. Module state: a hot reload drops it, as it stops the timer.
let timer: Timer | null = null
// The running slide animation, if any.
let slideTimer: Timer | null = null

function hhmm(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function cancel(): void {
  timer?.cancel()
  timer = null
}

// The latest reset among the windows that are full, or null when none is known.
async function resetTime($: EngineInterface, now: number): Promise<number | null> {
  const { rateLimits } = await $.session.usage()
  const resets = rateLimits
    .filter(r => r.percentUsed >= 100 && r.resetsAt !== undefined)
    .map(r => Date.parse(r.resetsAt as string))
    .filter(t => Number.isFinite(t) && t > now)
  return resets.length > 0 ? Math.max(...resets) : null
}

async function fire($: EngineInterface): Promise<void> {
  timer = null
  const w = await read($, watch)
  if (!w.isOn) return
  await update($, watch, v => ({ ...v, resumeAt: null }))
  // If the limit is still active, this turn fails with rate_limit,
  // classic.StopFailure fires again, and the next check is scheduled.
  await $.prompt.submit({ text: RESUME_TEXT })
}

// Schedule the resume: at the published reset (+2 min), else after the fallback interval.
async function arm($: EngineInterface): Promise<void> {
  cancel()
  const now = await $.clock.now()
  const w = await read($, watch)
  const reset = await resetTime($, now)
  const at = reset !== null ? reset + BUFFER_MS : now + w.intervalMin * MINUTE
  await update($, watch, v => ({ ...v, resumeAt: at }))
  timer = $.clock.after(at - now, () => void fire($))
}

async function disarm($: EngineInterface): Promise<void> {
  cancel()
  await update($, watch, v => ({ ...v, resumeAt: null }))
}

// One step of the slide: moves the knob one cell toward where the toggle points.
// Computed inside update(), so overlapping ticks never skip or double a cell.
async function step($: EngineInterface): Promise<void> {
  let done = false
  await update($, watch, v => {
    const target = v.isOn ? KNOB_MAX : 0
    const at = Math.min(KNOB_MAX, Math.max(0, v.knob ?? (v.isOn ? 0 : KNOB_MAX)))
    if (at === target) {
      done = true
      return v
    }
    const nextAt = at + (target > at ? 1 : -1)
    done = nextAt === target
    return { ...v, knob: nextAt }
  })
  if (done) {
    slideTimer?.cancel()
    slideTimer = null
  }
}

// Slides the knob: first cell at once, then one cell per frame on a steady timer.
function slide($: EngineInterface): void {
  slideTimer?.cancel()
  slideTimer = $.clock.every(FRAME_MS, () => void step($))
  void step($)
}

async function toggle($: EngineInterface): Promise<void> {
  await setOn($, !(await read($, watch)).isOn)
}

// The one path that changes the switch, for both the button and the command.
async function setOn($: EngineInterface, turningOn: boolean): Promise<void> {
  const id = await $.clock.now()
  // One write: the switch, the knob's start and the 10-second message together.
  await update($, watch, v => ({
    ...v,
    isOn: turningOn,
    knob: Math.min(KNOB_MAX, Math.max(0, v.knob ?? (turningOn ? 0 : KNOB_MAX))),
    flash: { id, text: turningOn ? MSG_ON : MSG_OFF },
  }))
  slide($)
  $.clock.after(FLASH_MS, () => {
    void update($, watch, v => (v.flash?.id === id ? { ...v, flash: null } : v))
  })
  if (!turningOn) {
    await disarm($)
    return
  }
  // Turned on while already limited: schedule straight away.
  const now = await $.clock.now()
  if ((await resetTime($, now)) !== null) await arm($)
}

// What the command prints: the switch's state, and the planned resume if there is one.
async function statusText($: EngineInterface): Promise<string> {
  const w = await read($, watch)
  if (!w.isOn) return MSG_OFF
  return w.resumeAt === null ? MSG_ON : `Working Owl is on. It will resume this session at ${hhmm(w.resumeAt)}.`
}

// /working-owl itself arrives as a prompt too. It must not count as the person taking over,
// or asking for the status would cancel the pending resume.
function isOwnCommand(e: { command?: unknown; text?: string }): boolean {
  return e.command === COMMAND || /^\/(working-owl:)?working-owl(\s|$)/.test(e.text ?? '')
}

export const register: Register = on => {
  // The same switch as a command, for places that don't draw the row.
  on('session.start', async ($, e, next) => {
    try {
      await $.command.register({
        name: COMMAND,
        description: 'Resume this session after a usage limit resets: on, off, or no argument for the status',
        argumentHint: '[on|off]',
        immediate: true, // also runs while Claude is working
      })
    } catch {
      // The name is taken: the switch above the prompt still works.
    }
    return next(e)
  })

  on('command.run', { command: 'working-owl' }, async ($, e) => {
    const arg = (e.args ?? '').trim().toLowerCase()
    if (arg !== '' && arg !== 'on' && arg !== 'off') {
      return { text: 'Usage: /working-owl on, /working-owl off, or /working-owl for the status.' }
    }
    // Setting the state it already has changes nothing, so a pending resume is kept.
    if (arg !== '' && (arg === 'on') !== (await read($, watch)).isOn) await setOn($, arg === 'on')
    return { text: await statusText($) }
  })

  // The only trigger: a turn that died on a rate-limit error.
  // A turn that ends normally (finished, or asking the person something) never reaches here.
  on('classic.StopFailure', async ($, e, next) => {
    const result = await next(e)
    if (e.error === 'rate_limit' && (await read($, watch)).isOn) {
      await arm($)
    }
    return result
  }).catch(($, e, next) => next(e))

  // The person typed something: they are back in control, so drop any pending resume.
  on('prompt.submit', async ($, e, next) => {
    const kind = e.origin?.kind
    if ((kind === 'composer' || kind === 'bridge') && timer !== null && !isOwnCommand(e)) {
      await disarm($)
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('session.end', async ($, e, next) => {
    cancel()
    slideTimer?.cancel()
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const w = await read($, watch)
    const { Box, Button, Text } = $.ui.resolve(e)

    // Clamped: a position stored by an older, wider pill must not overflow this one.
    const knob = Math.min(KNOB_MAX, Math.max(0, w.knob ?? (w.isOn ? KNOB_MAX : 0)))
    // A 9-cell pill (labels centred in a 5-cell area): grey with the slider left and black OFF; orange with white ON and the slider right.
    const track = w.isOn ? 'claude' : 'inactive'
    const before = knob === KNOB_MAX ? ' ON  ' : ' '.repeat(knob)
    const after = knob === 0 ? ' OFF ' : ' '.repeat(KNOB_MAX - knob)
    const ink = w.isOn ? WHITE : BLACK

    return (
      <Box flexDirection="row" alignItems="center" gap="sm">
        <Button key="toggle" plain onPress={() => toggle($)}>
          <Box flexDirection="row" alignItems="center" gap="sm">
            <Text>Working Owl</Text>
            <Box flexDirection="row">
              <Text color={track}>◖</Text>
              <Text backgroundColor={track} color={ink} bold>{before}</Text>
              <Text backgroundColor={WHITE}>{'  '}</Text>
              <Text backgroundColor={track} color={ink} bold>{after}</Text>
              <Text color={track}>◗</Text>
            </Box>
          </Box>
        </Button>
        {w.flash ? (
          <Text dimColor>{w.flash.text}</Text>
        ) : w.isOn && w.resumeAt !== null ? (
          <Text dimColor>{`↻ ${hhmm(w.resumeAt)}`}</Text>
        ) : null}
      </Box>
    )
  })
}
