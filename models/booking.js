const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
    customerName: String,
    people: Number,
    game: String,
    date: String,
    contact: String
});

module.exports = mongoose.model('Booking', bookingSchema);