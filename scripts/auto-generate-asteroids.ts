import { AsteroidSchema } from '../src/lib/components/Threlte/AsteroidSettings'
import { runAutoGenerator } from './lib/autoGenerate'

runAutoGenerator({
  name: 'asteroid',
  npmScript: 'auto-generate-asteroids',
  schema: AsteroidSchema,
  routeHash: '/asteroids',
  defaultOutputDir: 'public/generated/asteroid',
  textureExports: [],
})
