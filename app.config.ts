import { defineAppConfig } from 'nuxt/app'

export default defineAppConfig({
  typescript: {
    typeCheck: true,
    shim: false
  },
  ui: {
    colors: {
      primary: 'brand',
      success: 'brand',
      secondary: 'purple',
      neutral: 'zinc'
    }
  }
})

