import type { Trait } from '../types'
import type { Form } from './pet'

/** 16×16 pixels, drawn as 16 columns × 8 rows of half blocks. */
export const SIZE = 16
export const COLUMNS = SIZE
export const ROWS = SIZE / 2

const DEFAULT = 0x01000000
const UPPER_HALF = 0x2580
const LOWER_HALF = 0x2584
const SPACE = 0x20

type Grid = readonly string[]

const EGG: Grid = [
  '................',
  '......DDDD......',
  '....DDWWWWDD....',
  '...DWWWWWWWWD...',
  '...DWWAWWWAWD...',
  '..DWWWWWWWWWWD..',
  '..DWAAWWWWAAWD..',
  '..DWWWWWWWWWWD..',
  '..DWWWWAWWWWWD..',
  '..DWWWWWWWWWWD..',
  '..DWAWWWWWWAWD..',
  '...DWWWWWWWWD...',
  '...DWWWWWWWWD...',
  '....DDWWWWDD....',
  '......DDDD......',
  '................',
]

const BABY: Grid = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '.....DDDDDD.....',
  '....DBBBBBBD....',
  '...DBBBBBBBBD...',
  '...DBEBBBBEBD...',
  '...DBEBBBBEBD...',
  '...DBBBMMBBBD...',
  '...DBBBBBBBBD...',
  '....DBBBBBBD....',
  '.....DDDDDD.....',
  '................',
  '................',
]

