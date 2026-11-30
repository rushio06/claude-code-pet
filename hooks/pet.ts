import type { Pet, TokenTotals, Trait, Traits } from '../types'

export const TRAITS: readonly Trait[] = ['build', 'read', 'run', 'team', 'debug']

export const TRAIT_LABEL: Record<Trait, string> = {
  build: 'つくる',
  read: 'しらべる',
  run: 'うごかす',
  team: 'まとめる',
  debug: 'たたかう',
}

export const STAGE_LABEL = ['たまご', 'ようじ', 'こども', 'おとな', 'きわみ']

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** Growth points needed to leave each stage, and the age the next stage needs. */
const STAGE_RULES = [
  { xp: 5_000, age: 0 },
  { xp: 100_000, age: 0 },
  { xp: 1_000_000, age: 12 * HOUR },
  { xp: 5_000_000, age: 3 * DAY },
]

const FULLNESS_DECAY_PER_HOUR = 4
const MOOD_DRIFT_PER_HOUR = 1
const HUNGRY_MOOD_LOSS_PER_HOUR = 3
const FEED_PER_XP = 1 / 500
const FEED_MAX_PER_TURN = 30
const KIND_WORD_MOOD = 8
const PET_MOOD = 10
const PET_COOLDOWN = 10 * 60_000
const ABORT_MOOD = 5
const TOOL_ERROR_MOOD = 1
const GOOD_MOOD = 60
const TRAIT_PER_TOOL = 1
const TRAIT_PER_WORD = 3

export type Form = { id: string; name: string; stage: number; trait?: Trait; isDark?: boolean }

const CHILD: Record<Trait, string> = {
  build: 'ペンコ',
  read: 'ルーペン',
  run: 'バシュー',
  team: 'ムレット',
  debug: 'バグトリ',
}
const ADULT: Record<Trait, [string, string]> = {
  build: ['コミッター', 'スパゲッティ'],
  read: ['ライブラリオン', 'ハルシネ'],
  run: ['シェルゴン', 'ゾンビプロセス'],
  team: ['オーケストラ', 'デッドロック'],
  debug: ['デバッガイ', 'リグレッション'],
}
const ULTIMATE: Record<Trait, string> = {
  build: 'アーキテクトン',
  read: 'オラクリオ',
  run: 'カーネルドラゴン',
  team: 'マエストロス',
  debug: 'ゼロバグ',
}

const EGG_FORM: Form = { id: 'egg', name: 'たまご', stage: 0 }

export const FORMS: Record<string, Form> = Object.fromEntries(
  [
    EGG_FORM,
    { id: 'baby', name: 'ぴこ', stage: 1 },
    ...TRAITS.map(t => ({ id: `child-${t}`, name: CHILD[t], stage: 2, trait: t })),
    ...TRAITS.flatMap(t => [
      { id: `adult-${t}`, name: ADULT[t][0], stage: 3, trait: t },
      { id: `adult-${t}-dark`, name: ADULT[t][1], stage: 3, trait: t, isDark: true },
    ]),
    ...TRAITS.map(t => ({ id: `ultimate-${t}`, name: ULTIMATE[t], stage: 4, trait: t })),
  ].map(f => [f.id, f]),
)

export function formOf(pet: Pet): Form {
  return FORMS[pet.form] ?? EGG_FORM
}

const zeroTraits = (): Traits => ({ build: 0, read: 0, run: 0, team: 0, debug: 0 })

export function newPet(now: number): Pet {
  return {
    name: '',
    stage: 0,
    form: 'egg',
    xp: 0,
    stageXp: 0,
    tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    traits: zeroTraits(),
    stageTraits: zeroTraits(),
    fullness: 80,
    mood: 60,
    moodSum: 0,
    moodSamples: 0,
    turns: 0,
    bornAt: now,
    stageAt: now,
    updatedAt: now,
    pettedAt: 0,
    history: ['egg'],
  }
}

const clamp = (n: number) => Math.max(0, Math.min(100, n))

/** Lets real time pass: the belly empties and the mood drifts toward calm. */
export function elapse(pet: Pet, now: number): Pet {
  if (pet.updatedAt <= 0) return { ...pet, updatedAt: now }
  const hours = Math.max(0, now - pet.updatedAt) / HOUR
  if (hours === 0) return pet
  const fullness = clamp(pet.fullness - FULLNESS_DECAY_PER_HOUR * hours)
  const hungryHours = pet.fullness <= 0 ? hours : Math.max(0, hours - pet.fullness / FULLNESS_DECAY_PER_HOUR)
  const drift = Math.sign(50 - pet.mood) * Math.min(Math.abs(50 - pet.mood), MOOD_DRIFT_PER_HOUR * hours)
  const mood = clamp(pet.mood + drift - HUNGRY_MOOD_LOSS_PER_HOUR * hungryHours)
  return { ...pet, fullness, mood, updatedAt: now }
}

