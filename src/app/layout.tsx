import type { Metadata } from 'next'
import { previewOrigin, previewImage } from '../lib/preview'
import { PRODUCT_TITLE, PREVIEW_DESCRIPTION, PREVIEW_ALT } from '../lib/editorial'
import '@fontsource-variable/inter'
import '@fontsource-variable/source-serif-4'
import './globals.css'
import '../components/charts.css'
import '../components/controls.css'
import '../components/victory.css'
import '../components/drivers.css'
import '../components/experience.css'
import '../components/milestones.css'

// Static export has no request headers, so the public origin comes from SITE_URL
// and falls back to the Cloudflare Pages address.
const DEFAULT_SITE_URL='https://superintelligence-simulator.pages.dev'
export function generateMetadata():Metadata{
  const metadataBase=previewOrigin(process.env.SITE_URL?.trim()||DEFAULT_SITE_URL)
  const image={url:previewImage(metadataBase),width:1200,height:630,alt:PREVIEW_ALT}
  const summary={title:PRODUCT_TITLE,description:PREVIEW_DESCRIPTION}
  return {
    ...summary,metadataBase,
    openGraph:{...summary,type:'website',images:[image]},
    twitter:{...summary,card:'summary_large_image',creator:'@DrivenByNikiG',images:[image]},
  }
}
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>
}
