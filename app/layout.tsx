import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'OUMI BAND — Agent Platform',
  description: 'ລະບົບຈັດການຕົວແທນ OUMI BAND',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="lo">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;700;900&family=DM+Mono:wght@400;500&family=Noto+Sans+Lao:wght@300;400;600;700;900&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  )
}
