#!/usr/bin/env node
import { spawnSync } from 'child_process'
import { writeFileSync } from 'fs'

const THRESHOLDS = { lines: 80, funcs: 70 }
const proc = spawnSync('bun', ['test', '--coverage', '--no-color'], {
	encoding: 'utf8',
})
const output = (proc.stdout || '') + (proc.stderr || '')
// Strip ANSI color codes just in case
// output = output.replace(/\x1b\[[0-9;]*m/g, '')
writeFileSync('coverage.out', output)
if (proc.status !== 0) {
	console.error('Tests exited with non-zero status:', proc.status)
}
const lines = output.split(/\r?\n/)
const summaryLine = lines.find((l) => l.includes('All files'))
if (!summaryLine) {
	console.error('Could not locate summary line in coverage output.')
	process.exit(1)
}
const allLine = summaryLine.trim()
const percents = allLine.match(/\b(\d+\.\d+)\b/g)
if (!percents || percents.length < 2) {
	console.error('Failed to parse coverage percentages from line:', allLine)
	process.exit(1)
}
const funcs = parseFloat(percents[0])
const linesPct = parseFloat(percents[1])
let ok = true
if (funcs < THRESHOLDS.funcs) {
	console.error(`Function coverage ${funcs}% < threshold ${THRESHOLDS.funcs}%`)
	ok = false
}
if (linesPct < THRESHOLDS.lines) {
	console.error(`Line coverage ${linesPct}% < threshold ${THRESHOLDS.lines}%`)
	ok = false
}
if (!ok) process.exit(1)
console.log(
	`Coverage OK: funcs=${funcs}% lines=${linesPct}% (thresholds funcs>${THRESHOLDS.funcs} lines>${THRESHOLDS.lines})`,
)
