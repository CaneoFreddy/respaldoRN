import { Tabs } from "expo-router";
// Importa TabBarIcon desde la carpeta de componentes
import { TabBarIcon } from "@/components/TabBarIcon";

export default function OperadorLayout() {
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
        }}
      />
    </Tabs>
  );
}