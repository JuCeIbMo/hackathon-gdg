import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { updateMyProfile } from '@/api/profile';
import { Button } from '@/components/Button';
import { normalizeBoPhone } from '@/lib/contact';
import { theme } from '@/theme';
import type { Profile } from '@/types';

export function EditProfileForm({ profile, onCancel, onSaved }: { profile: Profile; onCancel: () => void; onSaved: () => void | Promise<void> }) {
  const [name, setName] = useState(profile.name ?? '');
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const cleanName = name.trim();
    if (cleanName.length < 2) return setError('Escribe tu nombre completo.');
    let stored: string | null = null;
    if (phone.trim()) {
      const n = normalizeBoPhone(phone);
      if (!n) return setError('Ingresa un celular boliviano válido de 8 dígitos (empieza con 6 o 7).');
      stored = n.slice(3);
    }
    setBusy(true);
    setError(null);
    try {
      await updateMyProfile({ name: cleanName, phone: stored });
      await onSaved();
    } catch {
      setError('No pudimos guardar tus datos. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 10 }}>
      <Text style={s.title}>Editar datos</Text>
      <Text style={s.label}>Nombre completo</Text>
      <TextInput style={s.input} value={name} onChangeText={setName} placeholder="Tu nombre" maxLength={80} />
      <Text style={s.label}>Celular (WhatsApp)</Text>
      <TextInput style={s.input} value={phone} onChangeText={setPhone} placeholder="Ej.: 71234567" keyboardType="phone-pad" maxLength={20} />
      {error && <Text style={s.error}>{error}</Text>}
      <Button label="Guardar" onPress={save} busy={busy} />
      <Button variant="ghost" label="Cancelar" onPress={onCancel} />
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: theme.fontFamily.display, fontSize: 20, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
  label: { fontSize: 13, fontWeight: '600', color: theme.palette.inkSoft },
  input: { borderWidth: 1, borderColor: theme.palette.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: '#fff' },
  error: { color: theme.colors.lost, fontSize: 14 },
});
