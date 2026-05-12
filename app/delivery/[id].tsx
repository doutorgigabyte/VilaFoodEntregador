import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Linking } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Colors } from '../../constants/Colors';
import { ArrowLeft, MapPin, Phone, MessageCircle, CheckCircle, AlertTriangle } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import { useLocationTracker } from '../../hooks/useLocationTracker';
import DeliveryMap from '../../components/DeliveryMap';

// Helper to normalize coordinates. Returns null when the input doesn't carry
// usable lat/lng so the caller can render a "no map available" state instead
// of centering on (0, 0) (which is in the Atlantic, off the coast of Africa).
const isValidLatLng = (lat: unknown, lng: unknown): lat is number => {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
};

const getCoords = (obj: any) => {
  if (!obj) return null;
  const latitude = obj.latitude ?? obj.lat;
  const longitude = obj.longitude ?? obj.lng ?? obj.long;
  if (!isValidLatLng(latitude, longitude)) return null;
  return {
    latitude,
    longitude,
    name: obj.name || '',
  };
};

export default function DeliveryDetails() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [tracking, setTracking] = useState<any>(null);
  const [order, setOrder] = useState<any>(null);

  // Start tracking if status is in_transit
  const isTracking = tracking?.status === 'in_transit';
  useLocationTracker(typeof id === 'string' ? id : null, isTracking);

  useEffect(() => {
    fetchDeliveryDetails();
  }, [id]);

  const fetchDeliveryDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('delivery_tracking')
        .select(`
          *,
          orders (
            *,
            establishments (*),
            customers (*)
          )
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      
      setTracking(data);
      setOrder(data.orders);
    } catch (error) {
      console.error('Error fetching details:', error);
      Alert.alert('Erro', 'Não foi possível carregar os detalhes do pedido.');
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (newStatus: string) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('delivery_tracking')
        .update({
          status: newStatus,
          updated_at: new Date(),
          ...(newStatus === 'picked_up' ? { picked_up_at: new Date() } : {}),
          ...(newStatus === 'delivered' ? { delivered_at: new Date() } : {})
        })
        .eq('id', id);

      if (error) throw error;

      if (newStatus === 'delivered') {
        Alert.alert('Sucesso!', 'Entrega finalizada com sucesso.', [
          { text: 'OK', onPress: () => router.back() }
        ]);
      } else {
        fetchDeliveryDetails(); // Refresh (also resets loading via finally)
      }
    } catch (error) {
      Alert.alert('Erro', 'Falha ao atualizar status.');
    } finally {
      setLoading(false);
    }
  };

  const handleMainAction = () => {
    if (tracking?.status === 'assigned') {
      updateStatus('picked_up');
    } else if (tracking?.status === 'picked_up') {
      updateStatus('in_transit');
    } else if (tracking?.status === 'in_transit') {
      updateStatus('delivered');
    }
  };

  const openMaps = (lat: number, lng: number, label: string) => {
    const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    Linking.openURL(url);
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!tracking || !order) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <ArrowLeft size={24} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Erro</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text>Pedido não encontrado.</Text>
        </View>
      </View>
    );
  }

  const establishment = getCoords(order.establishments);
  const customer = getCoords(order.customers);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Pedido #{order.id.slice(0, 4)}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content}>
        {/* Map Preview - skipped when either endpoint has no usable coords,
            so the driver doesn't see a map centered at (0, 0). */}
        {establishment && customer ? (
          <DeliveryMap
            establishment={establishment}
            customer={customer}
            onOpenGPS={() => openMaps(customer.latitude, customer.longitude, 'Entrega')}
          />
        ) : (
          <View style={styles.mapPlaceholder}>
            <AlertTriangle size={20} color={Colors.textSecondary} />
            <Text style={styles.mapPlaceholderText}>
              Mapa indisponível: coordenadas ausentes neste pedido.
            </Text>
          </View>
        )}

        {/* Status Bar */}
        <View style={styles.statusBar}>
          <Text style={styles.statusLabel}>Status: </Text>
          <Text style={styles.statusValue}>
            {tracking.status === 'assigned' && 'Aguardando Coleta'}
            {tracking.status === 'picked_up' && 'Coletado'}
            {tracking.status === 'in_transit' && 'Em Trânsito'}
            {tracking.status === 'delivered' && 'Entregue'}
          </Text>
        </View>

        {/* Pickup Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MapPin size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>COLETA</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.name}>{order.establishments?.name}</Text>
            <Text style={styles.address}>{order.establishments?.address}</Text>
            <View style={styles.actions}>
              <TouchableOpacity style={styles.actionButton}>
                <Phone size={18} color={Colors.primary} />
                <Text style={styles.actionText}>Ligar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Delivery Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MapPin size={20} color={Colors.success} />
            <Text style={styles.sectionTitle}>ENTREGA</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.name}>{order.customers?.name}</Text>
            <Text style={styles.address}>{order.customers?.address}</Text>
            <View style={styles.actions}>
              <TouchableOpacity style={styles.actionButton}>
                <Phone size={18} color={Colors.primary} />
                <Text style={styles.actionText}>Ligar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionButton}>
                <MessageCircle size={18} color={Colors.success} />
                <Text style={[styles.actionText, { color: Colors.success }]}>WhatsApp</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Payment */}
        <View style={styles.section}>
          <Text style={styles.sectionTitleSimple}>PAGAMENTO</Text>
          <View style={styles.card}>
            <Text style={styles.paymentText}>
              Total: R$ {order.total_amount?.toFixed(2)}
            </Text>
            <Text style={styles.paymentSubText}>
              {order.payment_method || 'Pagamento via App'}
            </Text>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Footer Actions */}
      <View style={styles.footer}>
        <TouchableOpacity 
          style={[
            styles.mainButton, 
            (tracking.status === 'in_transit') && styles.finishButton,
            (tracking.status === 'picked_up') && { backgroundColor: '#3B82F6' }
          ]} 
          onPress={handleMainAction}
        >
          <CheckCircle size={20} color={Colors.white} style={{ marginRight: 8 }} />
          <Text style={styles.mainButtonText}>
            {tracking.status === 'assigned' && 'COLETEI O PEDIDO'}
            {tracking.status === 'picked_up' && 'INICIAR ROTA'}
            {tracking.status === 'in_transit' && 'FINALIZAR ENTREGA'}
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.problemButton}>
          <AlertTriangle size={20} color={Colors.textSecondary} />
          <Text style={styles.problemText}>Ajuda</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    color: Colors.text,
  },
  content: {
    flex: 1,
  },
  statusBar: {
    backgroundColor: Colors.white,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  statusLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: 'Inter_400Regular',
  },
  statusValue: {
    fontSize: 14,
    color: Colors.text,
    fontFamily: 'Inter_700Bold',
  },
  section: {
    padding: 20,
    paddingBottom: 0,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },
  sectionTitleSimple: {
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
    color: Colors.textSecondary,
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  name: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: Colors.text,
    marginBottom: 4,
  },
  address: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: 'Inter_400Regular',
    marginBottom: 16,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  actionText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
    color: Colors.primary,
  },
  paymentText: {
    fontSize: 16,
    color: Colors.success,
    fontFamily: 'Inter_600SemiBold',
  },
  paymentSubText: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.white,
    padding: 20,
    paddingBottom: 32,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    flexDirection: 'row',
    gap: 12,
  },
  mainButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    height: 56,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishButton: {
    backgroundColor: Colors.success,
  },
  mainButtonText: {
    color: Colors.white,
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
  },
  problemButton: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  problemText: {
    fontSize: 10,
    color: Colors.textSecondary,
    marginTop: 2,
    fontFamily: 'Inter_600SemiBold',
  },
  mapPlaceholder: {
    backgroundColor: Colors.white,
    margin: 20,
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mapPlaceholderText: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
});
