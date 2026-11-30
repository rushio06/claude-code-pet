import { expect, test } from 'claude-code/testing'

import { FORMS, elapse, evolve, feed, newPet, onPrompt, onTool, parsePet, petWait, stroke, xpOf } from './pet'
import { GRIDS, SIZE, cellsOf, gridOf, pixels, toBase64 } from './sprite'

const HOUR = 3_600_000
const tokens = (output: number) => ({ input: 0, output, cacheRead: 0, cacheWrite: 0 })

test('cache reads count least toward growth', async () => {
  expect(xpOf({ input: 1000, output: 1000, cacheRead: 100_000, cacheWrite: 1000 })).toBe(1000 + 200 + 1000)
})

test('feeding adds growth and tokens without touching the original', async () => {
  const egg = newPet(0)
  const fed = feed(egg, tokens(2000), false)
  expect(fed.xp).toBe(2000)
  expect(fed.tokens.output).toBe(2000)
  expect(fed.turns).toBe(1)
  expect(egg.xp).toBe(0)
})

test('the egg hatches into a baby after enough tokens', async () => {
  const fed = feed(newPet(0), tokens(6000), false)
  const { pet, evolved } = evolve(fed, 1)
  expect(evolved?.id).toBe('baby')
  expect(pet.stage).toBe(1)
  expect(pet.stageXp).toBe(0)
})

test('the kind of work decides the child it becomes', async () => {
  let p = { ...newPet(0), stage: 1, form: 'baby' }
  for (let i = 0; i < 5; i += 1) p = onTool(p, 'Bash', false)
  p = onTool(p, 'Read', false)
  const { evolved } = evolve(feed(p, tokens(200_000), false), 1)
  expect(evolved?.id).toBe('child-run')
})

test('talk of bugs leans it toward fighting, kind words cheer it up', async () => {
  const { pet, isKind, isDebug } = onPrompt(newPet(0), 'このバグ直して、ありがとう')
  expect(isKind).toBe(true)
  expect(isDebug).toBe(true)
  expect(pet.stageTraits.debug).toBe(3)
  expect(pet.mood).toBe(68)
})

test('an unhappy child grows into the dark adult', async () => {
  const child = { ...newPet(0), stage: 2, form: 'child-build', mood: 20, stageTraits: { build: 9, read: 0, run: 0, team: 0, debug: 0 } }
  const fed = feed(child, tokens(1_100_000), false)
  expect(evolve(fed, 1).evolved).toBe(undefined)
  expect(evolve(fed, 13 * HOUR).evolved?.id).toBe('adult-build-dark')
})

test('a happy child grows into the bright adult', async () => {
  const child = { ...newPet(0), stage: 2, form: 'child-read', mood: 90, stageTraits: { build: 0, read: 4, run: 0, team: 0, debug: 0 } }
  const fed = feed(child, tokens(1_100_000), false)
  expect(evolve(fed, 13 * HOUR).evolved?.id).toBe('adult-read')
})

test('time empties the belly and hunger sours the mood', async () => {
  const p = { ...newPet(HOUR), fullness: 8, mood: 50 }
  const later = elapse(p, 11 * HOUR)
  expect(later.fullness).toBe(0)
  expect(later.mood).toBe(50 - 3 * 8)
})

test('petting has a cooldown', async () => {
  const once = stroke(newPet(0), 20 * 60_000)
  expect(once.isPetted).toBe(true)
  expect(stroke(once.pet, 21 * 60_000).isPetted).toBe(false)
})

test('a broken save starts a new egg; a good one is kept', async () => {
  expect(parsePet('junk', 5).form).toBe('egg')
  expect(parsePet({ form: 'nope', xp: 1 }, 5).form).toBe('egg')
  expect(parsePet({ ...newPet(0), form: 'adult-team', xp: 42 }, 5).xp).toBe(42)
})

test('every sprite grid is 16 wide and every form draws', async () => {
  for (const grid of Object.values(GRIDS)) for (const row of grid) expect(row.length).toBe(SIZE)
  for (const form of Object.values(FORMS)) {
    for (let f = 0; f < 4; f += 1) expect(pixels(form, f).length).toBe(SIZE)
    expect(cellsOf(form, 0).length).toBe(Math.ceil((16 * 8 * 12) / 3) * 4)
  }
})

test('base64 matches the standard alphabet with padding', async () => {
  expect(toBase64(new Uint8Array([77, 97, 110]))).toBe('TWFu')
  expect(toBase64(new Uint8Array([77, 97]))).toBe('TWE=')
  expect(toBase64(new Uint8Array([77]))).toBe('TQ==')
})

test('each kind of form has pixels of its own, and a dark adult keeps its twin\'s shape', async () => {
  const bright = Object.values(FORMS).filter(f => f.isDark !== true)
  const drawn = new Set(bright.map(f => gridOf(f).join('\n')))
  expect(drawn.size).toBe(bright.length)
  const dark = FORMS['adult-run-dark']
  const twin = FORMS['adult-run']
  if (dark === undefined || twin === undefined) throw new Error('missing form')
  expect(gridOf(dark)).toBe(gridOf(twin))
  expect(cellsOf(dark, 0) === cellsOf(twin, 0)).toBe(false)
})

test('petWait tells how long until the next pat, and zero once it is allowed', async () => {
  const once = stroke(newPet(0), 20 * 60_000)
  expect(petWait(once.pet, 23 * 60_000)).toBe(7 * 60_000)
  expect(petWait(once.pet, 30 * 60_000)).toBe(0)
  expect(petWait(newPet(0), HOUR)).toBe(0)
})

test('a save written before loading (clock at zero) is repaired: birth from its earliest real time, hunger undone', async () => {
  const broken = {
    ...newPet(0),
    stage: 1,
    form: 'baby',
    xp: 67_298,
    fullness: 0,
    mood: 42,
    moodSum: 30,
    moodSamples: 4,
    stageAt: 1_000 * HOUR,
    pettedAt: 1_001 * HOUR,
    updatedAt: 1_030 * HOUR,
  }
  const fixed = parsePet(broken, 1_031 * HOUR)
  expect(fixed.bornAt).toBe(1_000 * HOUR)
  expect(fixed.fullness).toBe(80)
  expect(fixed.mood).toBe(60)
  expect(fixed.moodSamples).toBe(0)
  expect(fixed.xp).toBe(67_298)
  expect(fixed.history).toEqual(['egg'])
})

test('a fresh save with nothing but zeros is born now', async () => {
  const fixed = parsePet({ ...newPet(0) }, 500 * HOUR)
  expect(fixed.bornAt).toBe(500 * HOUR)
  expect(fixed.updatedAt).toBe(500 * HOUR)
})

test('time does not pass from a clock at zero', async () => {
  const p = elapse(newPet(0), 500 * HOUR)
  expect(p.fullness).toBe(80)
  expect(p.updatedAt).toBe(500 * HOUR)
})
