export type Trait = 'build' | 'read' | 'run' | 'team' | 'debug'

export type Traits = Record<Trait, number>

export type TokenTotals = {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
}

export type Pet = {
  name: string
  stage: number
  form: string
  xp: number
  stageXp: number
  tokens: TokenTotals
  traits: Traits
  stageTraits: Traits
  fullness: number
  mood: number
  moodSum: number
  moodSamples: number
  turns: number
  bornAt: number
  stageAt: number
  updatedAt: number
  pettedAt: number
  history: string[]
}

declare module 'claude-code' {
  interface PluginState {
    'code-pet': { pet: Shaped<Pet>; dexIndex: number; isRevealed: boolean }
  }
}
