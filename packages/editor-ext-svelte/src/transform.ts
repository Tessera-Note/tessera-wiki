import { diffChars, diffWordsWithSpace } from 'diff'
import { Mark, type Node as PMNode } from '@tiptap/pm/model'
import { Transform, type Step } from '@tiptap/pm/transform'

export interface Options {
  complexSteps?: boolean
  wordDiffs?: boolean
  simplifyDiff?: boolean
}

function replaceMiddle(tr: Transform, before: PMNode, after: PMNode, start: number) {
  const first = before.content.findDiffStart(after.content)
  const end = before.content.findDiffEnd(after.content)
  if (first === null || !end) return
  const overlap = Math.max(0, first - Math.min(end.a, end.b))
  const to = end.a + overlap
  tr.replace(start + first, start + to, after.slice(first, end.b + overlap))
}
function updateFormatting(tr: Transform, target: PMNode, start: number) {
  target.forEach((next, offset) => {
    const from = start + offset,
      to = from + next.nodeSize
    const obsolete = new Set<Mark>()
    let same = true
    tr.doc.nodesBetween(from, to, (n) => {
      if (!n.isText) return
      if (!Mark.sameSet(n.marks, next.marks)) same = false
      for (const mark of n.marks) if (!mark.isInSet(next.marks)) obsolete.add(mark)
    })
    if (same) return
    for (const mark of obsolete) tr.removeMark(from, to, mark)
    for (const mark of next.marks) tr.addMark(from, to, mark)
  })
}

function textEdits(tr: Transform, a: PMNode, b: PMNode, start: number, opts: Required<Options>) {
  const compare = opts.wordDiffs ? diffWordsWithSpace : diffChars
  const chunks = compare(a.textContent, b.textContent, { maxEditLength: 2048 })
  if (!chunks) {
    replaceMiddle(tr, a, b, start)
    return
  }
  let left = 0,
    right = 0
  for (const part of chunks) {
    const n = part.value.length
    if (part.removed) tr.delete(start + right, start + right + n)
    else if (part.added) tr.insert(start + right, b.content.cut(right, right + n))
    if (!part.added) left += n
    if (!part.removed) right += n
  }
  if (left !== a.content.size || right !== b.content.size)
    throw new RangeError('Invalid text offsets')
  updateFormatting(tr, b, start)
}

function reconcile(
  tr: Transform,
  before: PMNode,
  after: PMNode,
  start: number,
  opts: Required<Options>,
) {
  if (before.eq(after)) return
  if (
    before.isTextblock &&
    before.children.every((n) => n.isText) &&
    after.children.every((n) => n.isText)
  ) {
    if (opts.complexSteps) textEdits(tr, before, after, start, opts)
    else replaceMiddle(tr, before, after, start)
    return
  }
  if (before.childCount !== after.childCount || before.inlineContent || !opts.complexSteps) {
    replaceMiddle(tr, before, after, start)
    return
  }
  let pos = start + before.content.size
  for (let i = before.childCount - 1; i >= 0; i--) {
    const a = before.child(i),
      b = after.child(i)
    pos -= a.nodeSize
    if (a.eq(b)) continue
    if (a.type !== b.type || a.isText) {
      tr.replaceWith(pos, pos + a.nodeSize, b)
      continue
    }
    if (!a.sameMarkup(b)) tr.setNodeMarkup(pos, b.type, b.attrs, b.marks)
    if (!a.isLeaf) reconcile(tr, a, b, pos + 1, opts)
  }
}
function compact(tr: Transform) {
  const steps: Step[] = []
  for (const step of tr.steps) {
    const merged = steps.at(-1)?.merge(step)
    if (merged) steps[steps.length - 1] = merged
    else steps.push(step)
  }
  if (steps.length === tr.steps.length) return tr
  const candidate = new Transform(tr.before)
  for (const step of steps) if (candidate.maybeStep(step).failed) return tr
  return candidate.doc.eq(tr.doc) ? candidate : tr
}
export class RecreateTransform implements Required<Options> {
  readonly schema
  complexSteps: boolean
  wordDiffs: boolean
  simplifyDiff: boolean
  tr: Transform
  constructor(
    public readonly fromDoc: PMNode,
    public readonly toDoc: PMNode,
    options: Options = {},
  ) {
    this.schema = fromDoc.type.schema
    this.complexSteps = options.complexSteps ?? true
    this.wordDiffs = options.wordDiffs ?? false
    this.simplifyDiff = options.simplifyDiff ?? true
    this.tr = new Transform(fromDoc)
  }
  private start() {
    const result = new Transform(this.fromDoc)
    for (const [name, value] of Object.entries(this.toDoc.attrs)) {
      if (this.fromDoc.attrs[name] !== value) result.setDocAttribute(name, value)
    }
    return result
  }
  init(): Transform {
    const { fromDoc, toDoc } = this
    if (fromDoc.type !== toDoc.type)
      throw new RangeError('Both documents must share a root type and schema')
    toDoc.check()
    this.tr = this.start()
    try {
      reconcile(this.tr, fromDoc, toDoc, 0, this)
      if (this.simplifyDiff) this.tr = compact(this.tr)
      if (this.tr.doc.eq(toDoc)) return this.tr
    } catch (error) {
      if (
        !(error instanceof RangeError) &&
        !(error instanceof Error && error.name === 'TransformError')
      )
        throw error
    }
    this.tr = this.start().replaceWith(0, fromDoc.content.size, toDoc.content)
    if (!this.tr.doc.eq(toDoc)) throw new RangeError('Cannot transform the supplied documents')
    return this.tr
  }
}
export function recreateTransform(from: PMNode, to: PMNode, options?: Options) {
  return new RecreateTransform(from, to, options).init()
}
