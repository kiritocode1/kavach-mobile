import { useEffect } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
  interpolateColor,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

// ─── 1. Spring Button ────────────────────────────────────────────────
function SpringButton() {
  const scale = useSharedValue(1);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const press = Gesture.Tap()
    .onBegin(() => { scale.value = withSpring(0.92); })
    .onFinalize(() => { scale.value = withSpring(1); });

  return (
    <GestureDetector gesture={press}>
      <Animated.View
        style={style}
        className="bg-blue-600 rounded-2xl py-4 px-8 items-center"
      >
        <Text className="text-white font-bold text-base">Spring Press Me</Text>
      </Animated.View>
    </GestureDetector>
  );
}

// ─── 2. Pulse Ring (like a live GPS ping indicator) ───────────────────
function PulseRing() {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  useEffect(() => {
    scale.value = withRepeat(
      withTiming(2.5, { duration: 1200, easing: Easing.out(Easing.ease) }),
      -1,
      false
    );
    opacity.value = withRepeat(
      withTiming(0, { duration: 1200, easing: Easing.out(Easing.ease) }),
      -1,
      false
    );
  }, []);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <View className="items-center justify-center h-24">
      <Animated.View
        style={ringStyle}
        className="absolute w-10 h-10 rounded-full border-2 border-blue-400"
      />
      <View className="w-10 h-10 rounded-full bg-blue-500 items-center justify-center">
        <Text className="text-white text-xs font-bold">GPS</Text>
      </View>
    </View>
  );
}

// ─── 3. Slide-in Status Card ─────────────────────────────────────────
function SlideCard() {
  const translateY = useSharedValue(60);
  const opacity = useSharedValue(0);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  const show = () => {
    translateY.value = withSpring(0, { damping: 14 });
    opacity.value = withTiming(1, { duration: 300 });
  };

  const hide = () => {
    translateY.value = withTiming(60);
    opacity.value = withTiming(0);
  };

  return (
    <View className="gap-3">
      <View className="flex-row gap-3">
        <Pressable onPress={show} className="flex-1 bg-green-600 rounded-xl py-3 items-center">
          <Text className="text-white font-semibold">Show Card</Text>
        </Pressable>
        <Pressable onPress={hide} className="flex-1 bg-red-600 rounded-xl py-3 items-center">
          <Text className="text-white font-semibold">Hide Card</Text>
        </Pressable>
      </View>
      <Animated.View
        style={style}
        className="bg-slate-700 rounded-2xl p-4 flex-row items-center gap-3"
      >
        <View className="w-3 h-3 rounded-full bg-green-400" />
        <View>
          <Text className="text-white font-semibold">Officer Checked In</Text>
          <Text className="text-slate-400 text-sm">Gate 2 — North Barricade</Text>
        </View>
      </Animated.View>
    </View>
  );
}

// ─── 4. Color-Interpolated Status Badge ──────────────────────────────
function StatusBadge() {
  const progress = useSharedValue(0);

  const style = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 0.5, 1],
      ['#ef4444', '#eab308', '#22c55e']
    ),
  }));

  const labels = ['Pending', 'En Route', 'Checked In'];
  const values = [0, 0.5, 1];

  return (
    <View className="gap-3">
      <Animated.View style={style} className="rounded-full py-2 px-6 self-center">
        <Text className="text-white font-bold">Officer Status</Text>
      </Animated.View>
      <View className="flex-row gap-2">
        {labels.map((label, i) => (
          <Pressable
            key={label}
            onPress={() => { progress.value = withTiming(values[i], { duration: 600 }); }}
            className="flex-1 bg-slate-700 rounded-xl py-2 items-center"
          >
            <Text className="text-slate-300 text-xs">{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// ─── 5. Shake (wrong OTP / error feedback) ───────────────────────────
function ShakeBox() {
  const translateX = useSharedValue(0);

  const shake = () => {
    translateX.value = withSequence(
      withTiming(-12, { duration: 60 }),
      withTiming(12, { duration: 60 }),
      withTiming(-8, { duration: 60 }),
      withTiming(8, { duration: 60 }),
      withTiming(0, { duration: 60 })
    );
  };

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <Animated.View style={style} className="gap-3">
      <View className="bg-slate-700 rounded-2xl p-4">
        <Text className="text-slate-400 text-sm mb-1">Enter OTP</Text>
        <Text className="text-white text-2xl tracking-widest font-mono">• • • • • •</Text>
      </View>
      <Pressable onPress={shake} className="bg-red-600 rounded-xl py-3 items-center">
        <Text className="text-white font-semibold">Simulate Wrong OTP</Text>
      </Pressable>
    </Animated.View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────
export default function AnimationScreen() {
  return (
    <ScrollView
      className="flex-1 bg-slate-900"
      contentContainerStyle={{ padding: 20, gap: 32, paddingBottom: 48 }}
    >
      <Section title="Spring Button" subtitle="Gesture Handler + withSpring">
        <SpringButton />
      </Section>

      <Section title="Pulse Ring" subtitle="GPS ping indicator — withRepeat">
        <PulseRing />
      </Section>

      <Section title="Slide-In Card" subtitle="Status alert — withSpring + withTiming">
        <SlideCard />
      </Section>

      <Section title="Color Interpolation" subtitle="Officer status badge">
        <StatusBadge />
      </Section>

      <Section title="Shake Feedback" subtitle="Wrong OTP / error state">
        <ShakeBox />
      </Section>
    </ScrollView>
  );
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <View className="gap-3">
      <View>
        <Text className="text-white font-bold text-lg">{title}</Text>
        <Text className="text-slate-500 text-xs">{subtitle}</Text>
      </View>
      {children}
    </View>
  );
}