/** Each form past the baby has its own pixels; a dark adult shares its bright twin's, recolored. */
const FORM_GRIDS: Record<string, Grid> = {
  // ペンコ: ベレー帽と鉛筆
  'child-build': [
    '................',
    '................',
    '.....AAAAA......',
    '....AAAAAAAA....',
    '.....DDDDDD...M.',
    '....DBBBBBBD..A.',
    '...DBBBBBBBBD.A.',
    '...DBEBBBBEBD.A.',
    '...DBEBBBBEBDDA.',
    '...DBBBMMBBBBBA.',
    '...DBWWWWWWBD.A.',
    '...DBWWWWWWBD.W.',
    '....DBBBBBBD....',
    '....DBD..DBD....',
    '....DDD..DDD....',
    '................',
  ],
  // ルーペン: 丸めがねと本
  'child-read': [
    '................',
    '................',
    '................',
    '......DDDD......',
    '....DDBBBBDD....',
    '...DBBBBBBBBD...',
    '..DDDDDBBDDDDD..',
    '..DWWEDDDDWWED..',
    '..DWWEDBBDWWED..',
    '..DDDDDBBDDDDD..',
    '...DBBBMMBBBD...',
    '..DAAAAAAAAAAD..',
    '..DAWWWAAWWWAD..',
    '..DAAAAAAAAAAD..',
    '...DDD....DDD...',
    '................',
  ],
  // バシュー: 稲妻の髪としっぽ
  'child-run': [
    '................',
    '......A...A.....',
    '.....AA..AA.....',
    '....AAA.AAA.....',
    '....DDDDDDDD....',
    '...DBBBBBBBBD...',
    '...DBBBBBBBBD...',
    '...DBEBBBBEBD...',
    '...DBEEBBEEBD...',
    '...DBBBMMBBBD.A.',
    '...DBWWWWWWBDAA.',
    '...DBWWWWWWBD.A.',
    '....DBBBBBBDAA..',
    '....DBD..DBD....',
    '....DDD..DDD....',
    '................',
  ],
  // ムレット: 小さな仲間ふたり
  'child-team': [
    '................',
    '................',
    '................',
    '......DDDD......',
    '....DDBBBBDD....',
    '...DBBBBBBBBD...',
    '...DBEBBBBEBD...',
    '...DBEBBBBEBD...',
    '...DBBBMMBBBD...',
    '.DD.DBBBBBBD.DD.',
    'DAAD.DBBBBD.DAAD',
    'DEAD.DDDDDD.DEAD',
    'DAAD........DAAD',
    '.DD..........DD.',
    '................',
    '................',
  ],
  // バグトリ: 触角と甲羅の虫
  'child-debug': [
    '................',
    '....D......D....',
    '.....D....D.....',
    '......DDDD......',
    '.....DBBBBD.....',
    '....DBEBBEBD....',
    '....DBEMMEBD....',
    '...DDDDDDDDDD...',
    '.D.DAAADDAAAD.D.',
    '..DDAWADDAWADD..',
    '.D.DAAADDAAAD.D.',
    '..DDAAADDAAADD..',
    '....DAADDAAD....',
    '.....DDDDDD.....',
    '................',
    '................',
  ],
  // コミッター: ヘルメットと作業着
  'adult-build': [
    '................',
    '.....AAAAAA.....',
    '....AAAWWAAA....',
    '...AAAAAAAAAA...',
    '..DDDDDDDDDDDD..',
    '...DBBBBBBBBD...',
    '...DBEEBBEEBD...',
    '...DBEEBBEEBD...',
    '...DBBBMMBBBD...',
    '..DDDBBBBBBDDD..',
    '.DBBDWWAAWWDBBD.',
    '.DBBDWWWWWWDBBD.',
    '..DD.DWWWWD.DD..',
    '....DBBD.DBBD...',
    '....DDDD.DDDD...',
    '................',
  ],
  // ライブラリオン: たてがみのライオン
  'adult-read': [
    '................',
    '....AA.AA.AA....',
    '...AAAAAAAAAA...',
    '..AAADDDDDDAAA..',
    '.AAADBBBBBBDAAA.',
    '.AADBBBBBBBBDAA.',
    '.AADBEEBBEEBDAA.',
    '.AADBEEBBEEBDAA.',
    '.AADBBBWWBBBDAA.',
    '..AADBBMMBBDAA..',
    '...AADDDDDDAA...',
    '...DBBBBBBBBD...',
    '..DBDWWWWWWDBD..',
    '...DBBD..DBBD...',
    '...DDDD..DDDD...',
    '................',
  ],
  // シェルゴン: 角とおなかのプロンプト
  'adult-run': [
    '................',
    '...D........D...',
    '...DA......AD...',
    '....DADDDDAD....',
    '....DBBBBBBD....',
    '...DBBBBBBBBD...',
    '...DBEEBBEEBD...',
    '...DBBEBBEBBD...',
    '...DBBMMMMBBD...',
    '..DBBDDDDDDBBD..',
    '.DBBDAWWWWWDBBD.',
    '.DBBDWAWWWWDBBD.',
    '..DDDAWAAWWDDAA.',
    '....DBBDDBBD.AA.',
    '....DDDDDDDD....',
    '................',
  ],
  // オーケストラ: 燕尾服と指揮棒
  'adult-team': [
    '................',
    '......DDDD......',
    '....DDDDDDDD....',
    '...DDBBBBBBDD...',
    '...DBBBBBBBBD...',
    '...DBEEBBEEBD...',
    '...DBBBBBBBBD...',
    '...DBBBMMBBBD...',
    '....DAADDAAD....',
    '...DDDDWWDDDD..A',
    '..DDDDDWWDDDDDA.',
    '..DBDDDWWDDDBA..',
    '...DDDDDDDDDD...',
    '....DD....DD....',
    '...DDD....DDD...',
    '................',
  ],
  // デバッガイ: 兜と剣と盾
  'adult-debug': [
    '................',
    '.......A........',
    '......AAA.....W.',
    '.....DDDDDD...W.',
    '....DBBBBBBD..W.',
    '...DBBBBBBBBD.W.',
    '...DDEEDDEEDD.W.',
    '...DBBBBBBBBD.W.',
    '....DDDDDDDD..W.',
    'DDDDDDBBBBD..AAA',
    'DAWADDBBBBDBBDA.',
    'DWWWDDWWWWD.....',
    'DAWADDBBBBD.....',
    '.DDD.DBDDBD.....',
    '.....DDDDDD.....',
    '................',
  ],
  // アーキテクトン: 設計図の冠のゴーレム
  'ultimate-build': [
    '...A..AAAA..A...',
    '...AAAAAAAAAA...',
    '..DDDDDDDDDDDD..',
    '..DBBBBBBBBBBD..',
    '..DBEEBBBBEEBD..',
    '..DBEEBBBBEEBD..',
    '..DBBBBBBBBBBD..',
    '..DBBBMMMMBBBD..',
    '.DDDDDDDDDDDDDD.',
    'DBBDAWAWAWAWDBBD',
    'DBBDWAWAWAWADBBD',
    'DBBDAWAWAWAWDBBD',
    'DDDDDDDDDDDDDDDD',
    '...DBBBD.DBBBD..',
    '...DDDDD.DDDDD..',
    '................',
  ],
  // オラクリオ: 第三の目のふくろう
  'ultimate-read': [
    '..D..........D..',
    '..DD........DD..',
    '..DBDDDDDDDDBD..',
    '..DBBBBAABBBBD..',
    '.DBWWWBBBBWWWBD.',
    '.DBWEEWBBWEEWBD.',
    '.DBWEEWBBWEEWBD.',
    '.DBBWWWMMWWWBBD.',
    'AADBBBBMMBBBBDAA',
    'AAADBWWWWWWBDAAA',
    '.AADBWWWWWWBDAA.',
    '..AADBWWWWBDAA..',
    '....DBBBBBBD....',
    '.....DADDAD.....',
    '................',
    '................',
  ],
  // カーネルドラゴン: 翼と牙の竜
  'ultimate-run': [
    '.D............D.',
    '.DA..........AD.',
    '..DA.DDDDDD.AD..',
    '...DDBBBBBBDD...',
    'A..DBEEBBEEBD..A',
    'AA.DBBEBBEBBD.AA',
    'AAADBBBBBBBBDAAA',
    'AAAADWBWWBWDAAAA',
    '.AAADDDDDDDDAAA.',
    '..ADBBDWWDBBDA..',
    '...DBBDWWDBBD...',
    '...DBBDWWDBBD...',
    '....DBDDDDBD.AA.',
    '...DBBD..DBBDDA.',
    '...DDDD..DDDD...',
    '................',
  ],
  // マエストロス: 光の輪と仲間たち
  'ultimate-team': [
    '....AAAAAAAA....',
    '...A........A...',
    '....AAAAAAAA....',
    '.....DDDDDD.....',
    '....DBBBBBBD....',
    '...DBEEBBEEBD...',
    '...DBEEBBEEBD...',
    '...DBBBMMBBBD...',
    '....DAADDAAD....',
    '.DD.DDDWWDDD.DD.',
    'DAED.DDWWDD.DEAD',
    'DAAD.DDWWDD.DAAD',
    '.DD.DDDDDDDD.DD.',
    '.....DD..DD.....',
    '....DDD..DDD....',
    '................',
  ],
  // ゼロバグ: 角と鎧の甲虫騎士
  'ultimate-debug': [
    '.......AA.......',
    '......AAAA......',
    '.......AA.......',
    '....DDDAADDD....',
    '...DBBBBBBBBD...',
    '...DBEEBBEEBD...',
    '...DBEEBBEEBD...',
    '..DDDDDDDDDDDD..',
    '.DAAAAADDAAAAAD.',
    'DDABAAADDAAABADD',
    '.DAAAAADDAAAAAD.',
    'DDAAABADDABAAADD',
    '.DAAAAADDAAAAAD.',
    '..DDAAADDAAADD..',
    '.D..DD....DD..D.',
    '................',
  ],
}

