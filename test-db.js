const mysql = require('mysql2/promise');
(async () => {
  try {
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 3308,
      user: process.env.DB_USERNAME || 'django_lms_user',
      password: process.env.DB_PASSWORD || 'App@1q2w!',
      database: process.env.DB_DATABASE || 'students_db',
    });
    console.log('Connection successful');
    await connection.end();
  } catch (err) {
    console.error('Connection failed:', err.message);
  }
})();
