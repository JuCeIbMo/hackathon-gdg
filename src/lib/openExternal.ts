import { Linking, Platform } from 'react-native';

/**
 * En web, abrir una pestaña después de un await suele ser bloqueado por el navegador.
 * `reserveTab()` se llama dentro del gesto del usuario y devuelve una función que
 * navega esa pestaña (o cae a Linking si no se pudo reservar).
 */
export function reserveTab(): (url: string | null) => void {
  const tab = Platform.OS === 'web' && typeof window !== 'undefined' ? window.open('', '_blank') : null;
  return (url) => {
    if (!url) {
      tab?.close();
      return;
    }
    if (tab && !tab.closed) tab.location.href = url;
    else Linking.openURL(url).catch(() => {});
  };
}
