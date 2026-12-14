const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true }, // e.g. 'CSK', 'RCB'
  name: { type: String, required: true },             // 'Chennai Super Kings'
  logo: { type: String, default: '' },
  color: { type: String, default: '#F9CD05' },
  initialPurse: { type: Number, default: 100.0 },     // In Crores (e.g., 100 Cr)
  maxSquadSize: { type: Number, default: 18 },
  maxOverseas: { type: Number, default: 6 },
});

module.exports = mongoose.model('Team', teamSchema);