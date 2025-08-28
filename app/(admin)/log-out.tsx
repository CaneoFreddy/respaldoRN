// app/(admin)/logout.tsx
import { useEffect } from 'react';
import { router } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { View, ActivityIndicator } from 'react-native';

export default function LogoutScreen() {
  const { logout } = useAuth();

  useEffect(() => {
    const performLogout = async () => {
      // Cierra la sesión del usuario
      await logout();
      // Redirige al usuario a la pantalla de login
      router.replace('/login');
    };
    performLogout();
  }, [logout]);

  // Muestra una pantalla de carga mientras se procesa el logout
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" />
    </View>
  );
}