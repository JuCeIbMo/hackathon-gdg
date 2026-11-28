import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/theme';

const AI_COLOR = '#F26B1D';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function icon(name: IconName, focused: IconName) {
  return ({ color, focused: f, size }: { color: any; focused: boolean; size: number }) => (
    <Ionicons name={f ? focused : name} size={size} color={color} />
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.palette.muted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarStyle: { borderTopColor: theme.palette.line, height: 62, paddingBottom: 6, paddingTop: 6 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: icon('home-outline', 'home') }} />
      <Tabs.Screen
        name="ai-match"
        options={{
          title: 'Buscar con IA',
          tabBarActiveTintColor: AI_COLOR,
          tabBarInactiveTintColor: AI_COLOR,
          tabBarLabelStyle: { fontSize: 12, fontWeight: '800' },
          tabBarIcon: icon('sparkles-outline', 'sparkles'),
        }}
      />
      <Tabs.Screen name="map" options={{ title: 'Mapa', tabBarIcon: icon('map-outline', 'map') }} />
      <Tabs.Screen name="profile" options={{ title: 'Perfil', tabBarIcon: icon('person-outline', 'person') }} />
    </Tabs>
  );
}
