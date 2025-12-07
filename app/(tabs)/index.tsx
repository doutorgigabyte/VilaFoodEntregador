import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, RefreshControl, Alert, Dimensions } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { Colors } from '../../constants/Colors';
import { MapPin, Navigation, Bell, Wallet, FileText } from 'lucide-react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

export default function Dashboard() {
  const { driverProfile } = useAuth();
  const [isOnline, setIsOnline] = useState(false);
  const [activeDeliveries, setActiveDeliveries] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({
    today: 0,
    week: 0,
    total: 0,
    earnings_today: 0,
    earnings_week: 0,
    earnings_month: 0,
    balance: 0,
    cash_in_hand: 0
  });
  
  const router = useRouter();

  useEffect(() => {
    if (driverProfile) {
      setIsOnline(driverProfile.is_available);
    }
  }, [driverProfile]);

  // Realtime Subscription
  useEffect(() => {
    if (!driverProfile) return;

    const channel = supabase
      .channel('driver-dashboard')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'delivery_tracking',
          filter: `driver_id=eq.${driverProfile.id}`,
        },
        () => {
          fetchData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [driverProfile]);

  useFocusEffect(
    useCallback(() => {
      if (driverProfile) {
        fetchData();
      }
    }, [driverProfile])
  );

  const fetchData = async () => {
    await Promise.all([fetchDeliveries(), fetchStats()]);
  };

  const fetchDeliveries = async () => {
    if (!driverProfile) return;

    try {
      // Fixed query: Removed latitude/longitude from customers selection to prevent crash
      const { data, error } = await supabase
        .from('delivery_tracking')
        .select(`
          *,
          orders (
            id,
            total_amount,
            payment_method,
            establishments (name, address, latitude, longitude),
            customers (name, address)
          )
        `)
        .eq('driver_id', driverProfile.id)
        .neq('status', 'delivered')
        .neq('status', 'cancelled')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) setActiveDeliveries(data);
    } catch (error) {
      console.error('Error fetching deliveries:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const fetchStats = async () => {
    setStats({
      today: 12,
      week: 45,
      total: 128,
      earnings_today: 156.00,
      earnings_week: 850.50,
      earnings_month: 3200.00,
      balance: 156.00,
      cash_in_hand: 50.00
    });
  };

  const toggleOnline = async (value: boolean) => {
    if (!driverProfile) return;
    
    setIsOnline(value);
    
    const { error } = await supabase
      .from('delivery_drivers')
      .update({ is_available: value })
      .eq('id', driverProfile.id);

    if (error) {
      setIsOnline(!value);
      Alert.alert('Erro', 'Não foi possível atualizar status.');
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const activeOrder = activeDeliveries.length > 0 ? activeDeliveries[0] : null;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.logoContainer}>
          <Text style={styles.logoText}>Vila</Text>
          <Text style={styles.logoSubText}>Food</Text>
        </View>
        
        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.notificationBtn}>
            <Bell size={20} color={Colors.text} />
            <View style={styles.notificationDot} />
          </TouchableOpacity>
          
          <View style={[styles.statusToggle, isOnline ? styles.statusOnline : styles.statusOffline]}>
            <Text style={styles.statusLabel}>{isOnline ? 'online' : 'offline'}</Text>
            <Switch
              trackColor={{ false: 'transparent', true: 'transparent' }}
              thumbColor={Colors.white}
              ios_backgroundColor="transparent"
              onValueChange={toggleOnline}
              value={isOnline}
              style={{ transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }], marginRight: -4 }}
            />
          </View>
        </View>
      </View>

      <ScrollView 
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Active Order Section */}
        <Text style={styles.sectionTitle}>Entrega Atual</Text>
        
        {activeOrder ? (
          <View style={styles.activeOrderCard}>
            <View style={styles.orderHeader}>
              <Text style={styles.orderId}>Pedido: <Text style={styles.orderIdBold}>#{activeOrder.orders?.id?.slice(0, 6).toUpperCase()}</Text></Text>
              {activeOrder.orders?.payment_method !== 'card' && (
                <View style={styles.codTag}>
                  <View style={styles.redDot} />
                  <Text style={styles.codText}>DINHEIRO</Text>
                </View>
              )}
            </View>
            
            <View style={styles.locationRow}>
              <View style={styles.locationIconBg}>
                <MapPin size={16} color={Colors.primary} />
              </View>
              <View style={styles.locationInfo}>
                <Text style={styles.locationLabel}>Restaurante</Text>
                <Text style={styles.locationAddress} numberOfLines={1}>
                  {activeOrder.orders?.establishments?.name || 'Restaurante'}
                </Text>
                <Text style={styles.locationSubAddress} numberOfLines={1}>
                  {activeOrder.orders?.establishments?.address || 'Endereço não disponível'}
                </Text>
              </View>
            </View>

            <View style={styles.buttonRow}>
              <TouchableOpacity 
                style={styles.detailsBtn}
                onPress={() => router.push(`/delivery/${activeOrder.id}`)}
              >
                <Text style={styles.detailsBtnText}>Detalhes</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.directionBtn}
                onPress={() => router.push(`/delivery/${activeOrder.id}`)}
              >
                <Navigation size={16} color={Colors.white} style={{ marginRight: 6 }} />
                <Text style={styles.directionBtnText}>Rota</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.emptyOrderCard}>
            <FileText size={40} color={Colors.border} />
            <Text style={styles.emptyOrderText}>Nenhuma entrega ativa</Text>
            <TouchableOpacity 
              style={styles.simulateBtn}
              onPress={async () => {
                try {
                  await supabase.rpc('assign_test_delivery');
                  Alert.alert('Teste', 'Nova entrega atribuída!');
                } catch (e) {
                  Alert.alert('Erro', 'Falha ao criar entrega de teste');
                }
              }}
            >
              <Text style={styles.simulateBtnText}>Simular Nova Entrega</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Earnings Section */}
        <Text style={styles.sectionTitle}>Ganhos</Text>
        <LinearGradient
          colors={[Colors.primary, '#E85D2E']}
          style={styles.earningsCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.balanceRow}>
            <View style={styles.walletIconBg}>
              <Wallet size={24} color={Colors.white} />
            </View>
            <View>
              <Text style={styles.balanceLabel}>Saldo Atual</Text>
              <Text style={styles.balanceAmount}>R$ {stats.balance.toFixed(2)}</Text>
            </View>
          </View>
          
          <View style={styles.earningsDivider} />
          
          <View style={styles.earningsStatsRow}>
            <View style={styles.earningStat}>
              <Text style={styles.statLabel}>Hoje</Text>
              <Text style={styles.statValue}>R$ {stats.earnings_today.toFixed(2)}</Text>
            </View>
            <View style={styles.earningStatBorder}>
              <Text style={styles.statLabel}>Semana</Text>
              <Text style={styles.statValue}>R$ {stats.earnings_week.toFixed(2)}</Text>
            </View>
            <View style={styles.earningStat}>
              <Text style={styles.statLabel}>Mês</Text>
              <Text style={styles.statValue}>R$ {stats.earnings_month.toFixed(2)}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Order Stats */}
        <Text style={styles.sectionTitle}>Resumo</Text>
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.border }]}>
            <Text style={[styles.bigNumber, { color: Colors.text }]}>{stats.today}</Text>
            <Text style={[styles.cardLabel, { color: Colors.textSecondary }]}>Entregas Hoje</Text>
          </View>
          
          <View style={[styles.statCard, { backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.border }]}>
            <Text style={[styles.bigNumber, { color: Colors.text }]}>{stats.week}</Text>
            <Text style={[styles.cardLabel, { color: Colors.textSecondary }]}>Na Semana</Text>
          </View>
        </View>
        
        <View style={[styles.fullWidthCard, { backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.border, marginTop: 12 }]}>
          <Text style={[styles.bigNumber, { color: Colors.primary }]}>{stats.total}</Text>
          <Text style={[styles.cardLabel, { color: Colors.textSecondary }]}>Total de Entregas</Text>
        </View>
        
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 16,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  logoText: {
    fontSize: 24,
    fontFamily: 'Inter_700Bold',
    color: Colors.primary,
  },
  logoSubText: {
    fontSize: 24,
    fontFamily: 'Inter_400Regular',
    color: Colors.text,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  notificationBtn: {
    position: 'relative',
    padding: 4,
  },
  notificationDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.error,
    borderWidth: 1,
    borderColor: Colors.white,
  },
  statusToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 4,
  },
  statusOnline: {
    backgroundColor: Colors.success,
  },
  statusOffline: {
    backgroundColor: Colors.textSecondary,
  },
  statusLabel: {
    color: Colors.white,
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'lowercase',
  },
  content: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: Colors.text,
    marginBottom: 12,
  },
  activeOrderCard: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  orderId: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: 'Inter_400Regular',
  },
  orderIdBold: {
    color: Colors.text,
    fontFamily: 'Inter_700Bold',
  },
  codTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  redDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.error,
  },
  codText: {
    fontSize: 12,
    color: Colors.error,
    fontFamily: 'Inter_700Bold',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  locationIconBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFF7ED', // Light Orange bg
    justifyContent: 'center',
    alignItems: 'center',
  },
  locationInfo: {
    flex: 1,
  },
  locationLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontFamily: 'Inter_400Regular',
    marginBottom: 2,
  },
  locationAddress: {
    fontSize: 14,
    color: Colors.text,
    fontFamily: 'Inter_600SemiBold',
  },
  locationSubAddress: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontFamily: 'Inter_400Regular',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  detailsBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  detailsBtnText: {
    color: Colors.textSecondary,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
  },
  directionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  directionBtnText: {
    color: Colors.white,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
  },
  emptyOrderCard: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 32,
    marginBottom: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
  },
  emptyOrderText: {
    marginTop: 12,
    color: Colors.textSecondary,
    fontFamily: 'Inter_400Regular',
    marginBottom: 16,
  },
  simulateBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#FFF7ED',
    borderRadius: 20,
  },
  simulateBtnText: {
    fontSize: 12,
    color: Colors.primary,
    fontFamily: 'Inter_600SemiBold',
  },
  earningsCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  walletIconBg: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  balanceLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginBottom: 4,
  },
  balanceAmount: {
    color: Colors.white,
    fontSize: 24,
    fontFamily: 'Inter_700Bold',
  },
  earningsDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginBottom: 16,
  },
  earningsStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  earningStat: {
    alignItems: 'center',
    flex: 1,
  },
  earningStatBorder: {
    alignItems: 'center',
    flex: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  statLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 10,
    fontFamily: 'Inter_400Regular',
    marginBottom: 4,
  },
  statValue: {
    color: Colors.white,
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidthCard: {
    width: '100%',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigNumber: {
    fontSize: 32,
    fontFamily: 'Inter_700Bold',
    marginBottom: 4,
  },
  cardLabel: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
});
