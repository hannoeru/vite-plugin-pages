import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import reactRoutes from '~admin-pages'
import routes from '~pages'

import App from './App.vue'
import './index.css'

console.log('vue:', routes)

console.log('react:', reactRoutes)

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

const app = createApp(App)

app.use(router)

app.mount('#app')
