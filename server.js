require('dotenv').config();
const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']); // Forces Google DNS to resolve MongoDB SRV

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);

// Configure Socket.io
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    },
    pingTimeout: 60000,  // Wait 60s before considering client disconnected
    pingInterval: 25000  // Ping every 25s to keep connection alive
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});
const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secret_jwt_key_here';

// -------------------------------------------------------------
// 1. CONNECT TO MONGODB ATLAS (Using .env Credentials)
// -------------------------------------------------------------
const dbUser = encodeURIComponent((process.env.DB_USER || 'WHITE').trim());
const dbPassword = encodeURIComponent((process.env.DB_PASSWORD || 'WHITE08#').trim());
const clusterUrl = (process.env.CLUSTER_URL || 'cluster0.bxlez5n.mongodb.net').trim();

const MONGO_URI = `mongodb+srv://${dbUser}:${dbPassword}@${clusterUrl}/tournamentDB?retryWrites=true&w=majority`;

mongoose.connect(MONGO_URI)
    .then(() => console.log('🍃 Connected to MongoDB Atlas Cloud!'))
    .catch((err) => console.error('❌ MongoDB Connection Error:', err));

// Middlewares
app.use(cors());
app.use(express.json());

// -------------------------------------------------------------
// 2. MONGOOSE SCHEMAS & MODELS
// -------------------------------------------------------------
const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
});

const matchSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true },
    status: { type: String, required: true, default: 'Active' },
    createdAt: { type: Date, default: Date.now }
});
matchSchema.index({ userId: 1, createdAt: -1 });

matchSchema.set('toJSON', {
    virtuals: true,
    transform: (doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
    }
});

userSchema.set('toJSON', {
    virtuals: true,
    transform: (doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.password;
    }
});

const User = mongoose.model('User', userSchema);
const Match = mongoose.model('Match', matchSchema);

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Access denied. No token provided.' });

    try {
        const verified = jwt.verify(token, JWT_SECRET);
        req.user = verified;
        next();
    } catch (err) {
        res.status(403).json({ error: 'Invalid or expired token.' });
    }
};

// 2027 Auction Schemas
const player2027Schema = new mongoose.Schema({
    name: { type: String, required: true },
    status: { type: String, required: true }, // 'Retained', 'Released', 'Retired'
    movement: { type: String, default: 'Retained' },
    isOverseas: { type: Boolean, default: false },
    basePrice: { type: Number, default: 2.0 }, // Base Price in Cr
    soldPrice: { type: Number, default: 0 }
});

const purseSchema = new mongoose.Schema({
    spent: { type: Number, default: 0 },
    remaining: { type: Number, default: 0 },
    availableSlots: { type: Number, default: 0 },
    availableOverseasSlots: { type: Number, default: 0 }
});

const team2027Schema = new mongoose.Schema({
    name: { type: String, required: true, unique: true },
    shortName: { type: String, required: true },
    color: { type: String, default: '#004BA0' },
    venue: { type: String, default: 'India' },
    purse: purseSchema,
    players: [player2027Schema],
    lastUpdated: { type: Date, default: Date.now }
});

team2027Schema.set('toJSON', {
    virtuals: true,
    transform: (doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
    }
});

const Team2027 = mongoose.model('Team2027', team2027Schema);

