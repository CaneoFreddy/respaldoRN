import React from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';

// Puedes explorar las familias de íconos integradas y los íconos en la web en https://icons.expo.fyi/
export function TabBarIcon(props: {
  name: React.ComponentProps<typeof FontAwesome>['name'];
  color: string;
}) {
  return <FontAwesome size={28} style={{ marginBottom: -3 }} {...props} />;
}