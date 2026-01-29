// app/_layout.tsx
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import * as Updates from 'expo-updates';

export default function RootLayout() {
  useEffect(() => {
    // Función para verificar actualizaciones OTA
    const checkForUpdates = async () => {
      // Solo verificar en producción (no en desarrollo)
      if (__DEV__) {
        return;
      }

      try {
        console.log('🔍 Verificando actualizaciones...');
        const update = await Updates.checkForUpdateAsync();
        
        if (update.isAvailable) {
          console.log('📥 Descargando actualización...');
          await Updates.fetchUpdateAsync();
          console.log('✅ Actualización descargada, reiniciando app...');
          // Reinicia la app para aplicar la actualización
          await Updates.reloadAsync();
        } else {
          console.log('✅ La app está actualizada');
        }
      } catch (error) {
        // Si hay error en la actualización, la app continúa normalmente
        console.error('❌ Error al verificar actualizaciones:', error);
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