import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Workspace } from './src/Workspace';
import { ActivityIndicator, View } from 'react-native';
import { useFonts } from 'expo-font';
import { Montserrat_400Regular } from '@expo-google-fonts/montserrat/400Regular';
import { Montserrat_500Medium } from '@expo-google-fonts/montserrat/500Medium';
import { Montserrat_600SemiBold } from '@expo-google-fonts/montserrat/600SemiBold';
import { Montserrat_700Bold } from '@expo-google-fonts/montserrat/700Bold';
export default function App() {
  const [loaded, error] = useFonts({ Montserrat_400Regular, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold,
    Inter: require('./assets/fonts/Inter.ttf'), Poppins: require('./assets/fonts/Poppins-Regular.ttf'), 'DM Sans': require('./assets/fonts/DMSans.ttf'), Manrope: require('./assets/fonts/Manrope.ttf'), 'Source Sans 3': require('./assets/fonts/SourceSans3.ttf'), 'Plus Jakarta Sans': require('./assets/fonts/PlusJakartaSans.ttf'), 'Instrument Sans': require('./assets/fonts/InstrumentSans.ttf'), 'Atkinson Hyperlegible Next': require('./assets/fonts/AtkinsonHyperlegibleNext.ttf'),
  });
  if (!loaded && !error) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: '#edf1f7' }}><ActivityIndicator accessibilityLabel="Loading Wayfarer" color="#526f9d" /></View>;
  return <SafeAreaProvider><Workspace /></SafeAreaProvider>;
}
