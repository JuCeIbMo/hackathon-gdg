export function normalizeBoPhone(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('591')) digits = digits.slice(3);
  if (digits.length !== 8 || !/^[67]/.test(digits)) return null;
  return '591' + digits;
}

export function whatsappUrl(phone: string, message: string): string | null {
  const normalized = normalizeBoPhone(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function petContactMessage(petName: string): string {
  return `Hola, vi la publicación de ${petName} en Roquito 🐾`;
}

export function mapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}
