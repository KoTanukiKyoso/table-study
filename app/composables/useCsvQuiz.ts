// CSVはブラウザでのみ読み込むため、軽量な独自パーサーを使用する

export type CsvRow = Record<string, string | null | undefined>

export type Question = {
  id: string
  rowIndex: number
  fromHeader: string
  toHeader: string
  fromValue: string
  correctAnswer: string
  choices: string[]
  prompt: string
}

function sanitizeHeader(h: string): string {
  return h?.replace(/^\uFEFF/, '').trim()
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = arr[i]
    arr[i] = arr[j]!
    arr[j] = temp!
  }
  return arr
}

// シンプルなCSVパーサー（ダブルクォート内のカンマ・二重引用符のエスケープに対応）
function parseCsv(text: string): string[][] {
  // BOM除去
  if (text && text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let i = 0
  let inQuotes = false
  while (i < text.length) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        const next = text[i + 1]
        if (next === '"') {
          field += '"';
          i += 2;
          continue
        }
        inQuotes = false;
        i += 1;
        continue
      }
      field += ch;
      i += 1;
      continue
    } else {
      if (ch === '"') {
        inQuotes = true;
        i += 1;
        continue
      }
      if (ch === ',') {
        row.push(field);
        field = '';
        i += 1;
        continue
      }
      if (ch === '\r') {
        i += 1;
        if (text[i] === '\n') i += 1;
        row.push(field);
        if (row.some((c) => c.trim())) rows.push(row);
        row = [];
        field = '';
        continue
      }
      if (ch === '\n') {
        i += 1;
        row.push(field);
        if (row.some((c) => c.trim())) rows.push(row);
        row = [];
        field = '';
        continue
      }
      field += ch;
      i += 1
    }
  }
  row.push(field)
  if (row.some((c) => c.trim())) rows.push(row)
  return rows
}

export async function loadCsv(path = '/data/questions.csv'): Promise<{ headers: string[]; rows: CsvRow[] }> {
  const res = await fetch(path)
  if (!res.ok) {
    throw new Error(`CSVの読み込みに失敗しました: ${res.status} ${res.statusText}`)
  }
  const csvText = await res.text()
  const matrix = parseCsv(csvText)
  if (matrix.length === 0) return {headers: [], rows: []}
  const rawHeaders = matrix[0]
  if (!rawHeaders) return {headers: [], rows: []}
  const headers = rawHeaders.map((h) => sanitizeHeader(h)).filter((h) => h.length > 0)
  const rows: CsvRow[] = []
  for (let r = 1; r < matrix.length; r++) {
    const rec: CsvRow = {}
    const cols = matrix[r]
    if (!cols) continue
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c]
      if (!key) continue
      rec[key] = (cols[c] ?? '') as string
    }
    rows.push(rec)
  }
  return {headers, rows}
}

export function buildQuestionPool(headers: string[], rows: CsvRow[], maxChoices = 4): Question[] {
  const sanitizedHeaders = headers.filter((h) => !!h)
  const columnValues = new Map<string, string[]>()
  for (const h of sanitizedHeaders) {
    const vals = Array.from(
        new Set(
            rows
                .map((r) => (r[h] ?? '').toString().trim())
                .filter((v) => v.length > 0)
        )
    )
    columnValues.set(h, vals)
  }

  const questions: Question[] = []
  rows.forEach((row, rowIndex) => {
    sanitizedHeaders.forEach((fromHeader) => {
      sanitizedHeaders.forEach((toHeader) => {
        if (fromHeader === toHeader) return
        const fromValue = (row[fromHeader] ?? '').toString().trim()
        const correct = (row[toHeader] ?? '').toString().trim()
        if (!fromValue || !correct) return

        const pool = (columnValues.get(toHeader) || []).filter((v) => v !== correct)
        const poolCopy = [...pool]
        shuffleInPlace(poolCopy)
        const targetCount = Math.min(Math.max(0, maxChoices - 1), poolCopy.length)
        const distractors = poolCopy.slice(0, targetCount)

        const choices = shuffleInPlace([correct, ...distractors])
        const prompt = `「${fromHeader}」である「${fromValue}」の「${toHeader}」を次から選択してください。`
        const id = `${rowIndex}|${fromHeader}->${toHeader}`
        questions.push({id, rowIndex, fromHeader, toHeader, fromValue, correctAnswer: correct, choices, prompt})
      })
    })
  })

  return shuffleInPlace(questions)
}
