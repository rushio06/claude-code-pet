import { atom, read, update } from 'claude-code'
import type { EngineInterface as Engine, Register } from 'claude-code'

import type { Pet } from '../types'
import {
  STAGE_LABEL,
  TRAITS,
  TRAIT_LABEL,
  bar,
  cleanName,
  displayName,
  dominant,
  elapse,
  evolve,
  feed,
  fmt,
  formOf,
  hearts,
  mood,
  newPet,
  onPrompt,
  onTool,
  parsePet,
  petWait,
  progress,
  stroke,
  toTotals,
} from './pet'
import { DEX, hintOf, isSeen, kindOf, pageAt, seenCount } from './dex'
import { COLUMNS, ROWS, cellsOf } from './sprite'

const PANE = 'code-pet'
const TITLE = 'コードペット'
const SPRITE_KEY = 'sprite'
const DEX_PANE = 'code-pet-dex'
const DEX_TITLE = 'コードペット図鑑'
const DEX_KEY = 'dex'
const SAVE_KEY = 'pet-1'
const FRAME_MS = 500
const LIVE_MS = 60_000
const DAY = 86_400_000

const pet = atom({ plugin: 'code-pet', key: 'pet' } as const, newPet(0), { shape: 'pet-1' })
const dexIndex = atom({ plugin: 'code-pet', key: 'dexIndex' } as const, 0)
const isRevealed = atom({ plugin: 'code-pet', key: 'isRevealed' } as const, false)

function statusOf(p: Pet, now: number): string {
  const pr = progress(p, now)
  const grow = pr.isFinal ? '完成' : `成長 ${Math.floor((Math.min(pr.xp, pr.needXp) / pr.needXp) * 100)}%`
  return `${displayName(p)} ${hearts(p.mood)} ${grow}`
}

let frame = 0
let form = formOf(newPet(0))
let dexView = { form: formOf(newPet(0)), isShadow: false }

let loading: Promise<void> | undefined

/** Reads the save into the pet once, before anything changes or saves it; callers at once share one read. */
function load($: Engine): Promise<void> {
  loading ??= (async () => {
    const now = await $.clock.now()
    const saved = parsePet(await $.store.get(SAVE_KEY), now)
    await update($, pet, () => saved)
  })()
  return loading
}

/** Every change goes through here: time passes, the change applies, it may evolve, it is saved. */
async function change($: Engine, fn: (p: Pet, now: number) => Pet): Promise<Pet> {
  await load($)
  const now = await $.clock.now()
  let evolvedName: string | undefined
  const next = await update($, pet, cur => {
    const result = evolve(fn(elapse(cur, now), now), now)
    evolvedName = result.evolved?.name
    return result.pet
  })
  form = formOf(next)
  await $.store.set(SAVE_KEY, next)
  $.ui.status(statusOf(next, now))
  if (evolvedName !== undefined) {
    $.ui.toast(next.stage === 1 ? `たまごがかえった！ ${evolvedName} が生まれました` : `進化！ ${evolvedName} になりました`)
  }
  return next
}

const MINUTE = 60_000

function waitText(ms: number): string {
  return `あと ${Math.ceil(ms / MINUTE)} 分でまたなでられます`
}

