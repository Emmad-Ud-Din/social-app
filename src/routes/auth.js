const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { checkLoginLimit, recordFailure, clearFailures } = require('../middleware/loginLimiter');
const validate= require('../middleware/validate');
const {z}= require ('zod');
const {NAME_MESSAGE}= require ('../schemas/common');


//schemas
const REQUIRED= 'email, display_name and password are required';

const signupSchema= z.object({
    email: z.string(REQUIRED).email('email is not valid'),
    display_name: z.string(REQUIRED).trim().min(1,NAME_MESSAGE).max(50,NAME_MESSAGE),
    password: z.string(REQUIRED).min(8,'password must be at least 8 characters'),
});

const LOGIN_REQUIRED = 'email and password are required';

const loginSchema = z.object({
    email: z.string(LOGIN_REQUIRED),
    password: z.string(LOGIN_REQUIRED),
});


//routes
router.post("/signup", validate(signupSchema),async (req, res) => {
    const { email, display_name, password } = req.body;

    try {
        const passwordHash = await bcrypt.hash(password, 10);

        const result = await pool.query(
            `INSERT INTO users (email, display_name, password_hash)
             VALUES ($1, $2, $3)
             RETURNING id, email, display_name, date_created`,
            [email, display_name, passwordHash]
        );
        res.status(201).json(result.rows[0]);

    } catch (err) {
        if (err.code === '23505') {
            return res.status(409).json({ error: 'email already registered' });
        }
        console.error(err);
        res.status(500).json({ error: 'Something went wrong' });
    }
});

router.post("/login", validate(loginSchema), checkLoginLimit, async (req, res) => {
    const { email, password } = req.body;

    try {
        const result = await pool.query(
            `SELECT id, password_hash FROM users WHERE email=$1`,
            [email]
        );
        const user = result.rows[0];

        if (!user) {
            recordFailure(req);
            return res.status(401).json({ error: "invalid email or password" });
        }

        const passOk = await bcrypt.compare(password, user.password_hash);

        if (!passOk) {
            recordFailure(req);
            return res.status(401).json({ error: "invalid email or password" });
        }

        clearFailures(req);

        const token = jwt.sign(
            { userId: user.id },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );
        res.status(200).json({ token: token });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong' });
    }


})

module.exports = router;
