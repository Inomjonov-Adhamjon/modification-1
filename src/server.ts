import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
mongoose.connect(process.env.MONGO_URL as string, {})
    .then(data => {
        console.log('mongodb connection succeed');
        const PORT = process.env.PORT ?? 3004;
    })
    .catch(err => console.log('error on connection on mongodb:', err));