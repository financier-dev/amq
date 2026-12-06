/*
 * The daily update of the song database and the ensemble server: new
 * approvals from Discord, then new library songs and their files.
 *
 *   npm run daily
 *
 * It runs these steps in order. A step that fails does not stop the next
 * ones, because each step is useful alone:
 *
 * 1. `fetch-approvals`: download the new approval messages and set the
 *    approval dates of the songs already in the database.
 * 2. `scan-library`: add the new library songs and ask for their files. It
 *    also asks again for the files of songs whose replacement was approved in
 *    step 1. It logs in with the test account.
 * 3. `approval-dates`: set the approval dates of the songs added in step 2.
 *    AMQ often adds a song to the library some days after its approval.
 * 4. `update-ensemble-db`: send every song to the ensemble server. It must be
 *    running.
 *
 * It downloads no video.
 *
 * At the end, it shows a macOS notification. The exit code is 1 when a step
 * failed. `local/daily.plist.example` runs it every day with launchd.
 */

import { spawn } from 'node:child_process'
import { parseArgs } from 'node:util'
import { repo } from '@shared/node/env'
import { notifyMac } from './lib/notify'

const { values: flags } = parseArgs({
  options: {
    help: { type: 'boolean', short: 'h', default: false },
  },
})

if (flags.help) {
  console.log(`Usage: npm run daily

Downloads new Discord approvals, adds new library songs and their files to
the song database, then updates the ensemble server. It downloads no video.`)
  process.exit(0)
}

function log(message: string) {
  console.error(`[${new Date().toISOString()}] ${message}`)
}

/** Runs `npm run <script>` with its output in this one's. */
function runScript(script: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('npm', ['run', '--silent', script], {
      cwd: repo,
      stdio: 'inherit',
    })
    child.on('error', reject)
    child.on('exit', (code, signal) =>
      code === 0
        ? resolve()
        : reject(new Error(signal ? `stopped by ${signal}` : `exit ${code}`))
    )
  })
}

const steps: [string, () => Promise<void>][] = [
  ['fetch-approvals', () => runScript('fetch-approvals')],
  ['scan-library', () => runScript('scan-library')],
  ['approval-dates', () => runScript('approval-dates')],
  ['update-ensemble-db', () => runScript('update-ensemble-db')],
]

const failed: string[] = []
for (const [name, run] of steps) {
  log(`${name}: start`)
  try {
    await run()
    log(`${name}: done`)
  } catch (error) {
    log(`${name}: FAILED: ${(error as Error).message}`)
    failed.push(name)
  }
}

if (failed.length) {
  log(`Failed: ${failed.join(', ')}`)
  await notifyMac('AMQ daily update failed', failed.join(', ')).catch(() => {})
  process.exitCode = 1
} else {
  log('All steps done.')
  await notifyMac('AMQ daily update', 'All steps done.').catch(() => {})
}