// -------------------------------------------------------------
// 3. YOUR EXACT 2027 DATASET
// -------------------------------------------------------------
const TEAMS_PURSE_DATA = {
    "CSK": { spent: 101.95, remaining: 28.05, availableSlots: 6, availableOverseasSlots: 2, color: "#F9CD05", name: "Chennai Super Kings", venue: "M. A. Chidambaram Stadium, Chennai" },
    "DC": { spent: 90.5, remaining: 39.5, availableSlots: 9, availableOverseasSlots: 4, color: "#0078BC", name: "Delhi Capitals", venue: "Arun Jaitley Stadium, Delhi" },
    "GT": { spent: 121.25, remaining: 8.75, availableSlots: 3, availableOverseasSlots: 2, color: "#1C1C1C", name: "Gujarat Titans", venue: "Narendra Modi Stadium, Ahmedabad" },
    "KKR": { spent: 88.35, remaining: 41.65, availableSlots: 8, availableOverseasSlots: 3, color: "#3A225D", name: "Kolkata Knight Riders", venue: "Eden Gardens, Kolkata" },
    "LSG": { spent: 82.55, remaining: 47.45, availableSlots: 7, availableOverseasSlots: 3, color: "#0057E7", name: "Lucknow Super Giants", venue: "BRSABV Ekana Cricket Stadium, Lucknow" },
    "MI": { spent: 97.4, remaining: 32.6, availableSlots: 9, availableOverseasSlots: 2, color: "#004BA0", name: "Mumbai Indians", venue: "Wankhede Stadium, Mumbai" },
    "PBKS": { spent: 111.4, remaining: 18.6, availableSlots: 6, availableOverseasSlots: 2, color: "#DD1F2D", name: "Punjab Kings", venue: "PCA Stadium, Mohali" },
    "RR": { spent: 102.95, remaining: 27.05, availableSlots: 6, availableOverseasSlots: 3, color: "#EA1A85", name: "Rajasthan Royals", venue: "Sawai Mansingh Stadium, Jaipur" },
    "RCB": { spent: 115.85, remaining: 14.15, availableSlots: 5, availableOverseasSlots: 1, color: "#D4002A", name: "Royal Challengers Bengaluru", venue: "M. Chinnaswamy Stadium, Bengaluru" },
    "SRH": { spent: 89.85, remaining: 40.15, availableSlots: 7, availableOverseasSlots: 3, color: "#F26522", name: "Sunrisers Hyderabad", venue: "Rajiv Gandhi Intl. Cricket Stadium, Hyderabad" },
};

