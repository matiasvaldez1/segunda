import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Storage } from './persistence';

export const appStorage: Storage = AsyncStorage;
