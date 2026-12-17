export const RESOURCE_TYPES = ['meeting_room', 'lab', 'workspace', 'equipment', 'other'];

export const RESOURCE_TYPE_LABELS = {
  meeting_room: 'Meeting Room',
  lab: 'Lab',
  workspace: 'Workspace',
  equipment: 'Equipment',
  other: 'Other'
};

export const STATUS_COLORS = {
  pending:   { bg: '#fef3c7', text: '#92400e', border: '#f59e0b' },
  confirmed: { bg: '#d1fae5', text: '#065f46', border: '#10b981' },
  cancelled: { bg: '#fee2e2', text: '#991b1b', border: '#ef4444' }
};

export const TYPE_ICONS = {
  meeting_room: '🏢',
  lab: '🔬',
  workspace: '💼',
  equipment: '🔧',
  other: '📦'
};
