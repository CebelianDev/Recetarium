import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.recetarium.app',
  appName: 'Recetarium',
  webDir: 'dist',
  backgroundColor: '#F9F9F6',
  server: {
    androidScheme: 'https'
  },
  plugins: {
    SystemBars: {
      // App is light: keep dark status/nav icons on the cream background.
      style: 'LIGHT',
      // Page uses viewport-fit=cover; hint avoids edge-to-edge inset hand-off layout jump when WebView commits.
      initialViewportFitValueHint: 'cover'
    }
  }
};

export default config;
