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
    LocalNotifications: {
      smallIcon: 'ic_stat_timer',
      iconColor: '#D9FF00',
      sound: 'cook_timer_chime.wav',
      presentationOptions: ['badge', 'sound', 'banner', 'list']
    },
    SystemBars: {
      // App is light: keep dark status/nav icons on the cream background.
      style: 'LIGHT',
      // Page uses viewport-fit=cover; hint avoids edge-to-edge inset hand-off layout jump when WebView commits.
      initialViewportFitValueHint: 'cover'
    }
  }
};

export default config;
