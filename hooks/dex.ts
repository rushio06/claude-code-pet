import type { Pet } from '../types'
import { FORMS, STAGE_LABEL, TRAIT_LABEL } from './pet'
import type { Form } from './pet'

/** Every form in the book's order: by stage, then by kind of work. */
export const DEX: readonly Form[] = Object.values(FORMS)

export function isSeen(pet: Pet, form: Form): boolean {
  return pet.history.includes(form.id)
}

export function seenCount(pet: Pet): number {
  return DEX.filter(f => isSeen(pet, f)).length
}

/** Wraps a page number into the book, either way. */
export function pageAt(index: number): number {
  return ((index % DEX.length) + DEX.length) % DEX.length
}

/** How a form is reached, said plainly: the book's hint. */
export function hintOf(form: Form): string {
  const trait = form.trait === undefined ? '' : TRAIT_LABEL[form.trait]
  if (form.stage === 0) return 'さいしょの姿。トークンを食べるとかえる'
  if (form.stage === 1) return 'たまごがかえると生まれる'
  if (form.stage === 2) return `ようじの間に「${trait}」がいちばん多いと進化する`
  if (form.stage === 3) {
    const mood = form.isDark === true ? '60より低い' : '60以上'
    return `こどもの間に「${trait}」がいちばん多く、きげんの平均が${mood}と進化する`
  }
  return `おとなの間に「${trait}」がいちばん多いと進化する`
}

export function kindOf(form: Form): string {
  const trait = form.trait === undefined ? '' : ` ・ ${TRAIT_LABEL[form.trait]}型`
  const dark = form.isDark === true ? ' ・ 暗い姿' : ''
  return `${STAGE_LABEL[form.stage] ?? ''}${trait}${dark}`
}
