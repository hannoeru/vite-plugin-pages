import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const examplesRoot = join(process.cwd(), 'examples')
const suppressionRE = /eslint-disable(?:-next-line|-line)?|@ts-expect-error|@ts-ignore|@ts-nocheck/

function collectExampleFiles(dir: string, files: string[] = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist')
      continue

    const path = join(dir, entry)
    if (statSync(path).isDirectory()) {
      collectExampleFiles(path, files)
      continue
    }

    if (/\.(?:[cm]?[jt]sx?|vue|d\.ts)$/.test(entry))
      files.push(path)
  }

  return files
}

describe('example suppressions', () => {
  it('keeps lint and TypeScript suppressions out of the examples', () => {
    const leftovers = collectExampleFiles(examplesRoot).flatMap((file) => {
      return readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, index) => suppressionRE.test(line)
          ? [`${relative(process.cwd(), file)}:${index + 1}: ${line.trim()}`]
          : [])
    })

    expect(leftovers).toEqual([])
  })
})
