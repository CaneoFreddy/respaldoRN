// app/(admin)/_layout.tsx
import { Tabs } from 'expo-router';
import { TabBarIcon } from '@/components/TabBarIcon';
import React from 'react';
import { Alert, TouchableOpacity } from 'react-native';
import { useAuth } from '@/hooks/useAuth';
import { router } from 'expo-router';

export default function AdminLayout() {
  const { logout } = useAuth();

  const handleLogout = () => {
    Alert.alert(
      'Cerrar sesión',
      '¿Estás seguro de que deseas cerrar sesión?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, cerrar sesión',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/login');
          },
        },
      ],
      { cancelable: false }
    );
  };

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#007c53ff',
        tabBarInactiveTintColor: '#A2A2A2',
        tabBarStyle: { backgroundColor: '#FFFFFF' },
      }}
    >
      <Tabs.Screen
        name="uno"
        options={{
          title: 'Vincular pulsera',
          tabBarIcon: ({ color }) => <TabBarIcon name="user" color={color} />,
        }}
      />
      <Tabs.Screen
        name="two"
        options={{
          title: 'Modificar horario',
          tabBarIcon: ({ color }) => <TabBarIcon name="calendar" color={color} />,
        }}
      />
      <Tabs.Screen
        name="log-out"
        options={{
          title: 'Salir',
          tabBarIcon: ({ color }) => <TabBarIcon name="sign-out" color={color} />,
          tabBarButton: ({ children, style }) => (
            <TouchableOpacity style={style} onPress={handleLogout}>
              {children}
            </TouchableOpacity>
          ),
        }}
      />
    </Tabs>
  );
}
