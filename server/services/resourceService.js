import Resource from '../models/Resource.js';

export async function listResources({ includeInactive = false } = {}) {
  const filter = includeInactive ? {} : { is_active: true };
  return Resource.find(filter).sort({ name: 1 });
}

export async function getResourceById(id) {
  const resource = await Resource.findById(id);
  if (!resource) throw Object.assign(new Error('Resource not found'), { status: 404 });
  return resource;
}

export async function createResource(data) {
  const resource = new Resource(data);
  await resource.save();
  return resource;
}

export async function updateResource(id, data) {
  const resource = await Resource.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  if (!resource) throw Object.assign(new Error('Resource not found'), { status: 404 });
  return resource;
}

export async function deactivateResource(id) {
  const resource = await Resource.findByIdAndUpdate(id, { is_active: false }, { new: true });
  if (!resource) throw Object.assign(new Error('Resource not found'), { status: 404 });
  return resource;
}

export async function reactivateResource(id) {
  const resource = await Resource.findByIdAndUpdate(id, { is_active: true }, { new: true });
  if (!resource) throw Object.assign(new Error('Resource not found'), { status: 404 });
  return resource;
}
