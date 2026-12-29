import antfu from '@antfu/eslint-config'

export default antfu(
  {},
  {
    files: ['examples/**/*.?([cm])[jt]s?(x)', 'examples/**/*.vue'],
    rules: {
      'eslint-comments/require-description': 'error',
      'no-console': 'off',
      'vue/comment-directive': 'off',
    },
  },
)
