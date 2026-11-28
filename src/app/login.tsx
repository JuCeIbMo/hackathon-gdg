import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@/auth/AuthProvider';
import { authErrorMessage } from '@/auth/authErrorMessage';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { theme } from '@/theme';

export default function Login() {
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { signIn, signUp, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const done = () => router.replace((typeof next === 'string' && next.startsWith('/') ? next : '/') as any);

  async function submit() {
    setError(null);
    if (mode === 'signup' && !name.trim()) return setError('Ingresa tu nombre.');
    if (!email.trim()) return setError('Ingresa tu correo.');
    if (password.length < 6) return setError('La contraseña debe tener al menos 6 caracteres.');
    setBusy(true);
    try {
      if (mode === 'login') await signIn(email.trim(), password);
      else await signUp(name.trim(), email.trim(), password);
      done();
    } catch (e: any) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setError(null);
    try {
      await signInWithGoogle();
    } catch (e: any) {
      setError(authErrorMessage(e));
    }
  }

  const [focus, setFocus] = useState<string | null>(null);
  const field = (key: string) => [s.input, focus === key && s.inputFocus];

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.container}>
          <Logo size={52} withWordmark />
          <Text style={s.headline}>Que ninguna mascota de Tarija se quede sin volver a casa</Text>

          <View style={s.tabs} accessibilityRole="tablist">
            {(['login', 'signup'] as const).map((m) => (
              <Pressable
                key={m}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === m }}
                onPress={() => setMode(m)}
                style={[s.tab, mode === m && s.tabActive]}
              >
                <Text style={[s.tabText, mode === m && s.tabTextActive]}>
                  {m === 'login' ? 'Entrar' : 'Crear cuenta'}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={s.form}>
            {mode === 'signup' && (
              <View style={s.field}>
                <Text style={s.label}>Nombre</Text>
                <TextInput
                  style={field('name')}
                  accessibilityLabel="Nombre"
                  placeholder="Cómo te llamas"
                  placeholderTextColor={theme.palette.muted}
                  value={name}
                  onChangeText={setName}
                  onFocus={() => setFocus('name')}
                  onBlur={() => setFocus(null)}
                />
              </View>
            )}
            <View style={s.field}>
              <Text style={s.label}>Correo electrónico</Text>
              <TextInput
                style={field('email')}
                accessibilityLabel="Correo electrónico"
                autoComplete="email"
                placeholder="tucorreo@ejemplo.com"
                placeholderTextColor={theme.palette.muted}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocus('email')}
                onBlur={() => setFocus(null)}
              />
            </View>
            <View style={s.field}>
              <Text style={s.label}>Contraseña</Text>
              <TextInput
                style={field('password')}
                accessibilityLabel="Contraseña"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="Mínimo 6 caracteres"
                placeholderTextColor={theme.palette.muted}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocus('password')}
                onBlur={() => setFocus(null)}
              />
            </View>
            {error && (
              <View style={s.error} accessibilityRole="alert">
                <Ionicons name="alert-circle" size={18} color={theme.colors.lost} />
                <Text style={s.errorText}>{error}</Text>
              </View>
            )}
            <Button label={mode === 'login' ? 'Entrar' : 'Crear cuenta'} onPress={submit} busy={busy} />
          </View>

          <View style={s.divider}>
            <View style={s.line} />
            <Text style={s.dividerText}>o</Text>
            <View style={s.line} />
          </View>
          <Button label="Continuar con Google" icon="logo-google" variant="outline" onPress={google} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.palette.canvas },
  scroll: { flexGrow: 1, justifyContent: 'center' },
  container: { padding: 24, gap: 20, maxWidth: 440, width: '100%', alignSelf: 'center' },
  headline: {
    fontFamily: theme.fontFamily.display, fontSize: 30, lineHeight: 36, fontWeight: '700',
    color: theme.palette.ink, letterSpacing: -0.5, marginTop: 8,
  },
  tabs: { flexDirection: 'row', borderBottomWidth: 1.5, borderBottomColor: theme.palette.line, marginTop: 4 },
  tab: { paddingVertical: 12, paddingRight: 24, marginBottom: -1.5, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: theme.colors.primary },
  tabText: { fontSize: theme.font.lg, fontWeight: '600', color: theme.palette.muted },
  tabTextActive: { color: theme.palette.ink, fontWeight: '800' },
  form: { gap: 16 },
  field: { gap: 6 },
  label: { fontSize: theme.font.sm, fontWeight: '700', color: theme.palette.inkSoft },
  input: {
    backgroundColor: '#fff', borderWidth: 1.5, borderColor: theme.palette.line, borderRadius: theme.radius.md,
    paddingHorizontal: 14, paddingVertical: 14, fontSize: 16, color: theme.palette.ink,
  },
  inputFocus: { borderColor: theme.colors.primary },
  error: {
    flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12,
    backgroundColor: theme.palette.lostSoft, borderRadius: theme.radius.md,
  },
  errorText: { flex: 1, color: '#991B1B', fontSize: theme.font.sm, fontWeight: '600' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: theme.palette.line },
  dividerText: { color: theme.palette.muted, fontSize: theme.font.sm },
});
