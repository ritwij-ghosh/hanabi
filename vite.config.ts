import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  publicDir: false,
  build: {
    rolldownOptions: {
      output: {
        // Keep the map and framework cacheable across changes to the show.
        codeSplitting: {
          groups: [
            { name: 'map', test: /midtown\/map\.json$/ },
            { name: 'react', test: /node_modules\/(react|react-dom|scheduler)\// },
          ],
        },
      },
    },
  },
})
