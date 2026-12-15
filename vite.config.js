import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {resolve} from 'node:path';
export default defineConfig({
  base:'/caproute/',
  plugins:[react()],
  build:{target:'es2022',rollupOptions:{input:{road:resolve('index.html'),transit:resolve('tcl/index.html')}}}
});
