import mariadb from 'mariadb';

const pool = mariadb.createPool({
  host: '127.0.0.1',
  port: 3306,
  user: 'root',
  password: '123456',
  database: 'hearai',
});

const show = async (label, sql) => {
  console.log('\n===== ' + label + ' =====');
  try {
    const rows = await pool.query(sql);
    console.log(JSON.stringify(rows, (_k, v) => (typeof v === 'bigint' ? String(v) : v), 1));
  } catch (e) {
    console.log('ERR ' + e.message);
  }
};

await show('migrations', 'SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations ORDER BY started_at');
await show('tables', "SELECT TABLE_NAME, TABLE_ROWS FROM information_schema.TABLES WHERE TABLE_SCHEMA='hearai' ORDER BY TABLE_NAME");
await show('sentences FK', "SELECT CONSTRAINT_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA='hearai' AND TABLE_NAME='sentences' AND REFERENCED_TABLE_NAME IS NOT NULL");
await show('sentences indexes', "SELECT INDEX_NAME, COLUMN_NAME, NON_UNIQUE FROM information_schema.STATISTICS WHERE TABLE_SCHEMA='hearai' AND TABLE_NAME='sentences' ORDER BY INDEX_NAME");
await show('all FKs', "SELECT TABLE_NAME, CONSTRAINT_NAME, REFERENCED_TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA='hearai' AND REFERENCED_TABLE_NAME IS NOT NULL");
await show('row counts', 'SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM sentences) AS sentences, (SELECT COUNT(*) FROM user_sentence_history) AS history, (SELECT COUNT(*) FROM activities) AS activities');
const c = await pool.query('SHOW CREATE TABLE sentences');
console.log('\n===== SHOW CREATE TABLE sentences =====');
console.log(c[0]['Create Table']);

await pool.end();
