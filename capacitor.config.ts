import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Унікальний ідентифікатор застосунку. Після першої установки НЕ змінюйте —
  // інакше Android вважатиме це іншою програмою.
  appId: 'ua.mytop.app',
  appName: 'Мій Топ',
  webDir: 'out',
  backgroundColor: '#0b0b10',
  android: {
    backgroundColor: '#0b0b10',
  },
  plugins: {
    SystemBars: {
      // Світлі іконки статус-бару на темному фоні
      style: 'DARK',
      insetsHandling: 'native',
    },
  },
};

export default config;
