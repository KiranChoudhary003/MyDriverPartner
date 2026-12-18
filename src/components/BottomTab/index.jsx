import { useNavigation, useNavigationState } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, TouchableOpacity, View, Text } from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const TABS = [
  { name: 'Home', iconActive: 'steering', iconInactive: 'steering', label: 'Home' },
  { name: 'Trips', iconActive: 'map-marker-path', iconInactive: 'map-marker-path', label: 'Trips' },
  { name: 'Earnings', iconActive: 'wallet', iconInactive: 'wallet-outline', label: 'Earnings' },
  { name: 'Account', iconActive: 'account-circle', iconInactive: 'account-circle-outline', label: 'Account' },
];

// Same style as the user app's bottom bar.
const BottomTab = () => {
  const navigation = useNavigation();
  const currentScreen = useNavigationState((state) => {
    const layoutTab = state.routes.find((r) => r.name === 'Layout');
    const nestedState = layoutTab?.state;
    const activeRoute = nestedState?.routes[nestedState.index];
    return activeRoute?.name || 'Home';
  });

  return (
    <View style={styles.bar}>
      {TABS.map((tab) => {
        const isActive = currentScreen === tab.name;
        return (
          <TouchableOpacity
            key={tab.name}
            onPress={() => navigation.navigate('Layout', { screen: tab.name })}
            style={[styles.tab, isActive && styles.activeTab]}
          >
            <MaterialCommunityIcons
              name={isActive ? tab.iconActive : tab.iconInactive}
              size={26}
              color={isActive ? '#34495e' : '#fff'}
            />
            <Text style={[styles.label, isActive && styles.activeLabel]}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

export default BottomTab;

const styles = StyleSheet.create({
  bar: {
    height: 60,
    backgroundColor: '#34495e',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
    position: 'absolute',
    bottom: 0,
  },
  tab: { alignItems: 'center', justifyContent: 'center', padding: 6, borderRadius: 10, minWidth: 64 },
  label: { fontSize: 12, color: '#fff', marginTop: 2 },
  activeTab: { backgroundColor: '#e8effc', padding: 8, borderRadius: 8 },
  activeLabel: { color: '#34495e', fontWeight: 'bold' },
});