export const GRIDS: Record<string, Grid> = { egg: EGG, baby: BABY, ...FORM_GRIDS }

const TRAIT_COLOR: Record<Trait, { body: number; accent: number }> = {
  build: { body: 0xff9a52, accent: 0x6b4bd6 },
  read: { body: 0x4cc3d1, accent: 0xf2c12e },
  run: { body: 0xf6d04d, accent: 0x3d7bff },
  team: { body: 0x6fd17d, accent: 0xff6fa8 },
  debug: { body: 0xe8565b, accent: 0xf4f0e6 },
}

const BABY_BODY = 0xf6a9c4
const EGG_SPOTS = 0xd9a85b
const OUTLINE = 0x2a2230
const EYE = 0x141018
const BELLY = 0xfff4e2
const MOUTH = 0x9a2d42
const DARK_EYE = 0xff3040
const DARK_SHADE = 0.55

function shade(color: number, by: number): number {
  const r = Math.round(((color >> 16) & 0xff) * by)
  const g = Math.round(((color >> 8) & 0xff) * by)
  const b = Math.round((color & 0xff) * by)
  return (r << 16) | (g << 8) | b
}

function paletteOf(form: Form): Record<string, number> {
  const trait = TRAIT_COLOR[form.trait ?? 'build']
  const body = form.stage === 1 ? BABY_BODY : trait.body
  const accent = form.stage === 0 ? EGG_SPOTS : trait.accent
  return {
    D: OUTLINE,
    B: form.isDark === true ? shade(body, DARK_SHADE) : body,
    E: form.isDark === true ? DARK_EYE : EYE,
    W: BELLY,
    M: MOUTH,
    A: accent,
  }
}

