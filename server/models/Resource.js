import mongoose from 'mongoose';

const resourceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  type: {
    type: String,
    required: true,
    enum: ['meeting_room', 'lab', 'workspace', 'equipment', 'other'],
    message: 'Invalid resource type'
  },
  capacity: {
    type: Number,
    required: true,
    min: 1,
    validate: {
      validator: function(v) {
        return v > 0;
      },
      message: 'Capacity must be greater than 0'
    }
  },
  description: {
    type: String,
    trim: true
  },
  is_active: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Index for quick resource lookup
resourceSchema.index({ name: 1, type: 1 }, { unique: true });

const Resource = mongoose.model('Resource', resourceSchema);

export default Resource;