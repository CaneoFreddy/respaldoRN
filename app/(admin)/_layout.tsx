// app/(admin)/_layout.tsx
import { Tabs } from 'expo-router';
import { TabBarIcon } from '@/components/TabBarIcon';
import React from 'react';

export default function AdminLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#007c53ff',
        tabBarInactiveTintColor: '#A2A2A2',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
        },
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
      {/* El nombre del archivo es ahora "logout" */}
      <Tabs.Screen
        name="log-out" 
        options={{
          title: 'Salir',
          tabBarIcon: ({ color }) => <TabBarIcon name="sign-out" color={color} />,
        }}
      />
    </Tabs>
  );
}