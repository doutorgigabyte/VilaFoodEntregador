import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Colors } from '../constants/Colors';
import { Navigation } from 'lucide-react-native';

interface DeliveryMapProps {
  establishment: { latitude: number; longitude: number; name?: string } | null;
  customer: { latitude: number; longitude: number; name?: string } | null;
  onOpenGPS: () => void;
}

export default function DeliveryMap({ establishment, customer, onOpenGPS }: DeliveryMapProps) {
  return (
    <View style={styles.mapContainer}>
      <MapView
        style={styles.map}
        initialRegion={{
          latitude: establishment?.latitude || -23.55052,
          longitude: establishment?.longitude || -46.633308,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }}
      >
        {establishment?.latitude && (
          <Marker 
            coordinate={{ latitude: establishment.latitude, longitude: establishment.longitude }} 
            title="Coleta" 
            pinColor={Colors.primary} 
          />
        )}
        {customer?.latitude && (
          <Marker 
            coordinate={{ latitude: customer.latitude, longitude: customer.longitude }} 
            title="Entrega" 
            pinColor={Colors.success} 
          />
        )}
      </MapView>
      
      <TouchableOpacity 
        style={styles.navButton}
        onPress={onOpenGPS}
      >
        <Navigation size={20} color={Colors.white} />
        <Text style={styles.navButtonText}>Abrir GPS</Text>
      </TouchableOpacity>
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
  map: {
    width: '100%',
    height: '100%',
  },
  navButton: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  navButtonText: {
    color: Colors.white,
    fontFamily: 'Inter_600SemiBold',
    marginLeft: 8,
    fontSize: 14,
  },
});
