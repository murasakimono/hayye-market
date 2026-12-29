export type ThemeId =
  | 'obsidian-aurora'
  | 'noir-velvet'
  | 'atelier-ivory'
  | 'arctic-frost'
  | 'midnight-botanical'
  | 'rose-anthracite'
  | 'oled-pitch'
  | 'blue-lily'
  | 'blush-lily'
  | 'pastel-kittens'
  | 'kitten-notebook'
  | 'blue-lily-dark'
  | 'blush-lily-dark'
  | 'pastel-kittens-dark'
  | 'kitten-notebook-dark';

export interface ThemeDef {
  id: ThemeId;
  name: string;
  subtitle: string;
  isLight: boolean;
  swatch: [string, string, string];
}

export const THEMES: ThemeDef[] = [
  {
    id: 'obsidian-aurora',
    name: 'Obsidian Aurora',
    subtitle: 'Canlı zümrüt & kobalt mesh',
    isLight: false,
    swatch: ['#090A0C', '#10B981', '#3B82F6'],
  },
  {
    id: 'noir-velvet',
    name: 'Noir Velvet',
    subtitle: 'Bordo-mürdüm & bakır şampanya',
    isLight: false,
    swatch: ['#120A10', '#E11D48', '#F59E0B'],
  },
  {
    id: 'atelier-ivory',
    name: 'Atelier Ivory',
    subtitle: 'Sıcak fildişi editoryal dergi',
    isLight: true,
    swatch: ['#F5F1E8', '#141311', '#059669'],
  },
  {
    id: 'arctic-frost',
    name: 'Arctic Frost',
    subtitle: 'visionOS gece buzlu cam',
    isLight: false,
    swatch: ['#070D16', '#38BDF8', '#A5F3FC'],
  },
  {
    id: 'midnight-botanical',
    name: 'Midnight Botanical',
    subtitle: 'Orman yeşili & sıcak kehribar',
    isLight: false,
    swatch: ['#08100D', '#34D399', '#D97706'],
  },
  {
    id: 'rose-anthracite',
    name: 'Rose Anthracite',
    subtitle: 'Mat antrasit & yumuşak toz pembe',
    isLight: false,
    swatch: ['#16171B', '#E6A4B4', '#C89FA8'],
  },
  {
    id: 'oled-pitch',
    name: 'OLED Saf Siyah',
    subtitle: 'Gerçek #000000 ekran & zümrüt aksan',
    isLight: false,
    swatch: ['#000000', '#10B981', '#27272A'],
  },
  {
    id: 'blue-lily',
    name: 'Mavi Zambak',
    subtitle: 'Sulu boya krem kağıt & ferah mavi zambaklar',
    isLight: true,
    swatch: ['#F7F3EC', '#3B6EA5', '#93B7D9'],
  },
  {
    id: 'blush-lily',
    name: 'Pembe Zambak',
    subtitle: 'Ferah parşömen, pembe zambak & kelebek',
    isLight: true,
    swatch: ['#F8F3EF', '#C86684', '#E5B8C4'],
  },
  {
    id: 'pastel-kittens',
    name: 'Pati & Çiçek',
    subtitle: 'Pastel pembe lale, fiyonk & sulu boya kediler',
    isLight: true,
    swatch: ['#FAF4F1', '#D46C88', '#E89FB2'],
  },
  {
    id: 'kitten-notebook',
    name: 'Çizgili Defter',
    subtitle: 'Sıcak çizgili defter, bordo yıldız & kediler',
    isLight: true,
    swatch: ['#FAF6EC', '#9E2A3B', '#D6C7B2'],
  },
  {
    id: 'blue-lily-dark',
    name: 'Gece Zambak',
    subtitle: 'Koyu gece laciverti & gümüş-mavi zambaklar',
    isLight: false,
    swatch: ['#0E1520', '#7FB0E0', '#3B6EA5'],
  },
  {
    id: 'blush-lily-dark',
    name: 'Gece Pembe Zambak',
    subtitle: 'Koyu mürdüm kadife & yumuşak pembe zambaklar',
    isLight: false,
    swatch: ['#151015', '#E295AE', '#9E546D'],
  },
  {
    id: 'pastel-kittens-dark',
    name: 'Gece Pati & Çiçek',
    subtitle: 'Sıcak koyu kakao, pastel lale & tatlı kediler',
    isLight: false,
    swatch: ['#161214', '#E6A0B5', '#9C6B7A'],
  },
  {
    id: 'kitten-notebook-dark',
    name: 'Gece Defteri',
    subtitle: 'Koyu ceviz çizgili defter, yıldız & kediler',
    isLight: false,
    swatch: ['#151311', '#D97886', '#8C6E58'],
  },
];

export function applyThemeToDom(themeId: string) {
  const valid = THEMES.some((t) => t.id === themeId) ? themeId : 'obsidian-aurora';
  const def = THEMES.find((t) => t.id === valid);
  document.documentElement.setAttribute('data-theme', valid);
  document.documentElement.classList.toggle('dark', !(def?.isLight));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && def) meta.setAttribute('content', def.swatch[0]);
}
