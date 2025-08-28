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
      }}
    >
      <Tabs.Screen
        name="tres"
        options={{
          title: "Mis Marcaciones",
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
