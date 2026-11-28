import { expect, test } from 'claude-code/testing'

import { DEX, hintOf, isSeen, kindOf, pageAt, seenCount } from './dex'
import { FORMS, newPet } from './pet'
import { cellsOf } from './sprite'

test('the book lists all 22 forms, egg first', async () => {
  expect(DEX.length).toBe(22)
  expect(DEX[0]?.id).toBe('egg')
})

test('pages wrap both ways', async () => {
  expect(pageAt(-1)).toBe(21)
  expect(pageAt(22)).toBe(0)
})

test('a form counts as seen once the pet has been it', async () => {
  const p = { ...newPet(0), history: ['egg', 'baby', 'child-run'] }
  expect(seenCount(p)).toBe(3)
  const run = FORMS['child-run']
  const read = FORMS['child-read']
  if (run === undefined || read === undefined) throw new Error('missing form')
  expect(isSeen(p, run)).toBe(true)
  expect(isSeen(p, read)).toBe(false)
})

test('hints say what grows each form', async () => {
  const dark = FORMS['adult-team-dark']
  if (dark === undefined) throw new Error('missing form')
  expect(hintOf(dark)).toBe('こどもの間に「まとめる」がいちばん多く、きげんの平均が60より低いと進化する')
  expect(kindOf(dark)).toBe('おとな ・ まとめる型 ・ 暗い姿')
})

test('a form not met yet is drawn as a shadow', async () => {
  const f = FORMS['ultimate-run']
  if (f === undefined) throw new Error('missing form')
  expect(cellsOf(f, 0, true) === cellsOf(f, 0)).toBe(false)
})
