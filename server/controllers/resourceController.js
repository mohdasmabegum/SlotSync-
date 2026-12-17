import * as resourceService from '../services/resourceService.js';

export async function getResources(req, res, next) {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const resources = await resourceService.listResources({ includeInactive });
    res.json(resources);
  } catch (err) { next(err); }
}

export async function getResource(req, res, next) {
  try {
    const resource = await resourceService.getResourceById(req.params.id);
    res.json(resource);
  } catch (err) { next(err); }
}

export async function createResource(req, res, next) {
  try {
    const resource = await resourceService.createResource(req.body);
    res.status(201).json(resource);
  } catch (err) { next(err); }
}

export async function updateResource(req, res, next) {
  try {
    const resource = await resourceService.updateResource(req.params.id, req.body);
    res.json(resource);
  } catch (err) { next(err); }
}

export async function deactivateResource(req, res, next) {
  try {
    const resource = await resourceService.deactivateResource(req.params.id);
    res.json(resource);
  } catch (err) { next(err); }
}

export async function reactivateResource(req, res, next) {
  try {
    const resource = await resourceService.reactivateResource(req.params.id);
    res.json(resource);
  } catch (err) { next(err); }
}
