export type Watch = {
  /** The toggle. Starts off in every session. */
  isOn: boolean
  /** Epoch ms of the planned resume, or null when nothing is scheduled. */
  resumeAt: number | null
  /** Fallback check interval in minutes, used when no reset time is known. */
  intervalMin: number
  /** The switch knob's position, 0 (off) to 3 (on); moves between them when toggled. */
  knob?: number
  /** A message shown beside the switch for 10 seconds after it changes; id guards against an older timer clearing a newer one. */
  flash?: { id: number; text: string } | null
}

declare module 'claude-code' {
  interface PluginState {
    'working-owl': { watch: Watch }
  }
}
