// ── AnatoGrok · Constantes · Temas, colores, teoría y protips ─────────────

import type { Theme } from './types';

export interface ThemeInfo {
  label: string;
  short: string;
  accent: string;          // clase tailwind del acento
  examQuota: number;       // preguntas asignadas en el modo examen
  partialHint: string;
  recommendation: string;
}

export const THEME_INFO: Record<Theme, ThemeInfo> = {
  MUSCULOS_FACIALES_Y_MASTICATORIOS: {
    label: 'Músculos Faciales y Masticatorios',
    short: 'Músculos',
    accent: 'text-cyan-300',
    examQuota: 4,
    partialHint: 'Nombra la estructura completa (porción/específico + músculo o nervio).',
    recommendation:
      'Repasa la inervación de la expresión facial (nervio facial, VII PC, y sus ramas: bucal, marginal mandibular, cigomática, temporal, cervical) y de los masticatorios (nervio trigémino V3: nervios temporal profundo, maseterino, pterigoideos). Refuerza la ATM (sinovial bicondílea) y la vascularización (arterias facial y temporal superficial, ramas de la carótida externa).',
  },
  REGIONES_PROFUNDAS_DE_LA_CARA: {
    label: 'Regiones Profundas de la Cara',
    short: 'Regiones',
    accent: 'text-fuchsia-300',
    examQuota: 3,
    partialHint: 'Especifica la rama o el origen exacto del vaso/nervio marcado.',
    recommendation:
      'Repasa la arteria maxilar y sus ramas (meníngea media, alveolar inferior, temporales profundas), el trayecto del nervio alveolar inferior y sus ramas (mentoniano, milohioideo, cuerda del tímpano), las fisuras y fosas (pterigomaxilar, orbital superior, pterigopalatina) y el drenaje de los senos paranasales a los meatos.',
  },
  CAVIDAD_ORAL: {
    label: 'Cavidad Oral',
    short: 'Cavidad Oral',
    accent: 'text-emerald-300',
    examQuota: 3,
    partialHint: 'Completa con la inervación o parte específica de la estructura.',
    recommendation:
      'Repasa los músculos de la lengua y suelo oral (geniogloso, genihioideo, milohioideo, digástrico) con sus inervaciones (hipogloso XII, nervio milohioideo, lingual), las glándulas salivales (sublingual, submandibular, parótida), el paladar duro/blando (nervios palatinos mayor y menores) y el drenaje de los senos paranasales.',
  },
};

/** Colores de marca extraídos del nombre de archivo → hex para la UI. */
export const MARK_COLORS: Record<string, string> = {
  Rojo: '#ff3b5c',
  Azul: '#4f9cff',
  Celeste: '#38e1ff',
  Verde: '#34e89e',
  Morado: '#b26bff',
  Amarillo: '#ffd166',
  Naranja: '#ff9e4f',
};

export const markColorHex = (color: string): string =>
  MARK_COLORS[color] ?? '#38e1ff';

/** Distribución del modo examen: 4 + 3 + 3 = 10 preguntas. */
export const EXAM_DISTRIBUTION: { theme: Theme; count: number }[] = [
  { theme: 'MUSCULOS_FACIALES_Y_MASTICATORIOS', count: 4 },
  { theme: 'REGIONES_PROFUNDAS_DE_LA_CARA', count: 3 },
  { theme: 'CAVIDAD_ORAL', count: 3 },
];

export const EXAM_SECONDS_PER_QUESTION = 40;
export const COUNTDOWN_SECONDS = 5;

// ── Teoría estática (Zona de Estudio) ─────────────────────────────────────

export interface TheoryBlock {
  code: string;
  title: string;
  items: { lead: string; detail: string }[];
}

