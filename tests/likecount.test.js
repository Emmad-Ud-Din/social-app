const { test, before, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../src/app');
const { resetDb, pool, signupAndLogin } = require('./helpers');

let fay;
let gus;
let postId;

async function storedCount(id) {
    const res = await pool.query('select like_count from posts where id = $1', [id]);
    return res.rows[0].like_count;
}

before(async () => {
    await resetDb();
    fay = await signupAndLogin('fay@mail.com', 'Fay');
    gus = await signupAndLogin('gus@mail.com', 'Gus');

    const post = await request(app).post('/posts')
        .set('Authorization', `Bearer ${fay.token}`)
        .send({ body: 'A post people will like' });

    assert.strictEqual(post.status, 201);
    postId = post.body.id;
});

after(() => pool.end());

test('liking a post increases the count and returns 201', async () => {
    const res = await request(app)
        .post(`/posts/${postId}/likes`)
        .set('Authorization', `Bearer ${gus.token}`);

    assert.strictEqual(res.status, 201);
    assert.strictEqual(await storedCount(postId), 1);
});

test('liking twice is 409 and does not change the count', async () => {
    const res = await request(app)
        .post(`/posts/${postId}/likes`)
        .set('Authorization', `Bearer ${gus.token}`);

    assert.strictEqual(res.status, 409);
    assert.strictEqual(await storedCount(postId), 1);
});

test('fay likes the post as well', async () => {
    const res = await request(app)
        .post(`/posts/${postId}/likes`)
        .set('Authorization', `Bearer ${fay.token}`);

    assert.strictEqual(res.status, 201);
    assert.strictEqual(await storedCount(postId), 2);
});

test('unliking a post decreases the count and returns 204', async () => {
    const res = await request(app)
        .delete(`/posts/${postId}/likes`)
        .set('Authorization', `Bearer ${gus.token}`);

    assert.strictEqual(res.status, 204);
    assert.strictEqual(await storedCount(postId), 1);
});

test('unliking again returns 404 and does not change the count', async () => {
    const res = await request(app)
        .delete(`/posts/${postId}/likes`)
        .set('Authorization', `Bearer ${gus.token}`);

    assert.strictEqual(res.status, 404);
    assert.strictEqual(await storedCount(postId), 1);
});
