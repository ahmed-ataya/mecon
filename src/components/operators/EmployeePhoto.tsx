'use client'

import { useRef, useState, useTransition, type ChangeEvent } from 'react'
import { upload } from '@vercel/blob/client'
import { setEmployeePhoto } from '@/lib/actions/operators'
import {
  EMPLOYEE_PHOTO_ACCEPT,
  EMPLOYEE_PHOTO_ALLOWED_TYPES,
  EMPLOYEE_PHOTO_MAX_BYTES,
} from '@/lib/enums'
import { useConfirmDialog } from '@/components/ui/ConfirmDialog'

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = words[0]?.[0] ?? ''
  const last = words.length > 1 ? words[words.length - 1][0] : ''
  return (first + last).toUpperCase()
}

/**
 * Employee photo (spec v2 Phase C). Same upload path as document files: the
 * browser sends the image straight to private Blob storage, then the server
 * action records it. Shown through /api/employees/[id]/photo — the stored
 * Blob URL never reaches the browser.
 *
 * `version` changes after every save so the <img> reloads the new photo
 * instead of showing the one the browser already has.
 */
export function EmployeePhoto({
  employeeId,
  name,
  hasPhoto,
  canWrite = true,
}: {
  employeeId: string
  name: string
  hasPhoto: boolean
  canWrite?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [version, setVersion] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const { confirm, dialog } = useConfirmDialog()

  const working = busy || isPending

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (
      !EMPLOYEE_PHOTO_ALLOWED_TYPES.includes(
        file.type as (typeof EMPLOYEE_PHOTO_ALLOWED_TYPES)[number],
      )
    ) {
      setError('Use a JPG, PNG or WebP image.')
      return
    }
    if (file.size > EMPLOYEE_PHOTO_MAX_BYTES) {
      setError(`That image is too large — the limit is ${EMPLOYEE_PHOTO_MAX_BYTES / (1024 * 1024)}MB.`)
      return
    }

    setError(null)
    setBusy(true)
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const blob = await upload(`employee-photos/${employeeId}/${safeName}`, file, {
        access: 'private',
        handleUploadUrl: '/api/documents/upload',
        contentType: file.type,
      })
      const result = await setEmployeePhoto(employeeId, blob.url)
      if ('error' in result) setError(result.error)
      else setVersion((v) => v + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed — try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRemove() {
    if (!(await confirm(`Remove ${name}'s photo?`))) return
    setError(null)
    startTransition(async () => {
      const result = await setEmployeePhoto(employeeId, null)
      if ('error' in result) setError(result.error)
    })
  }

  return (
    <div className="flex items-center gap-4">
      {dialog}
      {hasPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- streamed from our own private route; nothing for next/image to optimise
        <img
          src={`/api/employees/${employeeId}/photo${version ? `?v=${version}` : ''}`}
          alt={name}
          className="h-24 w-24 rounded-full object-cover ring-1 ring-slate-200"
        />
      ) : (
        <div
          aria-label="No photo"
          className="flex h-24 w-24 items-center justify-center rounded-full bg-slate-100 text-2xl font-semibold text-slate-500 ring-1 ring-slate-200"
        >
          {initials(name)}
        </div>
      )}

      {canWrite && (
        <div className="space-y-1 text-sm">
          <div className="flex gap-3">
            <button
              type="button"
              disabled={working}
              onClick={() => inputRef.current?.click()}
              className="font-medium text-slate-700 hover:text-slate-900 hover:underline disabled:opacity-50"
            >
              {busy ? 'Uploading…' : hasPhoto ? 'Replace photo' : 'Upload photo'}
            </button>
            {hasPhoto && (
              <button
                type="button"
                disabled={working}
                onClick={handleRemove}
                className="text-red-600 hover:underline disabled:opacity-50"
              >
                Remove
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500">JPG, PNG or WebP, up to 10MB.</p>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <input
            ref={inputRef}
            type="file"
            accept={EMPLOYEE_PHOTO_ACCEPT}
            onChange={handleFile}
            className="hidden"
          />
        </div>
      )}
    </div>
  )
}