/** Pats the pet (the pane's button and /pet なでる both come here) and says how it went. */
async function pat($: Engine): Promise<string> {
  await load($)
  const now = await $.clock.now()
  const before = elapse(await read($, pet), now)
  const { isPetted } = stroke(before, now)
  const after = await change($, (p, t) => stroke(p, t).pet)
  if (!isPetted) return `さっきなでたばかりです。${waitText(petWait(after, now))}。`
  return `なでました。${displayName(after)} はうれしそうです（きげん ${Math.round(before.mood)} → ${Math.round(after.mood)}）。`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await change($, p => p)

    await $.command.register({
      name: 'pet',
      description: 'コードペットを開く（/pet なでる、/pet ずかん、/pet name 名前）',
      argumentHint: '[なでる | ずかん | name 名前]',
    })

    $.clock.every(FRAME_MS, () => {
      frame += 1
      void $.ui.blit({ requestId: PANE, key: SPRITE_KEY, cells: cellsOf(form, frame) })
      void $.ui.blit({ requestId: DEX_PANE, key: DEX_KEY, cells: cellsOf(dexView.form, frame, dexView.isShadow) })
    })
    $.clock.every(LIVE_MS, () => change($, p => p))

    void $.ui.open({ id: PANE, title: TITLE })
    return next(e)
  })

  on('command.run', { command: 'pet' }, async ($, e) => {
    const args = e.args.trim()
    if (args === 'なでる' || args === 'pat') {
      return { text: await pat($) }
    }
    if (args === 'ずかん' || args === '図鑑' || args === 'dex') {
      await load($)
      const p = await read($, pet)
      await $.ui.open({ id: DEX_PANE, title: DEX_TITLE })
      return { text: `図鑑を開きました（${seenCount(p)}/${DEX.length}）。n で次、b で前、v で全部の姿を見られます。` }
    }
    if (args.startsWith('name')) {
      const name = cleanName(args.slice('name'.length))
      const p = await change($, cur => ({ ...cur, name }))
      return { text: name === '' ? '名前を消しました。' : `${displayName(p)} と呼ぶことにしました。` }
    }
    await $.ui.open({ id: PANE, title: TITLE })
    return { text: 'コードペットを開きました。p でなでられます。' }
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.command === undefined && e.isMeta !== true) {
      await change($, p => onPrompt(p, e.text).pet)
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny === undefined) await change($, p => onTool(p, e.tool, ran.isError === true))
    return ran
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.usage !== undefined) {
      const used = toTotals(e.usage)
      await change($, p => feed(p, used, e.isAborted))
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { Box, Text, Button } = els
    const now = await $.clock.now()
    const p = await read($, pet)
    const f = formOf(p)
    const pr = progress(p, now)
    const age = p.bornAt > 0 ? Math.floor((now - p.bornAt) / DAY) + 1 : 1
    const lean = p.stage >= 2 ? `${TRAIT_LABEL[f.trait ?? 'build']}型` : `いまは${TRAIT_LABEL[dominant(p.stageTraits)]}気味`
    const pct = pr.isFinal ? 100 : Math.floor((Math.min(pr.xp, pr.needXp) / pr.needXp) * 100)
    const waitHours = pr.isFinal ? 0 : Math.ceil(Math.max(0, pr.needAge - pr.age) / 3_600_000)
    const topTrait = Math.max(1, ...TRAITS.map(t => p.stageTraits[t]))
    const patWait = petWait(p, now)

    const sprite =
      'Raster' in els ? (
        <els.Raster key={SPRITE_KEY} columns={COLUMNS} rows={ROWS} cells={cellsOf(f, frame)} />
      ) : (
        <Text>{`[${f.name}]`}</Text>
      )

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" gap={2}>
          {sprite}
          <Box flexDirection="column">
            <Text bold>{displayName(p)}</Text>
            <Text dimColor>
              {STAGE_LABEL[p.stage]} ・ {lean} ・ {age}日目
            </Text>
            <Text>満腹　 {hearts(p.fullness)}</Text>
            <Text>
              きげん {hearts(p.mood)} <Text dimColor>{Math.round(p.mood)} {mood(p)}</Text>
            </Text>
            <Text>
              成長　 {bar(pct, 100, 10)} {pct}%
            </Text>
            {pct >= 100 && waitHours > 0 && <Text dimColor>あと {waitHours} 時間で進化できます</Text>}
          </Box>
        </Box>

        <Box flexDirection="column">
          <Text bold>この段階の育ち方</Text>
          {TRAITS.map(t => (
            <Text key={t}>
              {TRAIT_LABEL[t].padEnd(4, '　')} {bar(p.stageTraits[t], topTrait, 8)} <Text dimColor>{p.stageTraits[t]}</Text>
            </Text>
          ))}
        </Box>

        <Text dimColor>
          食べたトークン {fmt(p.tokens.input + p.tokens.output + p.tokens.cacheRead + p.tokens.cacheWrite)}（出力{' '}
          {fmt(p.tokens.output)}）・ {p.turns} ターン
        </Text>

        <Box flexDirection="row" gap={2}>
          <Button key="pat" hotkey="p" onPress={async () => $.ui.toast(await pat($))}>
            なでる
          </Button>
          <Button key="dex" hotkey="z" onPress={() => $.ui.open({ id: DEX_PANE, title: DEX_TITLE })}>
            ずかん
          </Button>
        </Box>
        {patWait > 0 && <Text dimColor>{waitText(patWait)}</Text>}
        <Text dimColor>書く・調べる・動かす・任せる、バグとの戦い、それとお礼の言葉で育ち方が変わります。</Text>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: DEX_PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { Box, Text, Button } = els
    const p = await read($, pet)
    const page = pageAt(await read($, dexIndex))
    const reveal = await read($, isRevealed)
    const shown = DEX[page] ?? DEX[0]
    if (shown === undefined) return <Text dimColor>図鑑は空です。</Text>
    const seen = isSeen(p, shown)
    const isNow = p.form === shown.id
    dexView = { form: shown, isShadow: !seen && !reveal }
    const turn = (by: number) => update($, dexIndex, i => pageAt(i + by))

    const sprite =
      'Raster' in els ? (
        <els.Raster key={DEX_KEY} columns={COLUMNS} rows={ROWS} cells={cellsOf(shown, frame, dexView.isShadow)} />
      ) : (
        <Text>{seen || reveal ? `[${shown.name}]` : '[？？？]'}</Text>
      )

    return (
      <Box flexDirection="column" gap={1}>
        <Text dimColor>
          No.{String(page + 1).padStart(2, '0')} / {DEX.length} ・ 会えた姿 {seenCount(p)}
        </Text>
        <Box flexDirection="row" gap={2}>
          {sprite}
          <Box flexDirection="column">
            <Text bold>
              {seen || reveal ? shown.name : '？？？'}
              {isNow ? ' ← いまの姿' : ''}
            </Text>
            <Text dimColor>{kindOf(shown)}</Text>
            <Text>{hintOf(shown)}</Text>
            {!seen && <Text dimColor>{reveal ? 'まだ会っていない姿（のぞき見中）' : 'まだ会っていない姿'}</Text>}
          </Box>
        </Box>

        <Box flexDirection="row" gap={2}>
          <Button key="prev" hotkey="b" onPress={() => turn(-1)}>
            前
          </Button>
          <Button key="next" hotkey="n" onPress={() => turn(1)}>
            次
          </Button>
          <Button key="reveal" hotkey="v" onPress={() => update($, isRevealed, v => !v)}>
            {reveal ? '影にもどす' : '全部見る'}
          </Button>
        </Box>

        <Box flexDirection="column">
          {[0, 1, 2, 3, 4].map(stage => (
            <Text key={`stage-${stage}`}>
              <Text dimColor>{(STAGE_LABEL[stage] ?? '').padEnd(3, '　')} </Text>
              {DEX.filter(f => f.stage === stage)
                .map(f => {
                  const mark = f.id === shown.id ? '▶' : isSeen(p, f) ? '●' : '○'
                  return `${mark}${isSeen(p, f) || reveal ? f.name : '？？？'}`
                })
                .join(' ')}
            </Text>
          ))}
        </Box>
      </Box>
    )
  })
}
