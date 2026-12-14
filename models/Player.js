const mongoose = require('mongoose');

const playerSchema = new mongoose.Schema({
  name: { type: String, required: true },
  role: { 
    type: String, 
    enum: ['Batsman', 'Bowler', 'All-Rounder', 'Wicketkeeper'], 
    required: true 
  },
  country: { type: String, default: 'India' },
  isOverseas: { type: Boolean, default: false },
  basePrice: { type: Number, required: true }, // In Crores (e.g. 2.0 = ₹2 Cr)
  status: { 
    type: String, 
    enum: ['retained', 'released', 'sold', 'unsold'], 
    default: 'released' 
  },
  currentTeam: { type: String, default: null }, // e.g. 'CSK', 'RCB'
  soldPrice: { type: Number, default: 0 },
  image: { type: String, default: '' },
  stats: {
    matches: { type: Number, default: 0 },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
  }
});

module.exports = mongoose.model('Player', playerSchema);