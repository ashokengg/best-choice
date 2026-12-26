/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>'],
  testMatch: ['<rootDir>/**/*.test.(ts|tsx|js|jsx)'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
    '^cheerio/lib/utils$': '<rootDir>/node_modules/cheerio/dist/commonjs/utils.js',
    '^next/navigation$': '<rootDir>/__mocks__/nextNavigationMock.tsx',
    '^next/link$': '<rootDir>/__mocks__/nextLinkMock.tsx',
    '^next/image$': '<rootDir>/__mocks__/nextImageMock.tsx',
    '^bson$': '<rootDir>/node_modules/bson/lib/bson.cjs',
    '^@mui/icons-material$': '<rootDir>/__mocks__/muiIconsBarrelMock.tsx',
    '^@mui/icons-material/([A-Za-z0-9]+)$': '<rootDir>/__mocks__/muiIconMock.tsx',
    '^framer-motion$': '<rootDir>/__mocks__/framerMotionMock.tsx',
    '^next/font/google$': '<rootDir>/__mocks__/nextFontGoogleMock.js',
    '\\.(css|scss|sass|less)$': 'identity-obj-proxy',
    '\\.(jpg|jpeg|png|gif|svg|webp)$': '<rootDir>/__mocks__/fileMock.js',
  },
  transform: {
    '^.+\\.(js|jsx|ts|tsx)$': [
      'babel-jest',
      {
        presets: [
          ['@babel/preset-env', { targets: { node: 'current' } }],
          ['@babel/preset-react', { runtime: 'automatic' }],
          '@babel/preset-typescript',
        ],
      },
    ],
  },
  transformIgnorePatterns: [
    '/node_modules/(?!(next|@mui|@emotion|framer-motion|qrcode\\.react|cheerio|enzyme|@belzile|bson|mongodb)/)',
  ],
  collectCoverageFrom: [
    'app/**/*.{ts,tsx,js,jsx}',
    'lib/**/*.{ts,tsx}',
    'models/**/*.{ts,tsx}',
    '!app/**/*.module.css',
    '!**/*.test.{ts,tsx,js,jsx}',
    '!**/__mocks__/**',
  ],
  clearMocks: true,
  resetMocks: false,
  restoreMocks: true,
};
