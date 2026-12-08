import Image from 'next/image'
import { COMPANY } from '@/lib/company'

/**
 * The centre of the printed letterhead (spec v2 A7). One component for every
 * print page that carries the letterhead, so the logo arrives everywhere at
 * once when COMPANY.logo is filled in.
 *
 * Until then the short name stands in, exactly as the letterhead looked
 * before the slot existed — real invoices are printed from this page, so the
 * placeholder has to be presentable, not a grey "logo here" box.
 *
 * `unoptimized` serves the file as-is (print wants the original, and it lets
 * an SVG logo work without extra config); `eager` so it has loaded before the
 * print dialog opens.
 */
export function CompanyLogo() {
  if (COMPANY.logo) {
    return (
      <Image
        src={COMPANY.logo.src}
        width={COMPANY.logo.width}
        height={COMPANY.logo.height}
        alt={COMPANY.shortName}
        unoptimized
        loading="eager"
        className="mx-auto h-16 w-auto"
      />
    )
  }

  return (
    <div className="text-2xl font-bold tracking-wide">{COMPANY.shortName}</div>
  )
}