const rawCsvData = `Akeal Hosein,CSK,Retained,Retained,True
Anshul Kamboj,CSK,Retained,Retained,False
Ayush Mhatre,CSK,Retained,Retained,False
Dewald Brevis,CSK,Retained,Retained,True
Gurjapneet Singh,CSK,Retained,Retained,False
Jack Edwards,CSK,Retained,Traded in,True
Jamie Overton,CSK,Retained,Retained,True
Kartik Sharma,CSK,Retained,Retained,False
Liam Livingstone,CSK,Retained,Traded in,True
Mukesh Choudhary,CSK,Retained,Retained,False
Noor Ahmad,CSK,Retained,Retained,True
Rahul Chahar,CSK,Retained,Retained,False
Ramakrishna Ghosh,CSK,Retained,Retained,False
Ruturaj Gaikwad,CSK,Retained,Retained,False
Sanju Samson,CSK,Retained,Retained,False
Sarfaraz Khan,CSK,Retained,Retained,False
Shivam Dube,CSK,Retained,Retained,False
Shreyas Gopal,CSK,Retained,Retained,False
Urvil Patel,CSK,Retained,Retained,False
Akash Madhwal,CSK,Released,Released,False
Aman Khan,CSK,Released,Released,False
Dian Forrester,CSK,Released,Released,True
Kuldip Yadav,CSK,Released,Released,False
Macneil Noronha,CSK,Released,Released,False
Matt Henry,CSK,Released,Released,True
Matthew Short,CSK,Released,Released,True
MS Dhoni,CSK,Retired,Retired,False
Prashant Veer,CSK,Released,Released,False
Spencer Johnson,CSK,Released,Released,True
Zak Foulkes,CSK,Released,Released,True
Ashutosh Sharma,DC,Retained,Retained,False
Auqib Dar,DC,Retained,Retained,False
Axar Patel,DC,Retained,Retained,False
David Miller,DC,Retained,Retained,True
KL Rahul,DC,Retained,Retained,False
Kyle Jamieson,DC,Retained,Retained,True
Lungisani Ngidi,DC,Retained,Retained,True
Madhav Tiwari,DC,Retained,Retained,False
Mukesh Kumar,DC,Retained,Retained,False
Prithvi Shaw,DC,Retained,Retained,False
Rishabh Pant,DC,Retained,Traded in,False
Sameer Rizvi,DC,Retained,Retained,False
Tripurana Vijay,DC,Retained,Retained,False
Tristan Stubbs,DC,Retained,Retained,True
Vipraj Nigam,DC,Retained,Retained,False
Zeeshan Ansari,DC,Retained,Traded in,False
Abhishek Porel,DC,Released,Released,False
Ajay Mandal,DC,Released,Released,False
Dushmantha Chameera,DC,Released,Released,True
Karun Nair,DC,Released,Released,False
Mitchell Starc,DC,Released,Released,True
Nitish Rana,DC,Released,Released,False
Pathum Nissanka,DC,Released,Released,True
Rehan Ahmed,DC,Released,Released,True
Sahil Parakh,DC,Released,Released,False
Anuj Rawat,GT,Retained,Retained,False
Ashok Sharma,GT,Retained,Retained,False
Glenn Phillips,GT,Retained,Retained,True
Gurnoor Singh Brar,GT,Retained,Retained,False
Harshal Patel,GT,Retained,Traded in,False
Jason Holder,GT,Retained,Retained,True
Jayant Yadav,GT,Retained,Retained,False
Jos Buttler,GT,Retained,Retained,True
Kagiso Rabada,GT,Retained,Retained,True
Kumar Kushagra,GT,Retained,Retained,False
Manav Suthar,GT,Retained,Retained,False
Mohammad Siraj,GT,Retained,Retained,False
Mohd. Arshad Khan,GT,Retained,Retained,False
Nishant Sindhu,GT,Retained,Retained,False
Prasidh Krishna,GT,Retained,Retained,False
R. Sai Kishore,GT,Retained,Retained,False
Rahul Tewatia,GT,Retained,Retained,False
Rashid Khan,GT,Retained,Retained,True
Sai Sudharsan,GT,Retained,Retained,False
Shubman Gill,GT,Retained,Retained,False
Tom Banton,GT,Retained,Retained,True
Washington Sundar,GT,Retained,Retained,False
Connor Esterhuizen,GT,Released,Released,True
Ishant Sharma,GT,Released,Released,False
Kulwant Khejroliya,GT,Released,Released,False
Luke Wood,GT,Released,Released,True
Prithviraj Yarra,GT,Released,Released,False
Shahrukh Khan,GT,Released,Released,False
Angkrish Raghuvanshi,KKR,Retained,Retained,False
Anukul Roy,KKR,Retained,Retained,False
Cameron Green,KKR,Retained,Retained,True
Finn Allen,KKR,Retained,Retained,True
Harshit Rana,KKR,Retained,Retained,False
Kartik Tyagi,KKR,Retained,Retained,False
Manish Pandey,KKR,Retained,Retained,False
Prashant Solanki,KKR,Retained,Retained,False
Ramandeep Singh,KKR,Retained,Retained,False
Rinku Singh,KKR,Retained,Retained,False
Rovman Powell,KKR,Retained,Retained,True
Sarthak Ranjan,KKR,Retained,Retained,False
Saurabh Dubey,KKR,Retained,Retained,False
Sunil Narine,KKR,Retained,Retained,True
Tim Seifert,KKR,Retained,Retained,True
Vaibhav Arora,KKR,Retained,Retained,False
Varun Chakaravarthy,KKR,Retained,Retained,False
Ajinkya Rahane,KKR,Released,Released,False
Akash Deep,KKR,Released,Released,False
Blessing Muzarabani,KKR,Released,Released,True
Daksh Kamra,KKR,Released,Released,False
Luvnith Sisodia,KKR,Released,Released,False
Matheesha Pathirana,KKR,Released,Released,True
Mustafizur Rahman,KKR,Released,Released,True
Navdeep Saini,KKR,Released,Released,False
Rachin Ravindra,KKR,Released,Released,True
Rahul Tripathi,KKR,Released,Released,False
Tejasvi Singh,KKR,Released,Released,False
Umran Malik,KKR,Released,Released,False
Abdul Samad,LSG,Retained,Retained,False
Aiden Markram,LSG,Retained,Retained,True
Akash Singh,LSG,Retained,Retained,False
Akshat Raghuwanshi,LSG,Retained,Retained,False
Arjun Tendulkar,LSG,Retained,Retained,False
Arshin Kulkarni,LSG,Retained,Retained,False
Ayush Badoni,LSG,Retained,Retained,False
Digvesh Rathi,LSG,Retained,Retained,False
Josh Inglis,LSG,Retained,Retained,True
Kuldeep Yadav,LSG,Retained,Traded in,False
Mayank Yadav,LSG,Retained,Retained,False
Mitchell Marsh,LSG,Retained,Retained,True
Mohsin Khan,LSG,Retained,Retained,False
Mukul Choudhary,LSG,Retained,Retained,False
Nicholas Pooran,LSG,Retained,Retained,True
Prince Yadav,LSG,Retained,Retained,False
Sam Curran,LSG,Retained,Traded in,True
Shahbaz Ahmed,LSG,Retained,Retained,False
Anrich Nortje,LSG,Released,Released,True
Avesh Khan,LSG,Released,Released,False
George Linde,LSG,Released,Released,True
Himat Singh,LSG,Released,Released,False
Matthew Breetzke,LSG,Released,Released,True
Naman Tiwari,LSG,Released,Released,False
Wanindu Hasaranga,LSG,Released,Released,True
Arshdeep Singh,MI,Retained,Traded in,False
Ashwani Kumar,MI,Retained,Retained,False
Corbin Bosch,MI,Retained,Retained,True
Jasprit Bumrah,MI,Retained,Retained,False
Mitchell Santner,MI,Retained,Retained,True
Naman Dhir,MI,Retained,Retained,False
Quinton de Kock,MI,Retained,Retained,True
Raghu Sharma,MI,Retained,Retained,False
Raj Angad Bawa,MI,Retained,Retained,False
Rohit Sharma,MI,Retained,Retained,False
Ryan Rickelton,MI,Retained,Retained,True
Shardul Thakur,MI,Retained,Retained,False
Sherfane Rutherford,MI,Retained,Retained,True
Suryakumar Yadav,MI,Retained,Retained,False
Tilak Varma,MI,Retained,Retained,False
Will Jacks,MI,Retained,Retained,True
AM Ghazanfar,MI,Released,Released,True
Atharva Ankolekar,MI,Released,Released,False
Danish Malewar,MI,Released,Released,False
Deepak Chahar,MI,Released,Released,False
Keshav Maharaj,MI,Released,Released,True
Krish Bhagat,MI,Released,Released,False
Mahipal Lomror,MI,Released,Released,False
Mayank Markande,MI,Released,Released,False
Mayank Rawat,MI,Released,Released,False
Mohammad Izhar,MI,Released,Released,False
Robin Minz,MI,Released,Released,False
Ruchit Ahir,MI,Released,Released,False
Trent Boult,MI,Released,Released,True
Azmatullah Omarzai,PBKS,Retained,Retained,True
Ben Dwarshuis,PBKS,Retained,Retained,True
Cooper Connolly,PBKS,Retained,Retained,True
Hardik Pandya,PBKS,Retained,Traded in,False
Harnoor Pannu,PBKS,Retained,Retained,False
Harpreet Brar,PBKS,Retained,Retained,False
Marco Jansen,PBKS,Retained,Retained,True
Marcus Stoinis,PBKS,Retained,Retained,True
Musheer Khan,PBKS,Retained,Retained,False
Prabhsimran Singh,PBKS,Retained,Retained,False
Priyansh Arya,PBKS,Retained,Retained,False
Shashank Singh,PBKS,Retained,Retained,False
Shreyas Iyer,PBKS,Retained,Retained,False
Suryansh Shedge,PBKS,Retained,Retained,False
Vishnu Vinod,PBKS,Retained,Retained,False
Vyshak Vijaykumar,PBKS,Retained,Retained,False
Xavier Bartlett,PBKS,Retained,Retained,True
Yash Thakur,PBKS,Retained,Retained,False
Yuzvendra Chahal,PBKS,Retained,Retained,False
Lockie Ferguson,PBKS,Released,Released,True
Mitch Owen,PBKS,Released,Released,True
Nehal Wadhera,PBKS,Released,Released,False
Pravin Dubey,PBKS,Released,Released,False
Pyla Avinash,PBKS,Released,Released,False
Vishal Nishad,PBKS,Released,Released,False
Aman Rao Perala,RR,Retained,Retained,False
Brijesh Sharma,RR,Retained,Retained,False
Dasun Shanaka,RR,Retained,Retained,True
Dhruv Jurel,RR,Retained,Retained,False
Donovan Ferreira,RR,Retained,Retained,True
Jofra Archer,RR,Retained,Retained,True
Lhuan-dre Pretorius,RR,Retained,Retained,True
Manimaran Siddharth,RR,Retained,Traded in,False
Mohammed Shami,RR,Retained,Traded in,False
Nandre Burger,RR,Retained,Retained,True
Ravi Bishnoi,RR,Retained,Retained,False
Ravindra Jadeja,RR,Retained,Retained,False
Riyan Parag,RR,Retained,Retained,False
Sandeep Sharma,RR,Retained,Retained,False
Shubham Dubey,RR,Retained,Retained,False
Sushant Mishra,RR,Retained,Retained,False
Vaibhav Sooryavanshi,RR,Retained,Retained,False
Yash Raj Punja,RR,Retained,Retained,False
Yashasvi Jaiswal,RR,Retained,Retained,False
Adam Milne,RR,Released,Released,True
Emanjot Chahal,RR,Released,Released,False
Kuldeep Sen,RR,Released,Released,False
Kwena Maphaka,RR,Released,Released,True
Ravi Singh,RR,Released,Released,False
Shimron Hetmyer,RR,Released,Released,True
Tushar Deshpande,RR,Released,Released,False
Vignesh Puthur,RR,Released,Released,False
Yudhvir Charak,RR,Released,Released,False
Abhinandan Singh,RCB,Retained,Retained,False
Bhuvneshwar Kumar,RCB,Retained,Retained,False
Devdutt Padikkal,RCB,Retained,Retained,False
Jacob Duffy,RCB,Retained,Retained,True
Jitesh Sharma,RCB,Retained,Retained,False
Jordan Cox,RCB,Retained,Retained,True
Josh Hazlewood,RCB,Retained,Retained,True
Kanishk Chouhan,RCB,Retained,Retained,False
Krunal Pandya,RCB,Retained,Retained,False
Nuwan Thushara,RCB,Retained,Retained,True
Phil Salt,RCB,Retained,Retained,True
Rajat Patidar,RCB,Retained,Retained,False
Rasikh Dar,RCB,Retained,Retained,False
Romario Shepherd,RCB,Retained,Retained,True
Suyash Sharma,RCB,Retained,Retained,False
Tim David,RCB,Retained,Retained,True
Venkatesh Iyer,RCB,Retained,Retained,False
Vicky Ostwal,RCB,Retained,Retained,False
Virat Kohli,RCB,Retained,Retained,False
Yash Dayal,RCB,Retained,Retained,False
Jacob Bethell,RCB,Released,Released,True
Mangesh Yadav,RCB,Released,Released,False
Richard Gleeson,RCB,Released,Released,True
Satvik Deswal,RCB,Released,Released,False
Swapnil Singh,RCB,Released,Released,False
Vihaan Malhotra,RCB,Released,Released,False
Abhishek Sharma,SRH,Retained,Retained,False
Aniket Verma,SRH,Retained,Retained,False
Brydon Carse,SRH,Retained,Retained,True
Eshan Malinga,SRH,Retained,Retained,True
Harsh Dubey,SRH,Retained,Retained,False
Heinrich Klaasen,SRH,Retained,Retained,True
Ishan Kishan,SRH,Retained,Retained,False
Khaleel Ahmed,SRH,Retained,Traded in,False
Krains Fuletra,SRH,Retained,Retained,False
Nathan Ellis,SRH,Retained,Traded in,True
Nitish Kumar Reddy,SRH,Retained,Retained,False
Pat Cummins,SRH,Retained,Retained,True
Praful Hinge,SRH,Retained,Retained,False
Sakib Hussain,SRH,Retained,Retained,False
Salil Arora,SRH,Retained,Retained,False
Shivang Kumar,SRH,Retained,Retained,False
Smaran Ravichandran,SRH,Retained,Retained,False
T. Natarajan,SRH,Retained,Traded in,False
Amit Kumar,SRH,Released,Released,False
David Payne,SRH,Released,Released,True
Dilshan Madushanka,SRH,Released,Released,True
Gerald Coetzee,SRH,Released,Released,True
Jaydev Unadkat,SRH,Released,Released,False
Kamindu Mendis,SRH,Released,Released,True
Onkar Tarmale,SRH,Released,Released,False
R.S. Ambrish,SRH,Released,Released,False
Shivam Mavi,SRH,Released,Released,False
Travis Head,SRH,Released,Released,True`;

