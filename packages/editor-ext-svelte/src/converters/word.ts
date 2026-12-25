import {
  CarriageReturn,
  Document,
  Paragraph,
  TextRun,
  Table,
  TableCell,
  TableRow,
  WidthType,
  ExternalHyperlink,
  ImageRun,
  Math as Equation,
  MathRun,
  HeadingLevel,
  LevelFormat,
  PageBreak,
  type ParagraphChild,
  type IParagraphOptions,
  type IRunOptions,
  type NumberingDefinition,
} from 'docx'
import type { Node as PMNode } from '@tiptap/pm/model'
import { imageDimensionsFromData } from 'image-dimensions'
import type { DocxImageResolver, DocxOptions } from '../docx.js'
import { sanitizeUrl } from '../core/url.js'
export { Packer } from 'docx'

type Block = Paragraph | Table
type Context = {
  quote?: boolean
  level: number
  numbering?: { reference: string; level: number }
  bullet?: { level: number }
  prefix?: string
}
const headings = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
]

function color(value: unknown) {
  if (typeof value !== 'string') return
  const v = value.trim().replace(/^#/, '')
  if (/^[\da-f]{6}$/i.test(v)) return v
  if (/^[\da-f]{3}$/i.test(v)) return Array.from(v, (x) => x + x).join('')
  const channels = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(v)
  if (channels)
    return channels
      .slice(1)
      .map((x) => Math.min(255, +x).toString(16).padStart(2, '0'))
      .join('')
  return undefined
}
const equation = (text: string) => new Equation({ children: [new MathRun(text)] })
function run(node: PMNode, code = false): ParagraphChild {
  if (node.type.name === 'hardBreak') return new TextRun({ break: 1 })
  if (node.type.name === 'mathInline') return equation(node.attrs.text ?? '')
  const marks = new Map(node.marks.map((m) => [m.type.name, m.attrs]))
  const url = sanitizeUrl(marks.get('link')?.href)
  const mono = code || marks.has('code')
  const fill = mono
    ? 'EAECEF'
    : marks.has('highlight')
      ? (color(marks.get('highlight')?.color) ?? 'FFF093')
      : undefined
  const style: IRunOptions = {
    bold: marks.has('bold'),
    italics: marks.has('italic'),
    strike: marks.has('strike'),
    underline: marks.has('underline') || url ? {} : undefined,
    subScript: marks.has('subscript') || undefined,
    superScript: marks.has('superscript') || undefined,
    color: color(marks.get('textStyle')?.color) ?? (url ? '1565B4' : undefined),
    font: mono ? 'Consolas' : undefined,
    shading: fill ? { fill } : undefined,
  }
  const text =
    node.type.name === 'mention'
      ? '@' + (node.attrs.label ?? node.attrs.entityId ?? node.attrs.id ?? '')
      : node.type.name === 'status'
        ? '[' + (node.attrs.text ?? '') + ']'
        : node.textContent || node.attrs.alt || node.attrs.text || ''
  const lines = String(text).split(/\r?\n/)
  const styled = new TextRun({
    ...style,
    children: lines.flatMap((s, i) => (i ? [new CarriageReturn(), s] : [s])),
  })
  return url ? new ExternalHyperlink({ link: url, children: [styled] }) : styled
}

function paragraph(node: PMNode, ctx: Context) {
  const code = node.type.name === 'codeBlock'
  const children: ParagraphChild[] = node.children.map((n) => run(n, code))
  if (ctx.prefix) children.unshift(new TextRun(ctx.prefix))
  const heading =
    node.type.name === 'detailsSummary'
      ? HeadingLevel.HEADING_4
      : node.type.name === 'heading'
        ? headings[(node.attrs.level ?? 1) - 1]
        : undefined
  const left = Number(node.attrs.indent || 0) * 320 + (ctx.quote ? 420 : 0)
  const options: IParagraphOptions = {
    children,
    heading,
    numbering: ctx.numbering,
    bullet: ctx.bullet,
    keepNext: !!heading,
    indent: left ? { left } : undefined,
    shading: code ? { fill: 'F3F5F6' } : ctx.quote ? { fill: 'EEF4FD' } : undefined,
  }
  return new Paragraph(options)
}
class Writer {
  readonly numbers: NumberingDefinition[] = []
  constructor(
    private resolve: DocxImageResolver | undefined,
    private options: DocxOptions,
  ) {}
  private async image(node: PMNode) {
    const src = String(node.attrs.src || node.attrs.attachmentId || '')
    const alt = node.attrs.alt || node.attrs.title || src || 'image'
    if (src && this.resolve) {
      try {
        const data = await this.resolve(src)
        const info = imageDimensionsFromData(data)
        if (
          !info?.width ||
          !info.height ||
          !(info.type === 'png' || info.type === 'jpeg' || info.type === 'gif')
        )
          throw new Error('Unsupported image format')
        const w = Math.max(
          1,
          Math.round(
            Math.min(this.options.maxImageWidth ?? 580, Number(node.attrs.width) || info.width),
          ),
        )
        const h = Math.max(1, Math.round((w * info.height) / info.width))
        const image = new ImageRun({
          type: info.type === 'jpeg' ? 'jpg' : info.type,
          data,
          transformation: { width: w, height: h },
          altText: { name: alt, title: alt, description: alt },
        })
        return new Paragraph({ children: [image] })
      } catch (error) {
        this.options.onImageError?.(src, error)
      }
    }
    return new Paragraph({ children: [new TextRun({ text: '[' + alt + ']', italics: true })] })
  }
  private async table(node: PMNode) {
    const rows: TableRow[] = []
    for (const row of node.children) {
      const cells: TableCell[] = []
      const header = row.children.every((c) => c.type.name === 'tableHeader')
      for (const cell of row.children) {
        const children = await this.children(cell, { level: 0 })
        if (!(children.at(-1) instanceof Paragraph)) children.push(new Paragraph(''))
        const fill = color(cell.attrs.backgroundColor) ?? (header ? 'E5EAF0' : undefined)
        cells.push(
          new TableCell({
            children,
            columnSpan: cell.attrs.colspan,
            rowSpan: cell.attrs.rowspan,
            shading: fill ? { fill } : undefined,
          }),
        )
      }
      rows.push(new TableRow({ children: cells, tableHeader: header }))
    }
    return new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } })
  }
  private async list(node: PMNode, ctx: Context) {
    const result: Block[] = []
    const level = Math.min(8, ctx.level)
    const reference = 'ordered-' + this.numbers.length
    if (node.type.name === 'orderedList') {
      this.numbers.push({
        reference,
        levels: Array.from({ length: 9 }, (_, i) => ({
          format: LevelFormat.DECIMAL,
          level: i,
          start: i === level ? Number(node.attrs.start ?? 1) : 1,
          text: '%' + (i + 1) + '.',
          style: { paragraph: { indent: { left: (i + 1) * 720, hanging: 360 } } },
        })),
      })
    }
    for (const item of node.children) {
      const marker =
        node.type.name === 'orderedList'
          ? { numbering: { reference, level } }
          : node.type.name === 'taskList'
            ? { prefix: item.attrs.checked ? '[x] ' : '[ ] ' }
            : { bullet: { level } }
      for (const [index, child] of item.children.entries()) {
        result.push(
          ...(await this.blocks(child, {
            quote: ctx.quote,
            level: level + 1,
            ...(index === 0 ? marker : {}),
          })),
        )
      }
    }
    return result
  }
  async children(node: PMNode, ctx: Context) {
    const result: Block[] = []
    for (const child of node.children) result.push(...(await this.blocks(child, ctx)))
    return result
  }
  async blocks(node: PMNode, ctx: Context): Promise<Block[]> {
    if (node.isTextblock) return [paragraph(node, ctx)]
    const attrs = node.attrs
    switch (node.type.name) {
      case 'bulletList':
      case 'orderedList':
      case 'taskList':
        return this.list(node, ctx)
      case 'table':
        return [await this.table(node)]
      case 'blockquote':
      case 'callout':
        return this.children(node, { ...ctx, quote: true })
      case 'mathBlock':
        return [new Paragraph({ children: [equation(attrs.text ?? '')] })]
      case 'image':
      case 'drawio':
      case 'excalidraw':
        return [await this.image(node)]
      case 'pageBreak':
        return [new Paragraph({ children: [new PageBreak()] })]
      case 'horizontalRule':
        return [new Paragraph({ thematicBreak: true })]
      case 'base':
        return [new Paragraph('[embedded database]')]
      case 'transclusionReference':
      case 'subpages':
        return []
      default: {
        if (!node.isLeaf) return this.children(node, ctx)
        const url = sanitizeUrl(attrs.src || attrs.url)
        const label = attrs.name || attrs.title || url || node.type.name
        return [
          new Paragraph({
            children: [
              url
                ? new ExternalHyperlink({
                    link: url,
                    children: [new TextRun({ text: label, style: 'Hyperlink' })],
                  })
                : new TextRun(label),
            ],
          }),
        ]
      }
    }
  }
}
export async function createWord(
  doc: PMNode,
  resolve: DocxImageResolver | undefined,
  options: DocxOptions,
) {
  const writer = new Writer(resolve, options)
  const children = await writer.children(doc, { level: 0 })
  return new Document({
    title: options.title,
    numbering: { config: writer.numbers },
    sections: [{ children }],
    styles: { default: { document: { paragraph: { spacing: { after: 160 } } } } },
  })
}
