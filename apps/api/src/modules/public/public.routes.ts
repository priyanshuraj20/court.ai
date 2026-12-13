import { Router } from 'express';
import {
  getPublicCaseDetailHandler,
  listPublicCourtsHandler,
  searchPublicCasesHandler,
} from './public.controller.js';

export const publicRouter = Router();

publicRouter.get('/courts', listPublicCourtsHandler);
publicRouter.get('/cases', searchPublicCasesHandler);
publicRouter.get('/cases/:id', getPublicCaseDetailHandler);