async function seed2027AuctionData() {
    console.log('⚡ Injecting official 2027 Retentions & Purse Data into MongoDB...');

    const teamsPlayersMap = {};
    const lines = rawCsvData.trim().split('\n');

    for (const line of lines) {
        const [name, teamCode, status, movement, isOverseasStr] = line.split(',');
        if (!teamCode || !name) continue;

        if (!teamsPlayersMap[teamCode]) {
            teamsPlayersMap[teamCode] = [];
        }

        teamsPlayersMap[teamCode].push({
            name: name.trim(),
            status: status.trim(),
            movement: movement.trim(),
            isOverseas: isOverseasStr.trim().toLowerCase() === 'true',
            basePrice: 2.0 // Standard Base price for auction
        });
    }

    for (const [code, info] of Object.entries(TEAMS_PURSE_DATA)) {
        await Team2027.findOneAndUpdate(
            { shortName: code },
            {
                name: info.name,
                shortName: code,
                color: info.color,
                venue: info.venue,
                purse: {
                    spent: info.spent,
                    remaining: info.remaining,
                    availableSlots: info.availableSlots,
                    availableOverseasSlots: info.availableOverseasSlots
                },
                players: teamsPlayersMap[code] || [],
                lastUpdated: new Date()
            },
            { upsert: true, new: true }
        );
        console.log(`✅ Stored ${code} (${info.name}) with ${teamsPlayersMap[code]?.length || 0} players & ₹${info.remaining} Cr purse.`);
    }

    console.log('🎉 2027 Auction & Retentions successfully stored in MongoDB Atlas!');
}

