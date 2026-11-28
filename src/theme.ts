export const theme = {
  colors: {
    primary: '#F26B1D',
    lost: '#DC2626',
    found: '#16A34A',
    adoption: '#2563EB',
    sighting: '#EAB308',
    resolved: '#6B7280',
  },
  // Tokens de diseño (UI pulida). Solo se agregan; los colores de arriba no cambian.
  palette: {
    primaryDark: '#D9570D',
    primarySoft: '#FFF1E8',
    ink: '#1F1611',
    inkSoft: '#57493F',
    muted: '#8A7B70',
    line: '#EFE6DE',
    surface: '#FFFFFF',
    canvas: '#FBF6EF',
    lostSoft: '#FEE2E2',
    foundSoft: '#DCFCE7',
    adoptionSoft: '#DBEAFE',
    resolvedSoft: '#F3F4F6',
  },
  // Voz tipográfica: serif cálida para títulos (sin dependencias: fuentes del sistema).
  fontFamily: {
    display: 'Georgia, "Iowan Old Style", "Palatino Linotype", serif',
  },
  radius: { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
  font: { xs: 12, sm: 13, md: 15, lg: 17, xl: 22, display: 30 },
  shadow: {
    card: { shadowColor: '#7A3A10', shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
    soft: { shadowColor: '#7A3A10', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  },
};
