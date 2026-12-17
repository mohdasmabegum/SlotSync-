import express from 'express';
import Resource from '../models/Resource';

const router = express.Router();

// GET /api/resources - List all active resources
router.get('/', async (_req, res) => {
  try {
    const resources = await Resource.find({ is_active: true }).sort({ name: 1 });
    res.json(resources);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/resources - Create a new resource
router.post('/', async (req, res) => {
  try {
    const resource = new Resource(req.body);
    await resource.save();
    res.status(201).json(resource);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// GET /api/resources/:id - Get a single resource
router.get('/:id', async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return res.status(404).json({ error: 'Resource not found' });
    }
    res.json(resource);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;