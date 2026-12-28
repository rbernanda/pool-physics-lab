import { expect, it } from 'vitest'
import { encodeCsvCell, formatCsv } from '@/shared/csv'

it('encodes empty, numeric, quoted, and formula-prefixed values safely', () => {
  expect(encodeCsvCell(undefined)).toBe('')
  expect(encodeCsvCell(null)).toBe('')
  expect(encodeCsvCell(NaN)).toBe('')
  expect(encodeCsvCell(Infinity)).toBe('')
  expect(encodeCsvCell(-2.5)).toBe('-2.5')
  expect(encodeCsvCell('plain')).toBe('plain')
  expect(encodeCsvCell('a, "b"')).toBe('"a, ""b"""')
  expect(encodeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)")
  expect(encodeCsvCell('+1+1')).toBe("'+1+1")
  expect(encodeCsvCell('@cmd')).toBe("'@cmd")
  expect(encodeCsvCell('-bad')).toBe("'-bad")
  expect(encodeCsvCell('  =1')).toBe("'  =1")
})

it('formats headers and rows with CRLF endings', () => {
  expect(
    formatCsv(
      ['name', 'value'],
      [
        ['cue', 1.25],
        ['=formula', undefined],
      ],
    ),
  ).toBe("name,value\r\ncue,1.25\r\n'=formula,\r\n")
})
