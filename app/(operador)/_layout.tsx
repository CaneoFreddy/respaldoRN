import { Tabs, router } from "expo-router";
import React from "react";
import { Alert, TouchableOpacity } from "react-native";
// Importa TabBarIcon desde la carpeta de componentes
import { TabBarIcon } from "@/components/TabBarIcon";
import { useAuth } from "@/hooks/useAuth";

export default function OperadorLayout() {
  const { logout } = useAuth();

  const confirmLogout = () => {
    Alert.alert("Cerrar sesion", "¿Estas seguro de que deseas cerrar sesion?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Si, cerrar sesion",
        style: "destructive",
        onPress: async () => {
          const success = await logout();
          if (success) {
            router.replace("/login");
          } else {
            Alert.alert("Error", "No fue posible cerrar la sesion. Intenta nuevamente.");
          }
        },
      },
    ]);
  };

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#007c53ff",
        tabBarInactiveTintColor: "#A2A2A2",
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
        },
        headerShown: false, // ← ESTO ELIMINA EL HEADER DE TODOS LOS TABS
      }}
    >
      <Tabs.Screen
        name="tres"
        options={{
          title: "Labores", // Puedes poner el texto que quieras para el tab bar
          tabBarIcon: ({ color }) => <TabBarIcon name="gears" color={color} />,
        }}
      />

      <Tabs.Screen
        name="log-out"
        options={{
          title: "Salir",
          tabBarIcon: ({ color }) => (
            <TabBarIcon name="sign-out" color={color} />
          ),
          tabBarButton: ({ children, style }) => (
            <TouchableOpacity style={style} onPress={confirmLogout}>
              {children}
            </TouchableOpacity>
          ),
        }}
      />
    </Tabs>
  );
}
