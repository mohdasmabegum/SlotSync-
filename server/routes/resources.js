import express from 'express';
import { validateResource } from '../middleware/validate.js';
import {
  getResources,
  getResource,
  createResource,
  updateResource,
  deactivateResource,
  reactivateResource
} from '../controllers/resourceController.js';

const router = express.Router();

router.get('/',                getResources);
router.post('/',               validateResource, createResource);
router.get('/:id',             getResource);
router.put('/:id',             validateResource, updateResource);
router.put('/:id/reactivate',  reactivateResource);
router.delete('/:id',          deactivateResource);

export default router;
