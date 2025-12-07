import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { Colors } from '../constants/Colors';
import { MapPin } from 'lucide-react-native';

interface DeliveryMapProps {
  establishment: { latitude: number; longitude: number; name?: string } | null;
  customer: { latitude: number; longitude: number; name?: string } | null;
  onOpenGPS: () => void;
}

export default function DeliveryMap({ establishment, customer, onOpenGPS }: DeliveryMapProps) {
  return (
    <View style={styles.mapContainer}>
      <View style={styles.mapPlaceholder}>
        <MapPin size={48} color={Colors.textSecondary} />
        <Text style={styles.mapPlaceholderText}>Mapa indisponível na versão Web</Text>
        <TouchableOpacity 
          style={styles.navButtonWeb}
          onPress={onOpenGPS}
        >
          <Text style={styles.navButtonText}>Abrir no Google Maps</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mapContainer: {
    height: 200,
    width: '100%',
    position: 'relative',
    backgroundColor: '#E2E8F0',
  },
  mapPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  mapPlaceholderText: {
    marginTop: 12,
    color: Colors.textSecondary,
    fontFamily: 'Inter_400Regular',
  },
  navButtonWeb: {
    marginTop: 16,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  navButtonText: {
    color: Colors.white,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
  },
});
