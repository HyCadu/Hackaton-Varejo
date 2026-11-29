import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'br.com.atendelab.app',
  appName: 'AtendeLab',
  webDir: 'dist',
  server: { androidScheme: 'https' },
  android: { backgroundColor: '#101715' },
}

export default config