/** Growth points from one turn's tokens: what was written counts most, cache reads least. */
export function xpOf(t: TokenTotals): number {
  return Math.round(t.output + (t.input + t.cacheWrite) / 10 + t.cacheRead / 100)
}

export type UsageLike = {
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens: number
  cache_creation_input_tokens: number
}

export function toTotals(u: UsageLike): TokenTotals {
  return {
    input: u.input_tokens,
    output: u.output_tokens,
    cacheRead: u.cache_read_input_tokens,
    cacheWrite: u.cache_creation_input_tokens,
  }
}

const addTotals = (a: TokenTotals, b: TokenTotals): TokenTotals => ({
  input: a.input + b.input,
  output: a.output + b.output,
  cacheRead: a.cacheRead + b.cacheRead,
  cacheWrite: a.cacheWrite + b.cacheWrite,
})

/** Feeds the pet one turn's tokens. */
export function feed(pet: Pet, used: TokenTotals, isAborted: boolean): Pet {
  const gained = xpOf(used)
  const mood = clamp(pet.mood - (isAborted ? ABORT_MOOD : 0))
  return {
    ...pet,
    xp: pet.xp + gained,
    stageXp: pet.stageXp + gained,
    tokens: addTotals(pet.tokens, used),
    fullness: clamp(pet.fullness + Math.min(FEED_MAX_PER_TURN, gained * FEED_PER_XP)),
    mood,
    moodSum: pet.moodSum + mood,
    moodSamples: pet.moodSamples + 1,
    turns: pet.turns + 1,
  }
}

const bump = (traits: Traits, trait: Trait, by: number): Traits => ({ ...traits, [trait]: traits[trait] + by })

export function addTrait(pet: Pet, trait: Trait, by: number): Pet {
  return { ...pet, traits: bump(pet.traits, trait, by), stageTraits: bump(pet.stageTraits, trait, by) }
}

const TOOL_TRAIT: Record<string, Trait> = {
  Edit: 'build',
  Write: 'build',
  NotebookEdit: 'build',
  Read: 'read',
  Grep: 'read',
  Glob: 'read',
  WebFetch: 'read',
  WebSearch: 'read',
  Bash: 'run',
  Agent: 'team',
  Task: 'team',
}

export function traitOfTool(tool: string): Trait | undefined {
  return TOOL_TRAIT[tool]
}

/** A tool the session ran: its kind of work shapes the pet; a failed call dampens its mood a little. */
export function onTool(pet: Pet, tool: string, isError: boolean): Pet {
  const trait = traitOfTool(tool)
  const shaped = trait === undefined ? pet : addTrait(pet, trait, TRAIT_PER_TOOL)
  return isError ? { ...shaped, mood: clamp(shaped.mood - TOOL_ERROR_MOOD) } : shaped
}

const KIND_WORDS = /ありがと|ありがとう|助か|たすか|すごい|えらい|いいね|最高|さすが|thank|thanks|great|awesome|nice/i
const DEBUG_WORDS = /バグ|エラー|不具合|直して|なおして|落ちる|失敗|動かない|bug|error|fix|crash|broken|fail/i

export type PromptEffect = { pet: Pet; isKind: boolean; isDebug: boolean }

/** What the person typed: kind words cheer it up, talk of bugs makes it a fighter. */
export function onPrompt(pet: Pet, text: string): PromptEffect {
  const isKind = KIND_WORDS.test(text)
  const isDebug = DEBUG_WORDS.test(text)
  const cheered = isKind ? { ...pet, mood: clamp(pet.mood + KIND_WORD_MOOD) } : pet
  return { pet: isDebug ? addTrait(cheered, 'debug', TRAIT_PER_WORD) : cheered, isKind, isDebug }
}

export type PetResult = { pet: Pet; isPetted: boolean }

/** How long until the pet can be patted again; 0 when it can be now. */
export function petWait(pet: Pet, now: number): number {
  return Math.max(0, PET_COOLDOWN - (now - pet.pettedAt))
}

export function stroke(pet: Pet, now: number): PetResult {
  if (petWait(pet, now) > 0) return { pet, isPetted: false }
  return { pet: { ...pet, mood: clamp(pet.mood + PET_MOOD), pettedAt: now }, isPetted: true }
}

