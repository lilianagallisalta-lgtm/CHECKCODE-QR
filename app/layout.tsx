import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'

const geistSans = Geist({
  subsets: ['latin'],
  variable: '--font-geist-sans',
  display: 'swap',
})

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'CHECKCODE â" Trazabilidad industrial verificable',
    template: '%s Â· CHECKCODE',
  },
  description:
    'Registro biomÃ©trico KYC/KYB, emisiÃ³n industrial de cÃ³digos QR dinÃ¡micos en tiempo real y control operativo por semÃ¡foro.',
  applicationName: 'CHECKCODE',
  icons: {
    icon: [{ url: '/logos/checkcode-icon.png', type: 'image/png' }],
    apple: '/logos/checkcode-icon.png',
  },
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#000000',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} bg-background`}>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
