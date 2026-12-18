import { expect, mock, test } from 'claude-code/testing'

const BAND = {
  plugin: 'working-owl',
  component: 'AbovePrompt',
  requestId: 'band',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

const T0 = Date.parse('2026-12-17T10:00:00Z')
const RESET = '2026-12-17T12:00:00Z'

function usage(percentUsed: number, resetsAt?: string) {
  return { value: { startedAt: 0, context: {}, rateLimits: [{ kind: 'five_hour', percentUsed, resetsAt }] } as never }
}

test('switch: knob slides on and off; message shows for 10 s', async ($, on) => {
  const clock = mock.clock(on, { now: T0 })
  on('session.usage', () => usage(40, RESET))
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: 'Working Owl' })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /Working Owl is/ })).toBeFalsy()
  expect(await ui.find({ type: 'Text', text: ' OFF ' })).toBeTruthy()

  await ui.press({ key: 'toggle' })
  await clock.advance(500) // let the knob slide
  expect(await ui.find({ type: 'Text', text: ' ON  ' })).toBeTruthy() // knob at the right
  expect((await ui.find({ type: 'Text', text: /Working Owl is/ }))?.text).toMatch(/is on/)

  await clock.advance(10_000)
  expect(await ui.find({ type: 'Text', text: /Working Owl is/ })).toBeFalsy()

  await ui.press({ key: 'toggle' })
  await clock.advance(500)
  expect((await ui.find({ type: 'Text', text: /Working Owl is/ }))?.text).toMatch(/is off/)
  await ui.unmount()
})

test('rate-limit error: resumes 2 min after the reset, not before', async ($, on) => {
  const clock = mock.clock(on, { now: T0 })
  on('classic.StopFailure', () => ({}))
  const sent: string[] = []
  on('session.usage', () => usage(100, RESET))
  on('prompt.submit', (_, e) => {
    sent.push(e.text)
    return { text: e.text }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'toggle' })
  await $.classic.StopFailure({ error: 'rate_limit' })

  await clock.advance(10_000) // the message gives way to the resume time
  expect(await ui.find({ type: 'Text', text: /↻/ })).toBeTruthy()

  await clock.advance(2 * 60 * 60_000) // exactly the reset
  expect(sent.length).toBe(0)
  await clock.advance(2 * 60_000) // + buffer
  expect(sent.length).toBe(1)
  expect(sent[0]).toMatch(/usage limit has reset/)
  await ui.unmount()
})

test('a normal stop never resumes; off never resumes', async ($, on) => {
  const clock = mock.clock(on, { now: T0 })
  on('classic.StopFailure', () => ({}))
  const sent: string[] = []
  on('session.usage', () => usage(40, RESET))
  on('prompt.submit', (_, e) => {
    sent.push(e.text)
    return { text: e.text }
  })

  // Off: a limit error does nothing.
  await $.classic.StopFailure({ error: 'rate_limit' })
  // Other API errors do nothing either.
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'toggle' })
  await $.classic.StopFailure({ error: 'server_error' })

  await clock.advance(24 * 60 * 60_000)
  expect(sent.length).toBe(0)
  await ui.unmount()
})

test('no reset time known: falls back to the interval', async ($, on) => {
  const clock = mock.clock(on, { now: T0 })
  on('classic.StopFailure', () => ({}))
  const sent: string[] = []
  on('session.usage', () => ({ value: { startedAt: 0, context: {}, rateLimits: [] } as never }))
  on('prompt.submit', (_, e) => {
    sent.push(e.text)
    return { text: e.text }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'toggle' })
  await $.classic.StopFailure({ error: 'rate_limit' })

  await clock.advance(29 * 60_000)
  expect(sent.length).toBe(0)
  await clock.advance(60_000)
  expect(sent.length).toBe(1)
  await ui.unmount()
})

test('the person typing cancels the pending resume', async ($, on) => {
  const clock = mock.clock(on, { now: T0 })
  on('classic.StopFailure', () => ({}))
  const sent: string[] = []
  on('session.usage', () => usage(100, RESET))
  on('prompt.submit', (_, e) => {
    sent.push(e.text)
    return { text: e.text }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'toggle' })
  await $.classic.StopFailure({ error: 'rate_limit' })

  await $.prompt.submit({ text: 'never mind, stop', origin: { kind: 'composer' } } as never)
  await clock.advance(24 * 60 * 60_000)
  expect(sent).toEqual(['never mind, stop'])
  await ui.unmount()
})

test('turned on after the limit already hit: schedules at once', async ($, on) => {
  const clock = mock.clock(on, { now: T0 })
  const sent: string[] = []
  on('session.usage', () => usage(100, RESET))
  on('prompt.submit', (_, e) => {
    sent.push(e.text)
    return { text: e.text }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'toggle' })
  await clock.advance(10_000) // the message gives way to the resume time
  expect(await ui.find({ type: 'Text', text: /↻/ })).toBeTruthy()

  await clock.advance(2 * 60 * 60_000 + 2 * 60_000)
  expect(sent.length).toBe(1)

  // Toggling off cancels.
  await ui.press({ key: 'toggle' })
  await clock.advance(24 * 60 * 60_000)
  expect(sent.length).toBe(1)
  await ui.unmount()
})

test('/working-owl: on, off, status and bad argument', async ($, on) => {
  mock.clock(on, { now: T0 })
  on('session.usage', () => usage(40, RESET))
  const run = async (args: string) => (await $.command.run({ command: 'working-owl', args } as never)).text

  expect(await run('')).toMatch(/is off/)
  expect(await run('on')).toMatch(/is on/)
  expect(await run('on')).toMatch(/is on/) // sets, never flips
  expect(await run('')).toMatch(/is on/)
  expect(await run('maybe')).toMatch(/Usage/)
  expect(await run('')).toMatch(/is on/)
  expect(await run(' OFF ')).toMatch(/is off/)
})

test('/working-owl: a status check keeps the pending resume; off cancels it', async ($, on) => {
  const clock = mock.clock(on, { now: T0 })
  const sent: string[] = []
  on('classic.StopFailure', () => ({}))
  on('session.usage', () => usage(100, RESET))
  on('prompt.submit', (_, e) => {
    if (!e.text.startsWith('/')) sent.push(e.text)
    return { text: e.text }
  })
  const run = async (args: string) => (await $.command.run({ command: 'working-owl', args } as never)).text
  // From the phone, the command also arrives as a prompt.
  const ask = (text: string) => $.prompt.submit({ text, origin: { kind: 'bridge' } } as never)

  expect(await run('on')).toMatch(/resume this session at \d\d:\d\d/)
  await ask('/working-owl')
  expect(await run('')).toMatch(/resume this session at/)
  await clock.advance(2 * 60 * 60_000 + 2 * 60_000)
  expect(sent.length).toBe(1)

  // Limited again, then a lookalike command: that is the person taking over.
  await $.classic.StopFailure({ error: 'rate_limit' })
  await ask('/working-owl-notes')
  await clock.advance(24 * 60 * 60_000)
  expect(sent.length).toBe(1)

  await $.classic.StopFailure({ error: 'rate_limit' })
  expect(await run('off')).toMatch(/is off/)
  await clock.advance(24 * 60 * 60_000)
  expect(sent.length).toBe(1)
})
