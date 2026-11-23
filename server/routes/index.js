import { Router } from 'express';
import { health } from '../controllers/health.js';
import { validate, noInput } from '../middleware/validate.js';

export function apiRoutes(config) {
  const router = Router();
  router.get('/health', validate(noInput), health(config));
  return router;
}
