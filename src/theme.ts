/**
 * Mundo visual «Cintas de San Roque».
 * En la procesión de San Roque (patrono de los perros) cada perro sale con cintas:
 * aquí el color de la cinta ES el estado de la mascota. Fondo blanco, tinta casi negra,
 * cintas de raso a toda saturación y una faja de aguayo como único ornamento.
 */
const ribbon = {
  lost: '#D7001F', // rojo · Perdida
  found: '#00843D', // verde · Encontrada
  adoption: '#0072B5', // celeste profundo · En adopción
  sighting: '#FFC400', // amarillo · Avistamiento (texto en tinta)
  resolved: '#6A2FB8', // violeta · Volvió a casa
  brand: '#C8006E', // fucsia · Roquito / acción principal
};

export const theme = {
  colors: {
    primary: ribbon.brand,
    lost: ribbon.lost,
    found: ribbon.found,
    adoption: ribbon.adoption,
    sighting: ribbon.sighting,
    resolved: ribbon.resolved,
    whatsapp: '#0F8A4A',
  },
  palette: {
    primaryDark: '#9E0057',
    primarySoft: '#FFE8F3',
    ink: '#141414',
    inkSoft: '#4A4744',
    muted: '#76726E',
    line: '#E8E5E1',
    surface: '#FFFFFF',
    canvas: '#FFFFFF',
    wash: '#F6F4F1',
    lostSoft: '#FFE4E7',
    foundSoft: '#DFF4E7',
    adoptionSoft: '#E0EFF9',
    resolvedSoft: '#EFE7FA',
    sightingSoft: '#FFF5D1',
  },
  /** Faja de aguayo: la secuencia de franjas (color, ancho relativo). */
  faja: [
    ['#D7001F', 6], ['#FFC400', 2], ['#141414', 1], ['#00843D', 5], ['#FFFFFF', 1],
    ['#0072B5', 5], ['#FFC400', 2], ['#C8006E', 7], ['#141414', 1], ['#6A2FB8', 4],
    ['#FFFFFF', 1], ['#D7001F', 3],
  ] as [string, number][],
  fontFamily: {
    display: '"Bricolage Grotesque", system-ui, sans-serif',
    body: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
  },
  radius: { sm: 4, md: 6, lg: 8, xl: 12, pill: 999 },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
  font: { xs: 12, sm: 14, md: 16, lg: 18, xl: 24, display: 34 },
  shadow: {
    card: { shadowColor: '#141414', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
    soft: { shadowColor: '#141414', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  },
};

/** Texto legible sobre una cinta: tinta sobre el amarillo, blanco sobre el resto. */
export function onRibbon(color: string): string {
  return color === ribbon.sighting ? theme.palette.ink : '#FFFFFF';
}
