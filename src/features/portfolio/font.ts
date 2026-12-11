import { Noto_Sans_KR, Noto_Serif_KR } from 'next/font/google';

export const brandSerif = Noto_Serif_KR({
  weight: ['400', '500', '600'],
  subsets: ['latin'],
  display: 'swap',
  preload: false,
  variable: '--font-brand-serif',
});

export const brandSans = Noto_Sans_KR({
  weight: ['400', '500', '600'],
  subsets: ['latin'],
  display: 'swap',
  preload: false,
  variable: '--font-noto-sans',
});

export const brandFontClass = `${brandSerif.variable} ${brandSans.variable}`;
