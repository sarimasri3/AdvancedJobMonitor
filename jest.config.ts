// jest.config.js
export default {
  /** ts-jest preset that transpiles TS *and* enables ESM */
  preset: 'ts-jest/presets/default-esm',

  testEnvironment: 'node',
  testTimeout: 10_000,

  /** Tell Jest every .ts file is ESM so import/export syntax is fine */
  extensionsToTreatAsEsm: ['.ts'],

  /** Fix relative-path imports ending in .js in compiled output */
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },

  collectCoverage: true,
};
