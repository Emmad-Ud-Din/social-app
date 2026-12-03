const express = require('express');
const router = express.Router();
const pool = require('../db');
const requireAuth = require('../middleware/auth');
router.use(requireAuth);

router.post('/', async (req, res) => {
    try {
        const result = await pool.query(
            'INSERT INTO posts (user_id,body) VALUES ($1,$2) RETURNING *',
            [req.userId, req.body.body]
        );
        res.status(201).json(result.rows[0]);
    }
    catch (err) {
        if (err.code === '23514') {
            return res.status(400).json({ error: "body must be between 10 and 500 characters" });
        }
        if (err.code === '23503') {
            return res.status(400).json({ error: "User does not exist" })
        }
        console.error(err);
        res.status(500).json({ error: "something went wrong" });
    }

})

router.post('/:id/likes', async (req, res) => {
    const postId = Number(req.params.id);

    if (!Number.isInteger(postId) || postId < 1) {
        return res.status(400).json({ error: "post id must be a number" });
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const result = await client.query(
            `INSERT into likes (user_id, post_id) VALUES ($1, $2) RETURNING *`,
            [req.userId, postId]
        );
        await client.query(
            'UPDATE posts SET like_count = like_count + 1 WHERE id = $1',
            [postId]
        );

        await client.query('COMMIT');
        res.status(201).json(result.rows[0]);
    } catch (err) {
        await client.query('ROLLBACK');
        if (err.code === '23505') {
            return res.status(409).json({ error: 'already liked' });
        }
        if (err.code === '23503') {
            return res.status(404).json({ error: 'post or user not found' });
        }
        throw err;
    } finally {
        client.release();
    }
});

router.delete('/:id/likes', async (req, res) => {
    const postId = Number(req.params.id)

    if (!Number.isInteger(postId) || postId < 1) {
        return res.status(400).json({ error: "post id must be a number" })
    }

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const result = await client.query(
            `DELETE FROM likes WHERE user_id = $1 AND post_id = $2 RETURNING *`,
            [req.userId, postId]
        );

        if (result.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Post was never liked' });
        }

        await client.query(
            'UPDATE posts SET like_count = like_count -1 WHERE id =$1',
            [postId]
        );

        await client.query('COMMIT');

        res.status(204).end();
    }
    catch (err) {
        await client.query('ROLLBACK');
        throw err;  
    }
    finally{
        client.release();
    }

});

router.get('/:id/comments', async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId) || postId < 1) {
        return res.status(400).json({ error: "post id must be a number" });
    }

    const post = await pool.query('select 1 from posts where id = $1', [postId]);
    if (post.rowCount=== 0) {
        return res.status(404).json({ error: 'post not found' });
    }

    const result = await pool.query(
        `select c.id, c.body, c.time_created, c.user_id as author_id, u.display_name
        from comments c
        join users u on u.id = c.user_id
        where c.post_id = $1
        order by c.time_created asc, c.id asc`,
        [postId]
    );
    res.json({ comments: result.rows });
});

router.post('/:id/comments', async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId) || postId < 1) {
        return res.status(400).json({ error: "post id must be a number" })
    }

    try {
        const result = await pool.query(
            "INSERT INTO comments (post_id,user_id, body) VALUES ($1, $2, $3) RETURNING *",
            [postId, req.userId, req.body.body]
        );
        res.status(201).json(result.rows[0]);
    }
    catch (err) {
        if (err.code === "23514") {
            return res.status(400).json({ error: "comment must be between 10 and 500 characters" });
        }

        if (err.code === "23503") {
            return res.status(404).json({ error: "the post or user does not exist" })
        }

        console.error(err);
        res.status(500).json({ error: 'Something went wrong' });
    }

});

router.patch("/:id", async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId) || postId < 1) {
        return res.status(400).json({ error: "post id must be a valid number" });
    }

    if (typeof req.body?.body !== 'string') {
        return res.status(400).json({ error: "body is required" });
    }

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const found = await client.query(
            'select user_id from posts where id = $1 for update',
            [postId]
        );
        const post = found.rows[0];

        if (!post) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: "post not found" });
        }

        if (post.user_id !== req.userId) {
            await client.query('ROLLBACK');
            return res.status(403).json({ error: "you can only edit your own post" });
        }

        const result = await client.query(
            `update posts
            set body = $1, edited_at = now()
            where id = $2
            returning id, user_id, body, time_created, edited_at`,
            [req.body.body, postId]
        );

        await client.query('COMMIT');
        res.json(result.rows[0]);

    } catch (err) {
        await client.query('ROLLBACK');
        if (err.code === '23514') {
            return res.status(400).json({ error: "post must be between 10 and 500 characters" });
        }
        throw err;
    } finally {
        client.release();
    }
})

router.delete("/:id", async (req,res)=>{
    const postId=Number(req.params.id);

    if (!Number.isInteger(postId) || postId < 1) {
        return res.status(400).json({ error: 'post id must be a number' });
    }

    const client = await pool.connect();

    try{
        await client.query('BEGIN');
        const found= await client.query(
            `SELECT user_id FROM posts WHERE id = $1 FOR UPDATE`,
            [postId]
        );
        const post = found.rows[0]

        if(!post){
            await client.query('ROLLBACK');
            return res.status(404).json({error:"Post not found"})
        }

        if(post.user_id !== req.userId){
            await client.query('ROLLBACK');
            return res.status(403).json({error:"you can only delete your own post"});
        }

       await client.query('DELETE FROM posts WHERE id=$1',[postId]);
       await client.query('COMMIT');
        res.status(204).end();
    }
    catch(err){
        await client.query('ROLLBACK');
        console.error(err);
        res.status(500).json({error:"Something went wrong"});

    }finally{
        client.release();
    }
});

module.exports = router;
