import { useState, useEffect, useRef } from 'react';
import { View, Text, ScrollView, Pressable, Switch } from 'react-native';
import * as ExpoLocation from 'expo-location';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSpring,
  Easing,
  interpolateColor,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

// ─── Types ────────────────────────────────────────────────────────────
type GPSReading = {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: Date;
  withinFence: boolean;
};

// ─── Mock station location (replace with real station coords) ─────────
const STATION = {
  lat: 19.076,
  lng: 72.8777,
  radiusM: 200,
  name: 'Dadar Police Station',
};

// ─── Haversine distance (meters) ─────────────────────────────────────
function getDistanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ─── Accuracy Ring ────────────────────────────────────────────────────
function AccuracyIndicator({ accuracy }: { accuracy: number }) {
  const color =
    accuracy <= 10 ? '#22c55e' :
    accuracy <= 30 ? '#eab308' : '#ef4444';

  const label =
    accuracy <= 10 ? 'Excellent' :
    accuracy <= 30 ? 'Good' : 'Poor';

  const progress = useSharedValue(0);

  useEffect(() => {
    const p = Math.max(0, 1 - accuracy / 100);
    progress.value = withSpring(p);
  }, [accuracy]);

  return (
    <View className="items-center gap-1">
      <View
        className="w-16 h-16 rounded-full border-4 items-center justify-center"
        style={{ borderColor: color }}
      >
        <Text className="text-white font-bold text-sm">{Math.round(accuracy)}m</Text>
      </View>
      <Text style={{ color }} className="text-xs font-semibold">{label}</Text>
    </View>
  );
}

// ─── Geofence Status ──────────────────────────────────────────────────
function GeofenceStatus({ within, distanceM }: { within: boolean; distanceM: number }) {
  const progress = useSharedValue(within ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(within ? 1 : 0, { duration: 600 });
  }, [within]);

  const style = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      ['#7f1d1d', '#14532d']
    ),
  }));

  return (
    <Animated.View style={style} className="rounded-2xl p-5 gap-2">
      <View className="flex-row items-center gap-3">
        <Ionicons
          name={within ? 'checkmark-circle' : 'close-circle'}
          size={28}
          color={within ? '#4ade80' : '#f87171'}
        />
        <View>
          <Text className="text-white font-bold text-base">
            {within ? 'Within Station Boundary' : 'Outside Station Boundary'}
          </Text>
          <Text className="text-slate-400 text-sm">
            {STATION.name} • {Math.round(distanceM)}m away • {STATION.radiusM}m radius
          </Text>
        </View>
      </View>
      {within ? (
        <Text className="text-green-400 text-sm">✓ Attendance check-in permitted</Text>
      ) : (
        <Text className="text-red-400 text-sm">
          ✗ Move {Math.round(distanceM - STATION.radiusM)}m closer to mark attendance
        </Text>
      )}
    </Animated.View>
  );
}

