import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@/auth/AuthProvider';
import { authErrorMessage } from '@/auth/authErrorMessage';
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

  return (
    <View style={s.container}>
      <Image source={require('../../assets/images/logo.png')} style={s.logo} accessibilityLabel="Logo de Roquito" />
      <Text style={s.title}>Roquito</Text>
      <Text style={s.tagline}>Que ninguna mascota de Tarija se quede sin volver a casa</Text>
      <View style={s.tabs}>
        {(['login', 'signup'] as const).map((m) => (
          <Pressable key={m} onPress={() => setMode(m)} style={[s.tab, mode === m && s.tabActive]}>
            <Text style={[s.tabText, mode === m && s.tabTextActive]}>
              {m === 'login' ? 'Entrar' : 'Crear cuenta'}
            </Text>
          </Pressable>
        ))}
      </View>
      {mode === 'signup' && (
        <TextInput style={s.input} placeholder="Nombre" value={name} onChangeText={setName} />
      )}
      <TextInput
        style={s.input}
        placeholder="Correo electrónico"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={s.input}
        placeholder="Contraseña (mínimo 6 caracteres)"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      {error && <Text style={s.error}>{error}</Text>}
      <Pressable style={s.primary} onPress={submit} disabled={busy}>
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={s.primaryText}>{mode === 'login' ? 'Entrar' : 'Crear cuenta'}</Text>
        )}
      </Pressable>
      <Pressable style={s.google} onPress={google}>
        <Text style={s.googleText}>Continuar con Google</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  logo: { width: 140, height: 140, alignSelf: 'center', marginBottom: 8 },
  tagline: { textAlign: 'center', color: '#6B7280', marginBottom: 20, fontSize: 14 },
  container: { flex: 1, padding: 24, justifyContent: 'center', gap: 12, maxWidth: 420, width: '100%', alignSelf: 'center' },
  title: { fontSize: 32, fontWeight: '700', color: theme.colors.primary, textAlign: 'center', marginBottom: 8 },
  tabs: { flexDirection: 'row', borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: theme.colors.primary },
  tab: { flex: 1, padding: 10, alignItems: 'center' },
  tabActive: { backgroundColor: theme.colors.primary },
  tabText: { color: theme.colors.primary, fontWeight: '600' },
  tabTextActive: { color: '#fff' },
  input: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 12, fontSize: 16 },
  error: { color: theme.colors.lost },
  primary: { backgroundColor: theme.colors.primary, borderRadius: 8, padding: 14, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  google: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 14, alignItems: 'center' },
  googleText: { fontWeight: '600', fontSize: 16 },
});