function shiftDown(grid: Grid): Grid {
  return ['.'.repeat(SIZE), ...grid.slice(0, SIZE - 1)]
}

function shiftSide(grid: Grid, by: number): Grid {
  return grid.map(row => (by > 0 ? `.${row.slice(0, SIZE - 1)}` : `${row.slice(1)}.`))
}

/** Closed eyes: the lowest row of each eye becomes a line, the rest skin. */
function blink(grid: Grid): Grid {
  return grid.map((row, y) =>
    Array.from(row, (px, x) => {
      if (px !== 'E') return px
      return grid[y + 1]?.[x] === 'E' ? 'B' : 'D'
    }).join(''),
  )
}

export const FRAMES = 4

/** The grid a form is drawn from: its own, or for a dark adult its bright twin's. */
export function gridOf(form: Form): Grid {
  if (form.stage === 0) return EGG
  if (form.stage === 1) return BABY
  return FORM_GRIDS[form.id.replace(/-dark$/, '')] ?? BABY
}

/** The pixels of a form at one animation frame: it bounces and blinks; the egg wobbles. */
export function pixels(form: Form, frame: number): Grid {
  const body = gridOf(form)
  const step = frame % FRAMES
  if (form.stage === 0) return step === 1 ? shiftSide(body, 1) : step === 3 ? shiftSide(body, -1) : body
  if (step === 1) return shiftDown(body)
  if (step === 3) return blink(body)
  return body
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

export function toBase64(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0
    const b = bytes[i + 1]
    const c = bytes[i + 2]
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0)
    out += BASE64.charAt((n >> 18) & 63) + BASE64.charAt((n >> 12) & 63)
    out += b === undefined ? '=' : BASE64.charAt((n >> 6) & 63)
    out += c === undefined ? '=' : BASE64.charAt(n & 63)
  }
  return out
}

function cell(top: number | undefined, bottom: number | undefined): [number, number, number] {
  if (top === undefined && bottom === undefined) return [SPACE, DEFAULT, DEFAULT]
  if (top === undefined) return [LOWER_HALF, bottom ?? DEFAULT, DEFAULT]
  return [UPPER_HALF, top, bottom ?? DEFAULT]
}

/** The Raster's `cells`: each terminal cell paints an upper and a lower pixel. */
export function encode(grid: Grid, palette: Record<string, number>): string {
  const words = new Uint32Array(COLUMNS * ROWS * 3)
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLUMNS; x += 1) {
      const [glyph, fg, bg] = cell(palette[grid[y * 2]?.[x] ?? '.'], palette[grid[y * 2 + 1]?.[x] ?? '.'])
      const at = (y * COLUMNS + x) * 3
      words[at] = glyph
      words[at + 1] = fg
      words[at + 2] = bg
    }
  }
  return toBase64(new Uint8Array(words.buffer))
}

const SHADOW = 0x4a4658

/** The same pixels in one flat color: how the book shows a form not met yet. */
function shadowPalette(): Record<string, number> {
  return { D: SHADOW, B: SHADOW, E: SHADOW, W: SHADOW, M: SHADOW, A: SHADOW }
}

export function cellsOf(form: Form, frame: number, isShadow = false): string {
  return encode(pixels(form, frame), isShadow ? shadowPalette() : paletteOf(form))
}