// ─── Ping Log ─────────────────────────────────────────────────────────
function PingLog({ pings }: { pings: GPSReading[] }) {
  return (
    <View className="bg-slate-800 rounded-2xl overflow-hidden">
      <View className="px-4 py-3 border-b border-slate-700">
        <Text className="text-white font-bold">GPS Ping Log</Text>
        <Text className="text-slate-500 text-xs">Simulates /api/gps-ping every 10s</Text>
      </View>
      {pings.length === 0 ? (
        <View className="p-4">
          <Text className="text-slate-500 text-sm text-center">No pings yet. Start tracking.</Text>
        </View>
      ) : (
        [...pings].reverse().slice(0, 6).map((ping, i) => (
          <View
            key={i}
            className="px-4 py-3 border-b border-slate-700/50 flex-row items-center gap-3"
          >
            <View
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: ping.withinFence ? '#22c55e' : '#ef4444' }}
            />
            <View className="flex-1">
              <Text className="text-slate-300 text-xs font-mono">
                {ping.lat.toFixed(6)}, {ping.lng.toFixed(6)}
              </Text>
              <Text className="text-slate-500 text-xs">
                ±{Math.round(ping.accuracy)}m • {ping.timestamp.toLocaleTimeString()}
              </Text>
            </View>
            <Text
              className="text-xs font-semibold"
              style={{ color: ping.withinFence ? '#22c55e' : '#ef4444' }}
            >
              {ping.withinFence ? 'IN' : 'OUT'}
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────
export default function LocationScreen() {
  const [fgPermission, requestFgPermission] = ExpoLocation.useForegroundPermissions();
  const [bgPermission, requestBgPermission] = ExpoLocation.useBackgroundPermissions();

  const [location, setLocation] = useState<ExpoLocation.LocationObject | null>(null);
  const [tracking, setTracking] = useState(false);
  const [pings, setPings] = useState<GPSReading[]>([]);
  const [error, setError] = useState<string | null>(null);

  const watchRef = useRef<ExpoLocation.LocationSubscription | null>(null);
  const pingInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  const pulse = useSharedValue(1);
  const pulseOpacity = useSharedValue(0);

  useEffect(() => {
    if (tracking) {
      pulse.value = withRepeat(
        withTiming(2, { duration: 1000, easing: Easing.out(Easing.ease) }),
        -1,
        false
      );
      pulseOpacity.value = withRepeat(
        withTiming(0, { duration: 1000 }),
        -1,
        false
      );
    } else {
      pulse.value = withTiming(1);
      pulseOpacity.value = withTiming(0);
    }
  }, [tracking]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: pulseOpacity.value,
  }));

  const distance = location
    ? getDistanceM(
        location.coords.latitude,
        location.coords.longitude,
        STATION.lat,
        STATION.lng
      )
    : 0;

  const withinFence = distance <= STATION.radiusM;

  const startTracking = async () => {
    if (!fgPermission?.granted) {
      const { granted } = await requestFgPermission();
      if (!granted) {
        setError('Foreground location permission denied');
        return;
      }
    }

    setError(null);
    setTracking(true);

    watchRef.current = await ExpoLocation.watchPositionAsync(
      {
        accuracy: ExpoLocation.Accuracy.High,
        distanceInterval: 5,
        timeInterval: 3000,
      },
      (loc) => setLocation(loc)
    );

    pingInterval.current = setInterval(async () => {
      const loc = await ExpoLocation.getCurrentPositionAsync({
        accuracy: ExpoLocation.Accuracy.High,
      });
      const dist = getDistanceM(
        loc.coords.latitude,
        loc.coords.longitude,
        STATION.lat,
        STATION.lng
      );
      setPings(prev => [
        ...prev,
        {
          lat: loc.coords.latitude,
          lng: loc.coords.longitude,
          accuracy: loc.coords.accuracy ?? 99,
          timestamp: new Date(),
          withinFence: dist <= STATION.radiusM,
        },
      ]);
    }, 10000);
  };

  const stopTracking = () => {
    watchRef.current?.remove();
    if (pingInterval.current) clearInterval(pingInterval.current);
    setTracking(false);
  };

  useEffect(() => () => stopTracking(), []);

  if (!fgPermission) return <View className="flex-1 bg-slate-900" />;

  if (!fgPermission.granted) {
    return (
      <View className="flex-1 bg-slate-900 items-center justify-center p-6 gap-4">
        <Ionicons name="location-outline" size={64} color="#3b82f6" />
        <Text className="text-white text-xl font-bold text-center">
          Location Permission Needed
        </Text>
        <Text className="text-slate-400 text-center">
          Required for GPS tracking and geo-tagged attendance
        </Text>
        <Pressable
          onPress={requestFgPermission}
          className="bg-blue-600 rounded-2xl py-4 px-8"
        >
          <Text className="text-white font-bold">Grant Permission</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-slate-900"
      contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 48 }}
    >
      <View style={{ gap: 20 }}>
        {/* Tracking Toggle */}
        <View className="bg-slate-800 rounded-2xl p-5 flex-row items-center justify-between">
          <View>
            <Text className="text-white font-bold text-base">GPS Tracking</Text>
            <Text className="text-slate-400 text-sm">
              {tracking ? 'Pinging every 10s' : 'Tap to start'}
            </Text>
          </View>
          <View className="items-center">
            <View className="relative items-center justify-center">
              <Animated.View
                style={pulseStyle}
                className="absolute w-10 h-10 rounded-full border-2 border-blue-400"
              />
              <Switch
                value={tracking}
                onValueChange={(v) => (v ? startTracking() : stopTracking())}
                trackColor={{ false: '#334155', true: '#1d4ed8' }}
                thumbColor={tracking ? '#3b82f6' : '#94a3b8'}
              />
            </View>
          </View>
        </View>

        {error && (
          <View className="bg-red-900/50 rounded-2xl p-4">
            <Text className="text-red-300 text-sm">{error}</Text>
          </View>
        )}

        {/* Live Coordinates */}
        {location ? (
          <View className="bg-slate-800 rounded-2xl p-5 gap-4">
            <View className="flex-row items-center justify-between">
              <View className="flex-1 gap-1">
                <Text className="text-slate-400 text-xs">Latitude</Text>
                <Text className="text-white font-mono text-lg">
                  {location.coords.latitude.toFixed(7)}
                </Text>
              </View>
              <View className="w-px h-12 bg-slate-700" />
              <View className="flex-1 gap-1 items-end">
                <Text className="text-slate-400 text-xs">Longitude</Text>
                <Text className="text-white font-mono text-lg">
                  {location.coords.longitude.toFixed(7)}
                </Text>
              </View>
            </View>
            <View className="flex-row items-center justify-between">
              <AccuracyIndicator accuracy={location.coords.accuracy ?? 99} />
              <View className="flex-1 items-center gap-1">
                <Text className="text-slate-400 text-xs">Distance to Station</Text>
                <Text className="text-white font-bold text-2xl">
                  {Math.round(distance)}m
                </Text>
              </View>
              <View className="items-end gap-1">
                <Text className="text-slate-400 text-xs">Altitude</Text>
                <Text className="text-white font-mono">
                  {location.coords.altitude
                    ? `${Math.round(location.coords.altitude)}m`
                    : 'N/A'}
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <View className="bg-slate-800 rounded-2xl p-8 items-center gap-2">
            <Ionicons name="location-outline" size={40} color="#475569" />
            <Text className="text-slate-500">Start tracking to see coordinates</Text>
          </View>
        )}

        {/* Geofence Check */}
        {location && <GeofenceStatus within={withinFence} distanceM={distance} />}

        {/* Background permission */}
        <View className="bg-slate-800 rounded-2xl p-4 gap-3">
          <View>
            <Text className="text-white font-semibold">Background Location</Text>
            <Text className="text-slate-400 text-xs mt-1">
              Required for drift detection when app is backgrounded during bandobast
            </Text>
          </View>
          {bgPermission?.granted ? (
            <View className="flex-row items-center gap-2">
              <Ionicons name="checkmark-circle" size={18} color="#22c55e" />
              <Text className="text-green-400 text-sm">Background permission granted</Text>
            </View>
          ) : (
            <Pressable
              onPress={requestBgPermission}
              className="bg-slate-700 rounded-xl py-3 items-center"
            >
              <Text className="text-slate-300 font-semibold">
                Request Background Permission
              </Text>
            </Pressable>
          )}
        </View>

        {/* Ping log */}
        <PingLog pings={pings} />
      </View>
    </ScrollView>
  );
}