import Joi from 'joi';
import { RESOURCE_TYPES } from '../config/constants.js';

const bookingSchema = Joi.object({
  resourceId: Joi.string().hex().length(24).required(),
  userName: Joi.string().trim().min(1).max(100).required(),
  start: Joi.string().isoDate().required(),
  end: Joi.string().isoDate().required()
});

const resourceSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100).required(),
  type: Joi.string().valid(...RESOURCE_TYPES).required(),
  capacity: Joi.number().integer().min(1).required(),
  description: Joi.string().trim().max(500).allow('').optional(),
  is_active: Joi.boolean().optional()
});

function validate(schema) {
  return (req, res, next) => {
    const { error } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.details.map(d => d.message)
      });
    }
    next();
  };
}

export const validateBooking = validate(bookingSchema);
export const validateResource = validate(resourceSchema);
