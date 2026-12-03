const request = require('supertest');
const pool = require('../src/db');
const app = require('../src/app');
const migrate = require('../db/migrate');

async function resetDb(){
    await pool.query('DROP SCHEMA public CASCADE ; CREATE SCHEMA public;');
    await migrate(pool);
}

async function signupAndLogin(email, name) {
    const password = 'correct horse battery';

    const signup = await request(app)
        .post('/signup')
        .send({ email: email, display_name: name, password: password });

    const login = await request(app)
        .post('/login')
        .send({ email: email, password: password });

    return { id: signup.body.id, token: login.body.token };
}

module.exports={resetDb, pool, signupAndLogin};