export const THEORY: TheoryBlock[] = [
  {
    code: 'A',
    title: 'Músculos Faciales y Masticatorios',
    items: [
      {
        lead: 'Músculos de la expresión facial',
        detail: 'Innervados por el nervio facial (VII par craneal). Incluyen: orbicular de los ojos (porciones orbital y lagrimal), orbicular de la boca (porción marginal), buccinador, depresor del ángulo de la boca, depresor del labio inferior, cigomático mayor, prócer, depresor del tabique nasal, porción alar del músculo nasal y occipitofrontal (porción frontal).',
      },
      {
        lead: 'Músculos masticatorios',
        detail: 'Temporal, masetero, pterigoideo medial y pterigoideo lateral — inervados por el nervio trigémino (V3, división mandibular): nervios temporal profundo, maseterino y pterigoideos.',
      },
      {
        lead: 'Articulación temporomandibular (ATM)',
        detail: 'Tipo sinovial bicondílea (plano). El cóndilo de la mandíbula articula con la fosa mandibular del hueso temporal; el disco articular divide la cavidad en dos compartimentos.',
      },
      {
        lead: 'Vascularización',
        detail: 'Arteria facial y arteria temporal superficial — ramas de la arteria carótida externa.',
      },
    ],
  },
  {
    code: 'B',
    title: 'Regiones Profundas de la Cara',
    items: [
      {
        lead: 'Fosas y fisuras',
        detail: 'Pterigopalatina, pterigomaxilar y fisura (hendidura) orbital superior — vías de paso neurovascular entre fosa craneal, órbita y cara.',
      },
      {
        lead: 'Arteria maxilar y sus ramas',
        detail: 'Rama terminal de la carótida externa: arteria meníngea media, arteria alveolar inferior, arterias temporales profundas (anterior/posterior), ramas para el conducto mandibular.',
      },
      {
        lead: 'Nervios craneales relevantes',
        detail: 'Trigémino (V1 oftálmico, V2 maxilar, V3 mandibular), facial (VII) y glosofaríngeo (IX). Destaca la cuerda del tímpano (rama del VII): gusto y secreción; se une al nervio lingual.',
      },
      {
        lead: 'Senos paranasales y sus drenajes (meatos)',
        detail: 'Seno maxilar y seno frontal → meato medio; seno esfenoidal → receso esfenoetmoidal; celdillas etmoidales → meato medio y superior. El hiato semilunar drena entre cornete medio e inferior.',
      },
    ],
  },
  {
    code: 'C',
    title: 'Cavidad Oral',
    items: [
      {
        lead: 'Músculos de la lengua y suelo oral',
        detail: 'Geniogloso, genihioideo, milohioideo y vientre anterior del digástrico. Inervación: nervio hipogloso (XII) para el geniogloso; nervio milohioideo (rama del alveolar inferior) para milohioideo, genihioideo y digástrico anterior.',
      },
      {
        lead: 'Glándulas salivales',
        detail: 'Sublingual (secreta saliva al suelo de boca), submandibular y parótida — con sus conductos y relaciones neurovasculares.',
      },
      {
        lead: 'Paladar duro y blando',
        detail: 'El hueso maxilar (apófisis palatina) y el palatino forman el paladar duro, inervado por el nervio palatino mayor; el paladar blando, por los nervios palatinos menores. El conducto incisivo aloja al nervio nasopalatino.',
      },
      {
        lead: 'Dientes y estructuras asociadas',
        detail: 'Inervación por ramas alveolares superiores (V2) e inferior (V3); papilas linguales (caliciformes → gusto amargo) y sensibilidad de los dos tercios anteriores de la lengua (nervio lingual).',
      },
    ],
  },
];

// ── Protips (Zona de Estudio) ─────────────────────────────────────────────

export interface Protip {
  code: string;
  title: string;
  body: string;
}

export const PROTIPS: Protip[] = [
  {
    code: '01',
    title: 'Divide y vencerás: VII vs V3',
    body: 'Ante una imagen de músculo facial pregunta siempre lo mismo: ¿expresión o masticación? Expresión → nervio facial (VII); masticación (temporal, masetero, pterigoideos) → V3 del trigémino. Esta sola regla resuelve ~40% del banco.',
  },
  {
    code: '02',
    title: 'Las ramas del VII tienen "geografía facial"',
    body: 'Memoriza el patrón: rama temporal → frente; cigomática → párpado/mejilla alta; bucal → mejilla/buccinador; marginal mandibular → labio inferior y depresores; cervical → cuello. Si la marca está en el labio inferior, piensa "marginal mandibular".',
  },
  {
    code: '03',
    title: 'Arteria maxilar = árbol de ramas profundas',
    body: 'Si la flecha está profunda y es arterial, piensa en la maxilar y su árbol: meníngea media (sube por el esfenoides), alveolar inferior (entra al conducto mandibular), temporal profunda. Y recuerda: TODAS nacen de la carótida externa a través de la maxilar.',
  },
  {
    code: '04',
    title: 'Meatos = aeropuertos de los senos',
    body: 'Maxilar y frontal despegan hacia el meato medio; el esfenoidal al receso esfenoetmoidal. El hiato semilunar vive entre los cornetes medio e inferior. Nunca confundas "drena al meato" con "contiene el seno".',
  },
  {
    code: '05',
    title: 'La lengua tiene tres dueños',
    body: 'Dos tercios anteriores: sensibilidad → nervio lingual (V3); gusto → cuerda del tímpano (VII, vía lingual). Un tercio posterior → glosofaríngeo (IX). Y TODOS los músculos intrínsecos/extrínsecos excepto palatogloso → hipogloso (XII).',
  },
  {
    code: '06',
    title: 'Milohioideo es el "suelo del suelo"',
    body: 'El nervio milohioideo (rama del alveolar inferior) inerva milohioideo, genihioideo y vientre anterior del digástrico. Si la pregunta menciona esos tres músculos, la respuesta invariablemente incluye "nervio milohioideo".',
  },
  {
    code: '07',
    title: 'Paladar: mayor = duro, menores = blando',
    body: 'Asociación directa: nervio palatino mayor → paladar duro; nervios palatinos menores → paladar blando. En la imagen, el morado/violeta suele marcar esta zona.',
  },
  {
    code: '08',
    title: 'En el examen: mira el COLOR primero',
    body: 'El color entre paréntesis del enunciado (Rojo, Azul, Celeste…) te dice exactamente qué estructura buscar en la imagen. Identifica la marca del color antes de leer la pregunta y tendrás 3 segundos de ventaja en el cronómetro de 40s.',
  },
  {
    code: '09',
    title: 'Escribe específico, no genérico',
    body: 'El validador otorga PARCIAL a "nervio" o "músculo" solos. La regla de oro: término anatómico completo (porción + estructura), ej. "porción lagrimal del músculo orbicular de los ojos", "rama marginal mandibular del nervio facial".',
  },
  {
    code: '10',
    title: '40 segundos es una eternidad (bien usados)',
    body: '10s identificar la marca por color · 15s redactar con término completo · 10s verificar ortografía · 5s margen. Si te bloqueas a los 25s, escribe lo parcial: medio punto vale más que cero.',
  },
];
