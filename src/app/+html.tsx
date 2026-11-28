import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

// Texto sin fuente propia (la clase base de <Text> en react-native-web) usa la fuente de lectura.
// Los títulos con fontFamily explícita (r-fontFamily-*) quedan fuera del selector y conservan la suya.
const GLOBAL_CSS = `
.css-text-146c3p1:not([class*="r-fontFamily-"]),
input:not([class*="r-fontFamily-"]),
textarea:not([class*="r-fontFamily-"]) {
  font-family: "Atkinson Hyperlegible Next", system-ui, sans-serif;
}
::selection { background: #C8006E; color: #fff; }
:focus-visible { outline: 3px solid #C8006E; outline-offset: 2px; }
input, textarea { caret-color: #C8006E; }
* { scrollbar-width: thin; scrollbar-color: #C9C5C0 transparent; }
`;

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#FFFFFF" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;500;700;800&family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,500..800&display=swap"
        />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: GLOBAL_CSS }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
