// Runs before every test file.

// AsyncStorage is a native module. Its package ships an in-memory mock for
// Jest, so cache tests run without a device.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