// -------------------------------------------------------------
// 4. REST API ROUTES (Existing routes preserved)
// -------------------------------------------------------------
app.post('/api/ipl/seed-2027', async (req, res) => {
    try {
        await seed2027AuctionData();
        res.json({ message: '2027 Auction & Retentions seeded into MongoDB successfully!' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/ipl/teams-2027', async (req, res) => {
    try {
        const teams = await Team2027.find({}, 'name shortName color venue purse').lean({ virtuals: true });
        res.json({ message: 'success', data: teams });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/ipl/teams-2027/:id', async (req, res) => {
    try {
        const team = await Team2027.findById(req.params.id).lean({ virtuals: true });
        if (!team) return res.status(404).json({ error: 'Team not found' });
        res.json({ message: 'success', data: team });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/auth/signup', async (req, res) => {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'All fields are required.' });

    try {
        const cleanEmail = email.toLowerCase().trim();
        const existingUser = await User.findOne({ email: cleanEmail });
        if (existingUser) return res.status(400).json({ error: 'Email already registered.' });

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = await User.create({ name, email: cleanEmail, password: hashedPassword });
        const token = jwt.sign({ id: newUser._id.toString(), email: cleanEmail }, JWT_SECRET, { expiresIn: '7d' });

        res.status(201).json({ message: 'User registered successfully', token, user: newUser });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error.' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

    try {
        const cleanEmail = email.toLowerCase().trim();
        const user = await User.findOne({ email: cleanEmail });
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(400).json({ error: 'Invalid email or password.' });
        }

        const token = jwt.sign({ id: user._id.toString(), email: cleanEmail }, JWT_SECRET, { expiresIn: '7d' });
        res.json({ message: 'Login successful', token, user });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error.' });
    }
});

app.post('/api/matches', authenticateToken, async (req, res) => {
    const { name, status } = req.body;
    if (!name || !status) return res.status(400).json({ error: 'Name and status are required.' });

    try {
        const newMatch = await Match.create({ userId: req.user.id, name, status });
        res.status(201).json({ message: 'Match created successfully', data: newMatch });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/matches', authenticateToken, async (req, res) => {
    try {
        const matches = await Match.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean({ virtuals: true });
        res.json({ message: 'success', data: matches });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/matches/:id', authenticateToken, async (req, res) => {
    try {
        const deletedMatch = await Match.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
        if (!deletedMatch) return res.status(404).json({ error: 'Match not found or unauthorized' });
        res.json({ message: 'Match deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// -------------------------------------------------------------
// 5. MULTIPLAYER AUCTION ENGINE (Socket.io)
// -------------------------------------------------------------
const rooms = {};

function getBidIncrement(currentBid) {
    if (currentBid < 1.0) return 0.10;
    if (currentBid < 5.0) return 0.20;
    return 0.50;
}

function generateRoomCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

io.on('connection', (socket) => {
    console.log(`🔌 Client connected: ${socket.id}`);

    // Create Room
    socket.on('create_room', async ({ userName }) => {
        try {
            const roomCode = generateRoomCode();
            const teamsFromDb = await Team2027.find();

            const teamsState = {};
            teamsFromDb.forEach(t => {
                teamsState[t.shortName] = {
                    teamId: t.shortName,
                    teamName: t.name,
                    color: t.color,
                    purse: t.purse.remaining,
                    availableSlots: t.purse.availableSlots,
                    availableOverseasSlots: t.purse.availableOverseasSlots,
                    squad: t.players.filter(p => p.status === 'Retained'), // Keep Retained Safe!
                    isBot: true,
                    userId: null,
                    userName: 'AI Bot'
                };
            });

            rooms[roomCode] = {
                code: roomCode,
                hostId: socket.id,
                players: [{ socketId: socket.id, name: userName, teamId: null }],
                teams: teamsState,
                status: 'LOBBY',
                auctionPool: [],
                currentPlayerIndex: 0,
                currentBid: 0,
                currentHighestTeam: null,
                timer: 10,
                timerInterval: null,
                unsoldPlayers: [],
                soldPlayers: []
            };

            socket.join(roomCode);
            socket.emit('room_created', { roomCode, room: rooms[roomCode] });
            console.log(`🏟️ Room created: ${roomCode} by ${userName}`);
        } catch (e) {
            socket.emit('error', 'Failed to create room: ' + e.message);
        }
    });

    // Join Room
    socket.on('join_room', ({ roomCode, userName }) => {
        const room = rooms[roomCode];
        if (!room) return socket.emit('error', 'Room not found.');
        if (room.status !== 'LOBBY') return socket.emit('error', 'Auction already in progress.');

        room.players.push({ socketId: socket.id, name: userName, teamId: null });
        socket.join(roomCode);
        io.to(roomCode).emit('room_updated', room);
    });

    // Select Team or Random
    socket.on('select_team', ({ roomCode, teamId }) => {
        const room = rooms[roomCode];
        if (!room) return;

        const player = room.players.find(p => p.socketId === socket.id);
        if (!player) return;

        if (player.teamId && room.teams[player.teamId]) {
            room.teams[player.teamId].isBot = true;
            room.teams[player.teamId].userId = null;
            room.teams[player.teamId].userName = 'AI Bot';
        }

        let assignedTeamId = teamId;
        if (teamId === 'RANDOM') {
            const availableTeams = Object.keys(room.teams).filter(k => room.teams[k].isBot);
            if (availableTeams.length > 0) {
                assignedTeamId = availableTeams[Math.floor(Math.random() * availableTeams.length)];
            }
        }

        if (assignedTeamId && room.teams[assignedTeamId] && room.teams[assignedTeamId].isBot) {
            player.teamId = assignedTeamId;
            room.teams[assignedTeamId].isBot = false;
            room.teams[assignedTeamId].userId = socket.id;
            room.teams[assignedTeamId].userName = player.name;
        }

        io.to(roomCode).emit('room_updated', room);
    });

    // Start Auction
    socket.on('start_auction', async ({ roomCode }) => {
        const room = rooms[roomCode];
        if (!room || room.hostId !== socket.id) return;

        // Auto-assign remaining human players without teams
        room.players.forEach(p => {
            if (!p.teamId) {
                const available = Object.keys(room.teams).filter(k => room.teams[k].isBot);
                if (available.length > 0) {
                    const pick = available[Math.floor(Math.random() * available.length)];
                    p.teamId = pick;
                    room.teams[pick].isBot = false;
                    room.teams[pick].userId = p.socketId;
                    room.teams[pick].userName = p.name;
                }
            }
        });

        // Pull ONLY Released players across ALL teams from your 2027 dataset
        const teams = await Team2027.find();
        const releasedPool = [];

        teams.forEach(t => {
            t.players.forEach(p => {
                if (p.status === 'Released') {
                    releasedPool.push({
                        name: p.name,
                        isOverseas: p.isOverseas,
                        basePrice: p.basePrice || 2.0,
                        previousTeam: t.shortName
                    });
                }
            });
        });

        // Shuffle player pool for unpredictable auction order
        room.auctionPool = releasedPool.sort(() => Math.random() - 0.5);
        room.status = 'AUCTION';
        room.currentPlayerIndex = 0;

        io.to(roomCode).emit('auction_started', room);
        startPlayerAuction(roomCode);
    });

    // Place Bid
    socket.on('place_bid', ({ roomCode }) => {
        handleBid(roomCode, socket.id);
    });

    socket.on('disconnect', () => {
        for (const code in rooms) {
            const room = rooms[code];
            const p = room.players.find(pl => pl.socketId === socket.id);
            if (p) {
                if (p.teamId && room.teams[p.teamId]) {
                    room.teams[p.teamId].isBot = true;
                }
                io.to(code).emit('room_updated', room);
            }
        }
    });
});

function startPlayerAuction(roomCode) {
    const room = rooms[roomCode];
    if (!room) return;

    if (room.currentPlayerIndex >= room.auctionPool.length) {
        return endAuction(roomCode);
    }

    const player = room.auctionPool[room.currentPlayerIndex];
    room.currentBid = player.basePrice;
    room.currentHighestTeam = null;
    room.timer = 10;

    io.to(roomCode).emit('new_player_round', {
        player,
        currentBid: room.currentBid,
        highestTeam: null,
        timer: room.timer,
        nextIncrement: getBidIncrement(room.currentBid)
    });

    clearInterval(room.timerInterval);
    room.timerInterval = setInterval(() => {
        room.timer--;
        io.to(roomCode).emit('timer_tick', { timer: room.timer });

        // Bot checks during countdown
        if (room.timer === 7 || room.timer === 4 || room.timer === 2) {
            triggerBotBid(roomCode);
        }

        if (room.timer <= 0) {
            clearInterval(room.timerInterval);
            resolvePlayerOutcome(roomCode);
        }
    }, 1000);
}

function handleBid(roomCode, socketId, isBot = false, botTeamId = null) {
    const room = rooms[roomCode];
    if (!room || room.status !== 'AUCTION') return;

    let teamId = isBot ? botTeamId : room.players.find(p => p.socketId === socketId)?.teamId;
    if (!teamId || room.currentHighestTeam === teamId) return;

    const team = room.teams[teamId];
    const nextIncrement = getBidIncrement(room.currentBid);
    const nextBid = parseFloat((room.currentHighestTeam ? room.currentBid + nextIncrement : room.currentBid).toFixed(2));

    // Slots and purse checks
    if (team.availableSlots <= 0) {
        if (!isBot) io.to(socketId).emit('bid_rejected', 'Squad is already full!');
        return;
    }

    const reserveFund = Math.max(0, (team.availableSlots - 1) * 0.50);
    if (team.purse - nextBid < reserveFund) {
        if (!isBot) io.to(socketId).emit('bid_rejected', 'Insufficient purse balance or reserve!');
        return;
    }

    const currentPlayer = room.auctionPool[room.currentPlayerIndex];
    if (currentPlayer.isOverseas && team.availableOverseasSlots <= 0) {
        if (!isBot) io.to(socketId).emit('bid_rejected', 'No overseas slots available!');
        return;
    }

    // Bid accepted!
    room.currentBid = nextBid;
    room.currentHighestTeam = teamId;
    room.timer = 10;

    io.to(roomCode).emit('bid_placed', {
        highestTeam: teamId,
        teamName: team.teamName,
        currentBid: room.currentBid,
        nextIncrement: getBidIncrement(room.currentBid),
        timer: room.timer
    });
}

function triggerBotBid(roomCode) {
    const room = rooms[roomCode];
    if (!room) return;

    const currentPlayer = room.auctionPool[room.currentPlayerIndex];
    const botTeams = Object.keys(room.teams).filter(id => room.teams[id].isBot && id !== room.currentHighestTeam);
    if (botTeams.length === 0) return;

    const randomBotId = botTeams[Math.floor(Math.random() * botTeams.length)];
    const bot = room.teams[randomBotId];

    if (bot.availableSlots <= 0) return;
    if (currentPlayer.isOverseas && bot.availableOverseasSlots <= 0) return;

    const maxWilling = currentPlayer.basePrice * (currentPlayer.isOverseas ? 3.0 : 2.5);
    if (room.currentBid < maxWilling && Math.random() < 0.45) {
        handleBid(roomCode, null, true, randomBotId);
    }
}

function resolvePlayerOutcome(roomCode) {
    const room = rooms[roomCode];
    if (!room) return;

    const player = room.auctionPool[room.currentPlayerIndex];

    if (room.currentHighestTeam) {
        const winningTeam = room.teams[room.currentHighestTeam];
        winningTeam.purse = parseFloat((winningTeam.purse - room.currentBid).toFixed(2));
        winningTeam.availableSlots--;
        if (player.isOverseas) winningTeam.availableOverseasSlots--;

        winningTeam.squad.push({
            name: player.name,
            isOverseas: player.isOverseas,
            soldPrice: room.currentBid
        });

        room.soldPlayers.push({
            player,
            teamId: room.currentHighestTeam,
            soldPrice: room.currentBid
        });

        io.to(roomCode).emit('player_sold', {
            player,
            teamId: room.currentHighestTeam,
            teamName: winningTeam.teamName,
            soldPrice: room.currentBid,
            remainingPurse: winningTeam.purse
        });
    } else {
        room.unsoldPlayers.push(player);
        io.to(roomCode).emit('player_unsold', { player });
    }

    setTimeout(() => {
        room.currentPlayerIndex++;
        startPlayerAuction(roomCode);
    }, 3500);
}

function endAuction(roomCode) {
    const room = rooms[roomCode];
    if (!room) return;

    room.status = 'ENDED';
    clearInterval(room.timerInterval);

    io.to(roomCode).emit('auction_ended', {
        teams: room.teams,
        soldPlayers: room.soldPlayers,
        unsoldPlayers: room.unsoldPlayers
    });
}

// -------------------------------------------------------------
// 6. START SERVER
// -------------------------------------------------------------
server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Tournament & Live Auction Server running on port ${PORT}`);
});