export function dominant(traits: Traits): Trait {
  return TRAITS.reduce((best, t) => (traits[t] > traits[best] ? t : best), 'build' as Trait)
}

export function averageMood(pet: Pet): number {
  return pet.moodSamples === 0 ? pet.mood : pet.moodSum / pet.moodSamples
}

function nextFormId(pet: Pet): string {
  const trait = dominant(pet.stageTraits)
  if (pet.stage === 0) return 'baby'
  if (pet.stage === 1) return `child-${trait}`
  if (pet.stage === 2) return averageMood(pet) >= GOOD_MOOD ? `adult-${trait}` : `adult-${trait}-dark`
  return `ultimate-${trait}`
}

export type Progress = { xp: number; needXp: number; age: number; needAge: number; isFinal: boolean }

export function progress(pet: Pet, now: number): Progress {
  const rule = STAGE_RULES[pet.stage]
  if (rule === undefined) return { xp: pet.stageXp, needXp: 0, age: 0, needAge: 0, isFinal: true }
  return { xp: pet.stageXp, needXp: rule.xp, age: now - pet.stageAt, needAge: rule.age, isFinal: false }
}

export type EvolveResult = { pet: Pet; evolved?: Form }

/** Moves the pet on a stage once it has eaten enough and is old enough. */
export function evolve(pet: Pet, now: number): EvolveResult {
  const p = progress(pet, now)
  if (p.isFinal || p.xp < p.needXp || p.age < p.needAge) return { pet }
  const form = FORMS[nextFormId(pet)]
  if (form === undefined) return { pet }
  return {
    pet: {
      ...pet,
      stage: form.stage,
      form: form.id,
      stageXp: 0,
      stageTraits: zeroTraits(),
      moodSum: 0,
      moodSamples: 0,
      stageAt: now,
      history: [...pet.history, form.id],
    },
    evolved: form,
  }
}

export function displayName(pet: Pet): string {
  const form = formOf(pet)
  return pet.name === '' ? form.name : `${pet.name}（${form.name}）`
}

export function fmt(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`
  return String(Math.round(n))
}

export function bar(value: number, max: number, width: number): string {
  const filled = max <= 0 ? width : Math.round((Math.min(value, max) / max) * width)
  return '█'.repeat(filled) + '░'.repeat(width - filled)
}

export function hearts(value: number): string {
  const n = Math.round(value / 25)
  return '♥'.repeat(n) + '♡'.repeat(4 - n)
}

export function mood(pet: Pet): string {
  if (pet.fullness <= 0) return 'おなかぺこぺこ'
  if (pet.mood >= 80) return 'ごきげん'
  if (pet.mood >= 50) return 'ふつう'
  if (pet.mood >= 25) return 'しょんぼり'
  return 'すねている'
}

const PET_NAME_MAX = 12

/** A name the person gives: trimmed, capped, no control characters; empty clears it. */
export function cleanName(raw: string): string {
  return Array.from(raw.replace(/[\u0000-\u001f\u007f]/g, '').trim()).slice(0, PET_NAME_MAX).join('')
}

/** Reads what the store kept, or starts a new egg when nothing usable is there. */
export function parsePet(saved: unknown, now: number): Pet {
  if (typeof saved !== 'object' || saved === null) return newPet(now)
  const s = saved as Partial<Pet>
  if (typeof s.form !== 'string' || FORMS[s.form] === undefined || typeof s.xp !== 'number') return newPet(now)
  return repairClock({ ...newPet(now), ...s } as Pet, now)
}

/**
 * Before 0.1.3 a hook could save the unloaded default (clock at zero) before the
 * save was read: the pet was "born" in 1970 and starved for decades in a moment.
 * Such a save is born at its earliest real time, and the false hunger is undone.
 */
function repairClock(pet: Pet, now: number): Pet {
  if (pet.bornAt > 0) return pet
  const times = [pet.stageAt, pet.pettedAt, pet.updatedAt].filter(t => t > 0)
  const bornAt = times.length > 0 ? Math.min(...times) : now
  const fresh = newPet(bornAt)
  return {
    ...pet,
    bornAt,
    stageAt: pet.stageAt > 0 ? pet.stageAt : bornAt,
    updatedAt: pet.updatedAt > 0 ? pet.updatedAt : now,
    fullness: Math.max(pet.fullness, fresh.fullness),
    mood: Math.max(pet.mood, fresh.mood),
    moodSum: 0,
    moodSamples: 0,
  }
}
