import type { Metadata } from 'next'
import { DM_Sans, Instrument_Serif, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import { Providers } from './providers'

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  display: 'swap',
})

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-instrument-serif',
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'ArgueWell — Argument Mining & Counter-Argument Generation',
  description:
    'ArgueWell analyzes argumentative text to mine argument structures, score claim strength, and generate AI-powered counter-arguments using fine-tuned NLP models.',
  keywords: ['argument mining', 'NLP', 'counter-arguments', 'debate', 'fact-checking', 'AI'],
  openGraph: {
    title: 'ArgueWell',
    description: 'Research-grade argument mining and counter-argument generation',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${dmSans.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}
        style={{ fontFamily: 'var(--font-dm-sans, DM Sans, system-ui, sans-serif)' }}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
