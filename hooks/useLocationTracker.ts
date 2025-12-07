import { useEffect, useRef } from 'react';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';
import { Alert } from 'react-native';

export function useLocationTracker(trackingId: string | null, isTracking: boolean) {
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);

  useEffect(() => {
    let mounted = true;

    const startTracking = async () => {
      if (!isTracking || !trackingId) return;

      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permissão negada', 'Precisamos da sua localização para rastrear a entrega.');
          return;
        }

        // Initial update
        const currentPosition = await Location.getCurrentPositionAsync({});
        updateLocation(currentPosition.coords.latitude, currentPosition.coords.longitude);

        // Watch position
        locationSubscription.current = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 10000, // Update every 10 seconds
            distanceInterval: 20, // Or every 20 meters
          },
          (location) => {
            if (mounted) {
              updateLocation(location.coords.latitude, location.coords.longitude);
            }
          }
        );
      } catch (error) {
        console.error('Error starting location tracking:', error);
      }
    };

    const stopTracking = () => {
      if (locationSubscription.current) {
        locationSubscription.current.remove();
        locationSubscription.current = null;
      }
    };

    const updateLocation = async (lat: number, lng: number) => {
      if (!trackingId) return;
      
      try {
        await supabase
          .from('delivery_tracking')
          .update({
            current_lat: lat,
            current_lng: lng,
            updated_at: new Date(),
          })
          .eq('id', trackingId);
      } catch (error) {
        console.error('Error updating location in DB:', error);
      }
    };

    if (isTracking) {
      startTracking();
    } else {
      stopTracking();
    }

    return () => {
      mounted = false;
      stopTracking();
    };
  }, [trackingId, isTracking]);
}
