// app.js
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const path = require('path');

const app = express();

// --- CONFIGURATION ---
const PORT = 3000;
const MONGO_URI = 'mongodb://127.0.0.1:27017/playandplate_v2'; // New DB name to avoid conflicts

// --- 1. ROBUST DATABASE CONNECTION ---
const connectDB = async () => {
    try {
        await mongoose.connect(MONGO_URI);
        console.log("✅ MONGODB CONNECTED SUCCESSFULLY");
    } catch (err) {
        console.error("❌ MONGODB CONNECTION FAILED");
        console.error("👉 Is your MongoDB Server running? (Task Manager > Services > MongoDB)");
        console.error("Error Details:", err.message);
        // Don't crash, just warn
    }
};
connectDB();

// --- 2. MIDDLEWARE ---
app.set('view engine', 'ejs');
app.use(express.static(path.join(__dirname, 'public'))); // Serve CSS/Images
app.use(express.urlencoded({ extended: true })); // Parse form data
app.use(express.json());

// Session (Login Memory)
app.use(session({
    secret: 'super_secret_neon_key',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 24 } // 24 hours
}));

// Global Variables for EJS (So 'user' is available everywhere)
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    res.locals.path = req.path; // For active navbar highlighting
    next();
});

// --- 3. SITE DATA (Hardcoded for reliability) ---
const GAMES = [
    { id: 1, name: "Table Tennis", price: "₹200/hr", img: "/images/table-tennis.jpg", desc: "Professional tables for fast-paced action." },
    { id: 2, name: "Billiards", price: "₹300/hr", img: "/images/billiards.jpg", desc: "Classic 8-ball and 9-ball pool." },
    { id: 3, name: "Foosball", price: "₹150/hr", img: "/images/foosball.jpg", desc: "Intense 2v2 table soccer matches." },
    { id: 4, name: "Air Hockey", price: "₹250/hr", img: "/images/air-hockey.jpg", desc: "Arcade-style fun with electronic scoring." }
];

// --- 4. MODELS ---
const UserSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, unique: true, required: true },
    password: { type: String, required: true }
});
const User = mongoose.model('User', UserSchema);

const BookingSchema = new mongoose.Schema({
    userId: String, // Link booking to user
    userName: String,
    game: String,
    date: String,
    people: Number,
    status: { type: String, default: 'Confirmed' }
});
const Booking = mongoose.model('Booking', BookingSchema);

// --- 5. ROUTES ---

// GET: Home
app.get('/', (req, res) => {
    res.render('index', { games: GAMES.slice(0, 3) }); // Show top 3 games
});

// GET: Games Listing
app.get('/games', (req, res) => {
    res.render('games', { games: GAMES });
});

// GET: Pricing
app.get('/pricing', (req, res) => {
    res.render('pricing', { games: GAMES });
});

// GET: Booking Page
app.get('/book', async (req, res) => {
    // Fetch recent bookings to show activity
    const recentBookings = await Booking.find().sort({ _id: -1 }).limit(5);
    res.render('book', { games: GAMES, recentBookings });
});

// POST: Create Booking
app.post('/book', async (req, res) => {
    if (!req.session.user) return res.redirect('/login');
    
    try {
        await Booking.create({
            userId: req.session.user._id,
            userName: req.session.user.name,
            game: req.body.game,
            date: req.body.date,
            people: req.body.people
        });
        res.redirect('/profile'); // Go to profile to see booking
    } catch (err) {
        console.error(err);
        res.send("Booking Failed. Try again.");
    }
});

// AUTH ROUTES
app.get('/login', (req, res) => res.render('login', { error: null }));

app.post('/login', async (req, res) => {
    try {
        const user = await User.findOne({ email: req.body.email, password: req.body.password });
        if (user) {
            req.session.user = user;
            res.redirect('/');
        } else {
            res.render('login', { error: "Invalid Credentials" });
        }
    } catch (err) { res.send("Login Error"); }
});

app.get('/signup', (req, res) => res.render('signup', { error: null }));

app.post('/signup', async (req, res) => {
    try {
        await User.create(req.body);
        res.redirect('/login');
    } catch (err) {
        res.render('signup', { error: "Email already exists!" });
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy(() => res.redirect('/'));
});

// PROFILE ROUTES (CRUD)
app.get('/profile', async (req, res) => {
    if (!req.session.user) return res.redirect('/login');
    
    // Get user's personal bookings
    const myBookings = await Booking.find({ userId: req.session.user._id });
    res.render('profile', { user: req.session.user, bookings: myBookings });
});

app.post('/profile/update', async (req, res) => {
    if (!req.session.user) return res.redirect('/login');
    await User.findByIdAndUpdate(req.session.user._id, req.body);
    
    // Refresh session data
    req.session.user.name = req.body.name;
    req.session.user.email = req.body.email;
    res.redirect('/profile');
});

app.post('/profile/delete', async (req, res) => {
    if (!req.session.user) return res.redirect('/login');
    await User.findByIdAndDelete(req.session.user._id);
    await Booking.deleteMany({ userId: req.session.user._id }); // Cleanup bookings
    req.session.destroy();
    res.redirect('/');
});

// START SERVER
app.listen(PORT, () => {
    console.log(`🚀 SERVER RUNNING: http://localhost:${PORT}`);
});