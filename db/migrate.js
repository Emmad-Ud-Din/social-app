const fs = require ('fs');
const path = require('path');

const folder = path.join(__dirname, 'migrations');

async function migrate(pool){
    await pool.query(`
        create table if not exists schema_migrations(
        name text PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now())
        `);

    const files= fs.readdirSync(folder)
    .filter(name=>name.endsWith('.sql'))
    .sort();

    const result= await pool.query('select name from schema_migrations');
    const applied = new Set(result.rows.map(row=>row.name));

    for(const name of files){
        if(applied.has(name)){
            continue;
        }
        const sql= fs.readFileSync(path.join(folder, name), 'utf-8');

        const client = await pool.connect();

        try{
            await client.query('BEGIN');
            await client.query(sql);
            await client.query('insert into schema_migrations (name) values ($1)', 
                [name]
            );
            await client.query('COMMIT');
            console.log('applied', name)
        }catch(err){
            await client.query('ROLLBACK');
            throw new Error(`migration ${name} failed: ${err.message}`)
        }finally{
            client.release();
        }
    }
}

module.exports = migrate;

if (require.main === module) {
    const pool = require('../src/db');
    migrate(pool)
        .then(() => console.log('database is up to date'))
        .catch(err => {
            console.error(err.message);
            process.exitCode = 1;
        })
        .finally(() => pool.end());
}
