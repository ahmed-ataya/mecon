// `prisma migrate deploy` for the Vercel build, tolerant of a sleeping database.
//
// Neon suspends an idle database and takes a few seconds to wake it; Prisma
// gives up after 5 (P1001), which failed two production deploys in December
// 2026. Only "can't reach the server" is retried — a migration that genuinely
// fails still stops the build on the first attempt.
import { spawnSync } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'

const ATTEMPTS = 5
const WAIT_MS = 5000

for (let attempt = 1; ; attempt++) {
  const result = spawnSync('npx', ['prisma', 'migrate', 'deploy'], { encoding: 'utf8' })
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`
  process.stdout.write(output)

  if (result.status === 0) break
  if (result.error) console.error(result.error)
  if (!output.includes('P1001') || attempt === ATTEMPTS) process.exit(result.status || 1)

  console.log(`Database not reachable yet (attempt ${attempt} of ${ATTEMPTS}); retrying in ${WAIT_MS / 1000}s.`)
  await sleep(WAIT_MS)
}
