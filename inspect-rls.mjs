import pg from 'pg';

const { Client } = pg;

const config = {
  host: 'db.nnomtosubilzzhpiqiir.supabase.co',
  port: 5432,
  user: 'postgres',
  password: 'aisheas1213@',
  database: 'postgres',
  ssl: {
    rejectUnauthorized: false
  }
};

async function inspectAuth() {
  const client = new Client(config);
  try {
    await client.connect();
    console.log('Connected to DB.');

    // 1. Get auth.uid function details
    const res = await client.query(`
      SELECT routine_name, routine_type, data_type, routine_definition 
      FROM information_schema.routines 
      WHERE routine_schema = 'auth' AND routine_name = 'uid'
    `);
    console.log('\n--- auth.uid function details ---');
    console.log(res.rows);

    // 2. Get current setting of request headers
    const settings = await client.query(`
      SELECT name, setting FROM pg_settings WHERE name LIKE 'request.jwt%'
    `);
    console.log('\n--- JWT Settings ---');
    console.log(settings.rows);

  } catch (err) {
    console.error('Inspection failed:', err);
  } finally {
    await client.end();
  }
}

inspectAuth();
