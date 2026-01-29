// app/_layout.tsx
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { Alert } from 'react-native';
import * as Updates from 'expo-updates';

export default function RootLayout() {
  useEffect(() => {
    // Función para verificar actualizaciones OTA
    const checkForUpdates = async () => {
      // TEMPORAL: Mostrar alert para debug
      Alert.alert('DEBUG', `__DEV__ = ${__DEV__}`);

      // Solo verificar en producción (no en desarrollo)
      if (__DEV__) {
        return;
      }

      try {
        console.log('🔍 Verificando actualizaciones...');
        Alert.alert('Updates', 'Verificando actualizaciones...');

        const update = await Updates.checkForUpdateAsync();

        if (update.isAvailable) {
          console.log('📥 Descargando actualización...');
          Alert.alert('Updates', '¡Update encontrado! Descargando...');
          await Updates.fetchUpdateAsync();
          console.log('✅ Actualización descargada, reiniciando app...');
          // Reinicia la app para aplicar la actualización
          await Updates.reloadAsync();
        } else {
          console.log('✅ La app está actualizada');
          Alert.alert('Updates', 'App ya está actualizada');
        }
      } catch (error: any) {
        // Si hay error en la actualización, la app continúa normalmente
        console.error('❌ Error al verificar actualizaciones:', error);
        const errorMsg = error?.message || error?.code || 'Error desconocido';
        Alert.alert('Info Updates', `No se pudieron verificar updates en este momento.\n\nError: ${errorMsg}\n\nLa app funcionará normalmente.`);
      }
    };

    checkForUpdates();
  }, []);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="login" />
      <Stack.Screen name="(admin)" />
      <Stack.Screen name="(operador)" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}