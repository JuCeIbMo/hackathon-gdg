import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View, Pressable, type TextInputProps } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import { petFormSchema, type PetFormValues } from '@/lib/petForm';
import { getCurrentLatLng } from '@/lib/location';
import { applyAiSuggestions } from '@/lib/aiSuggest';
import type { AiDescription } from '@/types';
import { useAuth } from '@/auth/AuthProvider';
import { PhotoPicker } from './PhotoPicker';
import { Button } from './Button';
import { HomePicker } from './HomePicker';
import { theme } from '@/theme';

type Props = {
  initial?: Partial<PetFormValues> & { photos?: string[] };
  onSubmit: (values: PetFormValues, photos: string[]) => Promise<void> | void;
  /** Descriptor de IA a aplicar (al montar o cuando cambia). Los campos aplicados muestran el chip de IA. */
  aiResult?: AiDescription | null;
  /** Se llama cuando el usuario agrega fotos y antes no había ninguna (para analizarlas con IA). */
  onFirstPhotos?: (photos: string[]) => void;
  submitLabel?: string;
};

const STATUSES = [
  { v: 'lost', l: 'Perdida' },
  { v: 'found', l: 'Encontrada' },
  { v: 'adoption', l: 'En adopción' },
] as const;
const SPECIES = [{ v: 'dog', l: 'Perro' }, { v: 'cat', l: 'Gato' }, { v: 'other', l: 'Otro' }] as const;
const GENDERS = [{ v: 'male', l: 'Macho' }, { v: 'female', l: 'Hembra' }, { v: 'unknown', l: 'No sé' }] as const;
const SIZES = [{ v: 'small', l: 'Pequeño' }, { v: 'medium', l: 'Mediano' }, { v: 'large', l: 'Grande' }] as const;

