import { get } from '@vercel/blob'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

/**
 * Streams an employee's photo (spec v2 Phase C). Same reasoning as
 * /api/documents/[id]/file: the Blob store is private, so the photo is looked
 * up by employee id — never by a URL the browser supplies — and fetched with
 * the server-side token. Sign-in is enforced for every route by src/proxy.ts.
 *
 * `no-cache` so a replaced photo shows straight away: the browser may keep a
 * copy but must check back before reusing it.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params

  const employee = await db.employee.findUnique({
    where: { id },
    select: { photoUrl: true },
  })

  if (!employee?.photoUrl) {
    return new NextResponse('Not found', { status: 404 })
  }

  const blob = await get(employee.photoUrl, { access: 'private' })

  if (!blob || blob.statusCode !== 200) {
    return new NextResponse('Not found', { status: 404 })
  }

  return new NextResponse(blob.stream, {
    headers: {
      'content-type': blob.blob.contentType,
      'cache-control': 'private, no-cache',
    },
  })
}
