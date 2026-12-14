require('dotenv').config();
const mongoose = require('mongoose');
const Team = require('./models/Team');
const Player = require('./models/Player');

const teamsData = [
  { id: 'CSK', name: 'Chennai Super Kings', color: '#F9CD05', initialPurse: 100.0 },
  { id: 'RCB', name: 'Royal Challengers Bengaluru', color: '#D5152C', initialPurse: 100.0 },
  { id: 'MI',  name: 'Mumbai Indians', color: '#004B8C', initialPurse: 100.0 },
  { id: 'KKR', name: 'Kolkata Knight Riders', color: '#3A225D', initialPurse: 100.0 },
  { id: 'SRH', name: 'Sunrisers Hyderabad', color: '#F26522', initialPurse: 100.0 },
  { id: 'DC',  name: 'Delhi Capitals', color: '#0078BC', initialPurse: 100.0 },
  { id: 'RR',  name: 'Rajasthan Royals', color: '#EA1A85', initialPurse: 100.0 },
  { id: 'PBKS', name: 'Punjab Kings', color: '#ED1B24', initialPurse: 100.0 },
  { id: 'LSG', name: 'Lucknow Super Giants', color: '#0057E7', initialPurse: 100.0 },
  { id: 'GT',  name: 'Gujarat Titans', color: '#1B2133', initialPurse: 100.0 }
];

const playersData = [
  // Retained Players (Will NOT appear in live auction)
  { name: 'Ruturaj Gaikwad', role: 'Batsman', isOverseas: false, basePrice: 18.0, status: 'retained', currentTeam: 'CSK' },
  { name: 'Virat Kohli', role: 'Batsman', isOverseas: false, basePrice: 21.0, status: 'retained', currentTeam: 'RCB' },
  { name: 'Jasprit Bumrah', role: 'Bowler', isOverseas: false, basePrice: 18.0, status: 'retained', currentTeam: 'MI' },
  { name: 'Rohit Sharma', role: 'Batsman', isOverseas: false, basePrice: 16.3, status: 'retained', currentTeam: 'MI' },
  { name: 'Rinku Singh', role: 'Batsman', isOverseas: false, basePrice: 13.0, status: 'retained', currentTeam: 'KKR' },
  { name: 'Heinrich Klaasen', role: 'Wicketkeeper', isOverseas: true, basePrice: 23.0, status: 'retained', currentTeam: 'SRH' },
  { name: 'Sanju Samson', role: 'Wicketkeeper', isOverseas: false, basePrice: 18.0, status: 'retained', currentTeam: 'RR' },
  { name: 'Rashid Khan', role: 'Bowler', isOverseas: true, basePrice: 18.0, status: 'retained', currentTeam: 'GT' },

  // Released / Auction Pool Players (These GO TO AUCTION)
  { name: 'Rishabh Pant', role: 'Wicketkeeper', country: 'India', isOverseas: false, basePrice: 2.0 },
  { name: 'Shreyas Iyer', role: 'Batsman', country: 'India', isOverseas: false, basePrice: 2.0 },
  { name: 'KL Rahul', role: 'Wicketkeeper', country: 'India', isOverseas: false, basePrice: 2.0 },
  { name: 'Mitchell Starc', role: 'Bowler', country: 'Australia', isOverseas: true, basePrice: 2.0 },
  { name: 'Jos Buttler', role: 'Wicketkeeper', country: 'England', isOverseas: true, basePrice: 2.0 },
  { name: 'Arshdeep Singh', role: 'Bowler', country: 'India', isOverseas: false, basePrice: 2.0 },
  { name: 'Yuzvendra Chahal', role: 'Bowler', country: 'India', isOverseas: false, basePrice: 2.0 },
  { name: 'Glenn Maxwell', role: 'All-Rounder', country: 'Australia', isOverseas: true, basePrice: 2.0 },
  { name: 'Marcus Stoinis', role: 'All-Rounder', country: 'Australia', isOverseas: true, basePrice: 2.0 },
  { name: 'Kagiso Rabada', role: 'Bowler', country: 'South Africa', isOverseas: true, basePrice: 2.0 },
  { name: 'David Miller', role: 'Batsman', country: 'South Africa', isOverseas: true, basePrice: 1.5 },
  { name: 'Mohammed Siraj', role: 'Bowler', country: 'India', isOverseas: false, basePrice: 2.0 },
  { name: 'Washington Sundar', role: 'All-Rounder', country: 'India', isOverseas: false, basePrice: 1.0 },
  { name: 'Venkatesh Iyer', role: 'All-Rounder', country: 'India', isOverseas: false, basePrice: 2.0 },
  { name: 'Devon Conway', role: 'Batsman', country: 'New Zealand', isOverseas: true, basePrice: 2.0 }
];

async function seed() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    await Team.deleteMany({});
    await Player.deleteMany({});

    await Team.insertMany(teamsData);
    await Player.insertMany(playersData);

    console.log('Database seeded successfully with Teams and Players!');
    process.exit(0);
  } catch (err) {
    console.error('Seeding error:', err);
    process.exit(1);
  }
}

seed();