function Segments<T extends string>({ options, value, onChange }: { options: readonly { v: T; l: string }[]; value?: T; onChange: (v: T | undefined) => void }) {
  return (
    <View style={s.segRow}>
      {options.map((o) => {
        const on = o.v === value;
        return (
          <Pressable key={o.v} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(on ? undefined : o.v)} style={[s.seg, on && s.segOn]}>
            <Text style={[s.segText, on && s.segTextOn]}>{o.l}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function PetForm({ initial, onSubmit, aiResult, onFirstPhotos, submitLabel = 'Publicar' }: Props) {
  const { profile } = useAuth();
  const [photos, setPhotos] = useState<string[]>(initial?.photos ?? []);
  const [suggested, setSuggested] = useState<Set<keyof PetFormValues>>(new Set());
  const touched = useRef(new Set<keyof PetFormValues>());
  const [formError, setFormError] = useState<string | null>(null);
  const [gpsMsg, setGpsMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);

  const { control, handleSubmit, setValue, getValues, watch, formState: { errors } } = useForm<PetFormValues>({
    resolver: zodResolver(petFormSchema),
    defaultValues: {
      ...initial,
      contact_phone: initial?.contact_phone ?? profile?.phone ?? '',
    },
  });
  // El usuario edita un campo: deja de ser "sugerido" y la IA ya no lo pisa.
  const edited = useCallback((name: keyof PetFormValues) => {
    touched.current.add(name);
    setSuggested((prev) => {
      if (!prev.has(name)) return prev;
      const next = new Set(prev);
      next.delete(name);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!aiResult) return;
    const r = applyAiSuggestions(getValues(), aiResult, touched.current);
    r.suggested.forEach((k) => setValue(k, r.values[k] as never, { shouldValidate: false }));
    setSuggested((prev) => new Set([...prev, ...r.suggested]));
  }, [aiResult, getValues, setValue]);

  function changePhotos(next: string[]) {
    if (photos.length === 0 && next.length > 0) onFirstPhotos?.(next);
    setPhotos(next);
  }

  const lat = watch('lat');
  const lng = watch('lng');

  async function gps() {
    setGpsMsg('Obteniendo ubicación…');
    const pos = await getCurrentLatLng();
    if (!pos) return setGpsMsg('No pudimos obtener tu ubicación. Revisa los permisos del navegador.');
    setValue('lat', pos.lat, { shouldValidate: true });
    setValue('lng', pos.lng, { shouldValidate: true });
    setGpsMsg(null);
  }

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    setBusy(true);
    try {
      await onSubmit(values, photos);
    } catch (e: any) {
      setFormError(e?.message ? `No pudimos guardar: ${e.message}` : 'No pudimos guardar la publicación. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  });

  const text = (
    name: keyof PetFormValues,
    label: string,
    props: TextInputProps & { required?: boolean } = {},
  ) => (
    <Field label={label} required={props.required} error={errors[name]?.message as string | undefined} ai={suggested.has(name)}>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <TextInput
            style={[s.input, props.multiline && { minHeight: 96, textAlignVertical: 'top' }, !!errors[name] && s.inputError]}
            placeholderTextColor={theme.palette.muted}
            value={(field.value as string | undefined) ?? ''}
            onChangeText={(t) => { edited(name); field.onChange(t === '' ? undefined : t); }}
            onBlur={field.onBlur}
            {...props}
          />
        )}
      />
    </Field>
  );

  return (
    <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
      <Field label="Fotos (opcional)">
        <PhotoPicker photos={photos} onChange={changePhotos} />
        {photos.length === 0 && onFirstPhotos && <Text style={s.hint}>Sube una foto y la IA completa el formulario por ti.</Text>}
      </Field>

      <Field label="Tipo de publicación" required error={errors.status?.message}>
        <Controller control={control} name="status" render={({ field }) => <Segments options={STATUSES} value={field.value} onChange={field.onChange} />} />
      </Field>
      <Field label="Especie" required error={errors.species?.message} ai={suggested.has('species')}>
        <Controller control={control} name="species" render={({ field }) => <Segments options={SPECIES} value={field.value} onChange={(v) => { edited('species'); field.onChange(v); }} />} />
      </Field>

      {text('name', 'Nombre', { required: true, placeholder: 'Ej. Luna (o un nombre provisional)' })}
      {text('breed', 'Raza', { placeholder: 'Ej. Mestizo, Labrador…' })}
      {text('age', 'Edad aproximada', { placeholder: 'Ej. 2 años, 6 meses' })}
      <Field label="Sexo" ai={suggested.has('gender')}>
        <Controller control={control} name="gender" render={({ field }) => <Segments options={GENDERS} value={field.value} onChange={(v) => { edited('gender'); field.onChange(v); }} />} />
      </Field>
      <Field label="Tamaño" ai={suggested.has('size')}>
        <Controller control={control} name="size" render={({ field }) => <Segments options={SIZES} value={field.value} onChange={(v) => { edited('size'); field.onChange(v); }} />} />
      </Field>

      {text('description', 'Descripción', { required: true, multiline: true, placeholder: 'Color, señas particulares, collar, carácter, cómo se perdió o dónde lo encontraste…' })}
      {text('location_text', 'Zona o barrio', { required: true, placeholder: 'Ej. El Molino, cerca de la plazuela' })}

      <Field label="Ubicación en el mapa" required error={errors.lat?.message ?? errors.lng?.message}>
        <Button variant="outline" icon="locate-outline" label="Obtener coordenadas GPS actuales" onPress={gps} />
        {Platform.OS === 'web' && (
          <>
            <Button variant="outline" icon="map-outline" label={picking ? 'Cerrar mapa' : 'Elegir en el mapa'} onPress={() => setPicking((v) => !v)} />
            {picking && (
              <HomePicker
                initial={lat !== undefined && lng !== undefined ? { lat, lng } : null}
                onPick={(p) => { setValue('lat', p.lat, { shouldValidate: true }); setValue('lng', p.lng, { shouldValidate: true }); setPicking(false); setGpsMsg(null); }}
              />
            )}
          </>
        )}
        {lat !== undefined && lng !== undefined && (
          <View style={s.coords}>
            <Ionicons name="checkmark-circle" size={16} color={theme.colors.found} />
            <Text style={s.coordsText}>{lat.toFixed(5)}, {lng.toFixed(5)}</Text>
            <Pressable onPress={() => { setValue('lat', undefined as never); setValue('lng', undefined as never); }}>
              <Text style={s.clear}>Quitar</Text>
            </Pressable>
          </View>
        )}
        {gpsMsg && <Text style={s.hint}>{gpsMsg}</Text>}
      </Field>

      <Text style={s.group}>Contacto</Text>
      {text('contact_phone', 'Celular principal (WhatsApp)', { required: true, keyboardType: 'phone-pad', placeholder: '7XXXXXXX' })}
      {text('contact_phone2', 'Celular alternativo', { keyboardType: 'phone-pad' })}
      {text('contact_email', 'Correo de contacto', { keyboardType: 'email-address', autoCapitalize: 'none' })}
      {text('instagram', 'Instagram', { autoCapitalize: 'none', placeholder: '@usuario' })}
      {text('facebook', 'Facebook', { autoCapitalize: 'none' })}

      {formError && <Text style={s.formError}>{formError}</Text>}
      <Button label={submitLabel} icon="paw" busy={busy} disabled={lat === undefined || lng === undefined} onPress={submit} />
    </ScrollView>
  );
}

function Field({ label, required, error, ai, children }: { label: string; required?: boolean; error?: string; ai?: boolean; children: React.ReactNode }) {
  return (
    <View style={s.field}>
      <View style={s.labelRow}>
        <Text style={s.label}>{label}{required ? ' *' : ''}</Text>
        {ai && (
          <View style={s.ai}><Text style={s.aiText}>✨ sugerido por IA</Text></View>
        )}
      </View>
      {children}
      {error && <Text style={s.error}>{error}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 16, gap: 16, paddingBottom: 48, width: '100%', maxWidth: 640, alignSelf: 'center' },
  field: { gap: 8 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: theme.palette.ink },
  ai: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#FFF1E8', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  aiText: { fontSize: 11, fontWeight: '700', color: theme.colors.primary },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: theme.palette.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: theme.palette.ink },
  inputError: { borderColor: theme.colors.lost },
  error: { fontSize: 13, color: theme.colors.lost },
  segRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  seg: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: theme.palette.line, backgroundColor: '#fff' },
  segOn: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  segText: { fontSize: 14, fontWeight: '600', color: theme.palette.ink },
  segTextOn: { color: '#fff' },
  group: { fontSize: 17, fontWeight: '800', color: theme.palette.ink, marginTop: 6 },
  coords: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  coordsText: { fontSize: 14, color: theme.palette.ink, fontWeight: '600' },
  clear: { fontSize: 13, color: theme.colors.lost, fontWeight: '600', marginLeft: 8 },
  hint: { fontSize: 13, color: theme.palette.inkSoft },
  formError: { color: theme.colors.lost, fontSize: 14, textAlign: 'center' },
});
