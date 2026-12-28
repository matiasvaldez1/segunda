process.env.EXPO_PUBLIC_AGENDA = 'fixture';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (fn) => fn() }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const transition = new Proxy({}, { get: () => () => transition });
  return {
    __esModule: true,
    default: { View },
    FadeIn: transition,
    FadeOut: transition,
    SlideInDown: transition,
    ReduceMotion: {},
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => true,
    useSharedValue: () => ({ get: () => 0, set: () => undefined }),
    withTiming: (value) => value,
  };
});
jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native');
  const gesture = new Proxy({}, { get: () => () => gesture });
  return { Gesture: { Pan: () => gesture }, GestureDetector: View, GestureHandlerRootView: View };
});
jest.mock('@/components/keyboard', () => jest.requireActual('@/components/keyboard.web'));
jest.mock('@/components/venue-map', () => ({ VenueMap: () => null }));
