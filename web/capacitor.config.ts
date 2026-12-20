import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.sneakypaws.app',
  appName: 'SneakyPaws',
  webDir: 'out',
  server: {
    androidScheme: 'https',
  },
};

export default config;
