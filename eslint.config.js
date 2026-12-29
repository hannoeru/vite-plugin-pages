import antfu from '@antfu/eslint-config'

export default antfu(
  {},
  {
    // Example apps print generated routes and server status while developing.
    files: ['examples/**'],
    linterOptions: {
      noInlineConfig: true,
    },
    rules: {
      'no-console': 'off',
    },
  },
)
