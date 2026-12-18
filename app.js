const express = require('express');
const mysql = require('mysql2/promise'); 
const bodyParser = require('body-parser');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
//const mysql = require('mysql');
const app = express();

app.use(express.json()); // <--- WAJIB

const port = process.env.PORT || 3000; // Use the port provided by the host or default to 3000

const SECRET_KEY = 'rahasia123'; // gunakan .env untuk keamanan

// Set up the MySQL connection
const dbConfig = {
    host: '172.17.12.127',
    port: '3306',
    user: 'dbuser',
    password: 'Welcome123',
    database: 'ais'
  };
//  const createConnection = () => mysql.createConnection(dbConfig);

const createConnection = async () => {
  return await mysql.createConnection(dbConfig);
};

const sequelize = require('./config/Db');
const { QueryTypes } = require('sequelize');


app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});

const auth = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // ambil setelah 'Bearer'

    if (!token) return res.sendStatus(401);

    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

async function getMonthlyIncTrend(token) {
    try {


        // Bulan sekarang
        const currentDate = new Date();

        const totalMonths = currentDate.getMonth()+1;

        // Awal periode
        const startDate = new Date(
            currentDate.getFullYear(),
            currentDate.getMonth() - (totalMonths - 1),
            1
        );

        // Daftar bulan
        const months = [];

        for (let i = 0; i < totalMonths; i++) {

            const date = new Date(
                startDate.getFullYear(),
                startDate.getMonth() + i,
                1
            );

            const month = date.getFullYear() + '-' +
                String(date.getMonth() + 1).padStart(2, '0');

            const monthNames = [
                'Jan', 'Feb', 'Mar', 'Apr',
                'Mei', 'Jun', 'Jul', 'Agu',
                'Sep', 'Okt', 'Nov', 'Des'
            ];

            months.push({
                month,
                label: `${monthNames[date.getMonth()]} ${date.getFullYear()}`
            });
        }

        // Batas tanggal
        const fromDate = `${months[0].month}-01`;

        const nextMonth = new Date(
            currentDate.getFullYear(),
            currentDate.getMonth() + 1,
            1
        );

        const toDate = nextMonth.getFullYear() + '-' +
            String(nextMonth.getMonth() + 1).padStart(2, '0') + '-01';

        // Dynamic SUM CASE
        const monthlyColumns = months.map(m => `
            SUM(
                CASE
                    WHEN DATE_FORMAT(l.gl_date, '%Y-%m') = '${m.month}'
                    THEN l.total
                    ELSE 0
                END
            ) AS \`${m.month}\`
        `).join(',');

        const sql = `
            SELECT
                c.coa_code AS coaCode,
                c.coa_name AS coaName,
                ${monthlyColumns}

            FROM tr_ledger l

            INNER JOIN mst_coa c
                ON c.coa_id = l.coa_id
            INNER JOIN ledger_user lu on lu.id_ledger=l.gl_id 
            INNER JOIN mst_user mu on mu.user_id=lu.id_user 

            WHERE l.gl_date >= :fromDate
              AND l.gl_date < :toDate and c.coa_code like '200%'
              AND mu.token=:token
            GROUP BY
                c.coa_id,
                c.coa_code,
                c.coa_name

            ORDER BY c.coa_code
        `;

        const rows = await sequelize.query(sql, {
            replacements: {
                fromDate,
                toDate,
                token
            },
            type: QueryTypes.SELECT
        });


        // Convert ke format JSON
        let grandTotal = 0;

        // Inisialisasi total seluruh COA per bulan
        const totalAllCoa = {};

        months.forEach(m => {
            totalAllCoa[m.month] = 0;
        });


        // Convert ke format JSON
        const data = rows.map(row => {

            const monthlyAmounts = {};

            let total = 0;


            months.forEach(m => {
                // monthlyAmounts[m.month] =
                //     Number(row[m.month] || 0);
                const amount = Number(row[m.month] || 0);

                monthlyAmounts[m.month] = amount;

                // Total per COA
                total += amount;

                // Total seluruh COA per bulan
                totalAllCoa[m.month] += amount;


            });

            grandTotal += total;

            return {
                coaCode: row.coaCode,
                coaName: row.coaName,
                monthlyAmounts,
                total
            };
        });

        return {
            months,
            data,
            totalAllCoa,
            grandTotal
        };

    } catch (error) {
        console.error('Monthly Trend Error:', error);

        throw error;
    }
}

async function getMonthlyTrend(token) {
    try {


        // Bulan sekarang
        const currentDate = new Date();

        const totalMonths = currentDate.getMonth()+1;

        // Awal periode
        const startDate = new Date(
            currentDate.getFullYear(),
            currentDate.getMonth() - (totalMonths - 1),
            1
        );

        // Daftar bulan
        const months = [];

        for (let i = 0; i < totalMonths; i++) {

            const date = new Date(
                startDate.getFullYear(),
                startDate.getMonth() + i,
                1
            );

            const month = date.getFullYear() + '-' +
                String(date.getMonth() + 1).padStart(2, '0');

            const monthNames = [
                'Jan', 'Feb', 'Mar', 'Apr',
                'Mei', 'Jun', 'Jul', 'Agu',
                'Sep', 'Okt', 'Nov', 'Des'
            ];

            months.push({
                month,
                label: `${monthNames[date.getMonth()]} ${date.getFullYear()}`
            });
        }

        // Batas tanggal
        const fromDate = `${months[0].month}-01`;

        const nextMonth = new Date(
            currentDate.getFullYear(),
            currentDate.getMonth() + 1,
            1
        );

        const toDate = nextMonth.getFullYear() + '-' +
            String(nextMonth.getMonth() + 1).padStart(2, '0') + '-01';

        // Dynamic SUM CASE
        const monthlyColumns = months.map(m => `
            SUM(
                CASE
                    WHEN DATE_FORMAT(l.gl_date, '%Y-%m') = '${m.month}'
                    THEN l.total
                    ELSE 0
                END
            ) AS \`${m.month}\`
        `).join(',');

        const sql = `
            SELECT
                c.coa_code AS coaCode,
                c.coa_name AS coaName,
                ${monthlyColumns}

            FROM tr_ledger l

            INNER JOIN mst_coa c
                ON c.coa_id = l.coa_id
            INNER JOIN ledger_user lu on lu.id_ledger=l.gl_id 
            INNER JOIN mst_user mu on mu.user_id=lu.id_user 
            WHERE l.gl_date >= :fromDate
              AND l.gl_date < :toDate and c.coa_code like '500%'
              AND mu.token=:token
            GROUP BY
                c.coa_id,
                c.coa_code,
                c.coa_name

            ORDER BY c.coa_code
        `;

        const rows = await sequelize.query(sql, {
            replacements: {
                fromDate,
                toDate,
                token
            },
            type: QueryTypes.SELECT
        });

        // Convert ke format JSON
        let grandTotal = 0;

        // Inisialisasi total seluruh COA per bulan
        const totalAllCoa = {};

        months.forEach(m => {
            totalAllCoa[m.month] = 0;
        });

        // Convert ke format JSON
        const data = rows.map(row => {

            const monthlyAmounts = {};

            let total = 0;

            months.forEach(m => {

                // monthlyAmounts[m.month] =
                //     Number(row[m.month] || 0);
                const amount = Number(row[m.month] || 0);

                monthlyAmounts[m.month] = amount;

                // Total per COA
                total += amount;

                // Total seluruh COA per bulan
                totalAllCoa[m.month] += amount;

            });

            grandTotal += total;

            return {
                coaCode: row.coaCode,
                coaName: row.coaName,
                monthlyAmounts,
                total
            };
        });

        return {
            months,
            data,
            totalAllCoa,
            grandTotal
        };  

    } catch (error) {
        console.error('Monthly Trend Error:', error);

        throw error;
    }
}

async function getYearlyIncTrend(token) {
   try {
        const currentDate = new Date();

        const currentYear = currentDate.getFullYear();
        const totalYears = 5;

        // Daftar tahun: 5 tahun terakhir
        const years = [];

        for (let i = totalYears - 1; i >= 0; i--) {
            const year = currentYear - i;

            years.push({
                year: String(year),
                label: String(year)
            });
        }

        // Batas tanggal
        const fromDate = `${years[0].year}-01-01`;

        const toDate = `${currentYear + 1}-01-01`;

        // Dynamic SUM CASE berdasarkan tahun
        const yearlyColumns = years.map(y => `
            SUM(
                CASE
                    WHEN YEAR(l.gl_date) = ${y.year}
                    THEN l.total
                    ELSE 0
                END
            ) AS \`${y.year}\`
        `).join(',');

        const sql = `
            SELECT
                c.coa_code AS coaCode,
                c.coa_name AS coaName,
                ${yearlyColumns}

            FROM tr_ledger l

            INNER JOIN mst_coa c
                ON c.coa_id = l.coa_id
            INNER JOIN ledger_user lu on lu.id_ledger=l.gl_id 
            INNER JOIN mst_user mu on mu.user_id=lu.id_user 

            WHERE l.gl_date >= :fromDate
              AND l.gl_date < :toDate
              AND c.coa_code LIKE '200%'
              AND mu.token= :token
            GROUP BY
                c.coa_id,
                c.coa_code,
                c.coa_name

            ORDER BY c.coa_code
        `;

        const rows = await sequelize.query(sql, {
            replacements: {
                fromDate,
                toDate,
                token
            },
            type: QueryTypes.SELECT
        });

        // Convert ke format JSON
        let grandTotal = 0;

        // Inisialisasi total seluruh COA per bulan
        const totalAllCoa = {};

        years.forEach(y  => {
            totalAllCoa[y.year] = 0;
        });


        // Convert ke format JSON
        const data = rows.map(row => {

            const yearlyAmounts = {};

            let total = 0;

            years.forEach(y => {

                // monthlyAmounts[m.month] =
                //     Number(row[m.month] || 0);
                const amount = Number(row[y.year] || 0);

                yearlyAmounts[y.year] = amount;

                // Total per COA
                total += amount;

                // Total seluruh COA per bulan
                totalAllCoa[y.year] += amount;

            });

            grandTotal += total;

            // years.forEach(y => {
            //     yearlyAmounts[y.year] =
            //         Number(row[y.year] || 0);
            // });

            return {
                coaCode: row.coaCode,
                coaName: row.coaName,
                yearlyAmounts,
                total
            };
        });

        return {
            years,
            data,
            totalAllCoa,
            grandTotal
        };

    } catch (error) {
        console.error('Yearly Trend Error:', error);
        throw error;
    }
  }


async function getYearlyTrend(token) {
   try {
        const currentDate = new Date();

        const currentYear = currentDate.getFullYear();
        const totalYears = 5;

        // Daftar tahun: 5 tahun terakhir
        const years = [];

        for (let i = totalYears - 1; i >= 0; i--) {
            const year = currentYear - i;

            years.push({
                year: String(year),
                label: String(year)
            });
        }

        // Batas tanggal
        const fromDate = `${years[0].year}-01-01`;

        const toDate = `${currentYear + 1}-01-01`;

        // Dynamic SUM CASE berdasarkan tahun
        const yearlyColumns = years.map(y => `
            SUM(
                CASE
                    WHEN YEAR(l.gl_date) = ${y.year}
                    THEN l.total
                    ELSE 0
                END
            ) AS \`${y.year}\`
        `).join(',');

        const sql = `
            SELECT
                c.coa_code AS coaCode,
                c.coa_name AS coaName,
                ${yearlyColumns}

            FROM tr_ledger l

            INNER JOIN mst_coa c
                ON c.coa_id = l.coa_id
            INNER JOIN ledger_user lu on lu.id_ledger=l.gl_id 
            INNER JOIN mst_user mu on mu.user_id=lu.id_user 


            WHERE l.gl_date >= :fromDate
              AND l.gl_date < :toDate
              AND c.coa_code LIKE '500%'
              AND mu.token = :token
            GROUP BY
                c.coa_id,
                c.coa_code,
                c.coa_name

            ORDER BY c.coa_code
        `;

        const rows = await sequelize.query(sql, {
            replacements: {
                fromDate,
                toDate,
                token
            },
            type: QueryTypes.SELECT
        });


        // Convert ke format JSON
        let grandTotal = 0;

        // Inisialisasi total seluruh COA per bulan
        const totalAllCoa = {};

        years.forEach(y  => {
            totalAllCoa[y.year] = 0;
        });

        
        // Convert ke format JSON
        const data = rows.map(row => {

            const yearlyAmounts = {};


            let total = 0;

            years.forEach(y => {

                // monthlyAmounts[m.month] =
                //     Number(row[m.month] || 0);
                const amount = Number(row[y.year] || 0);

                yearlyAmounts[y.year] = amount;

                // Total per COA
                total += amount;

                // Total seluruh COA per bulan
                totalAllCoa[y.year] += amount;

            });

            grandTotal += total;

            // years.forEach(y => {
            //     yearlyAmounts[y.year] =
            //         Number(row[y.year] || 0);
            // });

            return {
                coaCode: row.coaCode,
                coaName: row.coaName,
                yearlyAmounts,
                total
            };
        });

        return {
            years,
            data,
            totalAllCoa,
            grandTotal
        };

    } catch (error) {
        console.error('Yearly Trend Error:', error);
        throw error;
    }
  }

  // Ambil tarif sesuai periode tagihan
async function getTariff(type, period, transaction) {
    const rows = await sequelize.query(`
        SELECT tariff
        FROM bill_tariff
        WHERE type = :type
          AND effective_from <= :periodDate
          AND (
              effective_to IS NULL
              OR effective_to >= :periodDate
          )
        ORDER BY effective_from DESC
        LIMIT 1
    `, {
        replacements: {
            type,
            periodDate: `${period}-01`
        },
        type: QueryTypes.SELECT,
        transaction
    });

    if (!rows.length) {
        throw new Error(
            `Tarif untuk type ${type}, periode ${period} belum tersedia`
        );
    }

    return Number(rows[0].tariff);
}

// Hitung total tagihan
async function calculateBill(start, end, tariff, disc, denda) {
    const usage = end - start;
    const subtotal = usage * tariff;

    return {
        usage,
        subtotal,
        total: Math.max(0, subtotal - disc + denda)
    };
}


// API login
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const connection = await createConnection();
    // Ambil user dari database
    const [rows] = await connection.query('SELECT * FROM ais.mst_user WHERE uname = ?', [username]);
    if (rows.length === 0) {
      return res.status(401).json({ message: 'User tidak ditemukan' });
    }

    const user = rows[0];

    // Bandingkan password
    const validPassword = await bcrypt.compare(password, user.pwd);
    if (!validPassword) {
      return res.status(401).json({ message: 'Password salah' });
    }

    // Buat token JWT
    const token = jwt.sign({ userId: user.user_id, username: user.uname }, SECRET_KEY, {
      expiresIn: '1h'
    });

    const [rowsupdate] = await connection.query('update ais.mst_user set token=? WHERE user_id = ?',[token, user.user_id]);

    res.json({ message: 'Login berhasil', token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
});

app.post('/logout', async (req, res) => {
  const { token } = req.body;
  try {
    const connection = await createConnection();
    
    // Ambil user dari database
    const [rows] = await connection.query('update ais.mst_user set token=null WHERE token = ?', [token]);

    if (rows.length === 0) {
      return res.status(401).json({ message: 'User tidak ditemukan' });
    }

    res.json({ message: 'Logout berhasil', token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
});

app.post('/changepass', async (req, res) => {
 const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: 'Token tidak ditemukan' });

  const { oldpassword, newpassword  } = req.body;


  const token = authHeader.split(' ')[1];
  const hashednewPassword = await bcrypt.hash(newpassword, 10);

  const connection = await createConnection();
    try {
      
      const [rows] = await connection.query('SELECT pwd FROM ais.mst_user WHERE token = ?', [token]);
      if (rows.length === 0) {
        return res.status(404).json({ message: 'User tidak ditemukan' });
      }

       // Bandingkan password lama
        const match = await bcrypt.compare(oldpassword,  rows[0].pwd); 
        // const match = hashedPassword === rows[0].pwd;
        if (!match) {
            return res.status(400).json({ message: 'Password lama salah' });
        }

        // Lanjut update password di database:
        await connection.query("UPDATE ais.mst_user  SET pwd = ? WHERE token = ?", [hashednewPassword, token]);

        return res.json({ success: true, message: 'Password berhasil diubah' });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Change Password failed' });
  } finally {
    await connection.end();
  }
});

app.post('/register', async (req, res) => {
  const { username, password,name  } = req.body;

  const hashedPassword = await bcrypt.hash(password, 10);

  const connection = await createConnection();
    try {
      const [result] = await connection.query(
        'INSERT INTO ais.mst_user (uname, pwd,name) VALUES (?, ?,?)',
        [username, hashedPassword,name]
      );

      const userId = result.insertId;

      // // Insert ke coa_user dengan id user
      // await connection.query(
      //   'INSERT INTO ais.coa_user select m.coa_id,(?),m.coa_name as Alias,m.Balance,m.updated_at,m.last_dormant from ais.mst_coa m',
      //   [userId]
      // );

      res.json({ message: 'User registered' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Registration failed' });
  } finally {
    await connection.end();
  }
});

// Route terproteksi (contoh)
app.get('/profile', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: 'Token tidak ditemukan' });

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, SECRET_KEY);
    res.json({ message: 'Token valid', user: decoded });
  } catch (err) {
    res.status(401).json({ message: 'Token tidak valid' });
  }
});

 // Define a route to handle incoming requests
app.get('/', (req, res) => {
  res.send('Hello, Express!');
});

// In-memory data store (replace with a database in production)
const data = [
  { id: 1, name: 'Item 1' },
  { id: 2, name: 'Item 2' },
  { id: 3, name: 'Item 3' },
];

// Middleware to parse JSON requests
app.use(express.json());

app.get('/parthome', async (req, res) => {
  try {
    const connection = await createConnection();

    const [results] = await connection.query(
      'SELECT mvp.part_id AS id, mvp.part_name AS name, mvp.part_number AS sn,coalesce(mgi.group_name,"") as group_name FROM mst_vehicle_part mvp left join mst_group_item mgi on mgi.group_id=mvp.group_id WHERE mvp.type_id = "2" order by mvp.part_name'
    );

    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to fetch part data' });
  }
});

app.post('/parthome', async (req, res) => {
  try {
    const connection = await createConnection();

    const part = typeof req.body === 'string'
      ? JSON.parse(req.body)
      : req.body;

    // 1. Cari group_id berdasarkan group_name
    const [groupRows] = await connection.query(
        `SELECT group_id
          FROM mst_group_item
          WHERE group_name = ?
          LIMIT 1`,
        [part.group_name.trim()]
    );

    if (groupRows.length === 0) {
        return res.status(404).json({
            error: 'Group item not found'
        });
    }

    const groupId = groupRows[0].group_id;

    // 2. Update mst_vehicle_part menggunakan group_id

    const sql = 'INSERT INTO mst_vehicle_part (part_name, part_number, type_id,group_id) VALUES (?, ?, "2",?)';
    const values = [part.name, part.sn,groupId];


    const [result] = await connection.query(sql, values);

    console.log(`Inserted Rows: ${result.affectedRows}`);

    await connection.end();

    res.status(201).json(part);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to insert part' });
  }
});

// PUT: Update existing vehicle part
app.put('/parthome/:id', async (req, res) => {

    try {
        const partId = Number(req.params.id);
        const { name, sn,group_name } = req.body;

        if (!Number.isInteger(partId) || partId <= 0) {
            return res.status(400).json({
                error: 'Invalid part ID'
            });
        }

        if (!name || !sn|| !group_name) {
            return res.status(400).json({
                error: 'Part name and part number and group name are required'
            });
        }

        connection = await createConnection();

        // 1. Cari group_id berdasarkan group_name
        const [groupRows] = await connection.query(
            `SELECT group_id
             FROM mst_group_item
             WHERE group_name = ?
             LIMIT 1`,
            [group_name.trim()]
        );

        if (groupRows.length === 0) {
            return res.status(404).json({
                error: 'Group item not found'
            });
        }

        const groupId = groupRows[0].group_id;

        // 2. Update mst_vehicle_part menggunakan group_id

        const sql = `
            UPDATE mst_vehicle_part
            SET
                part_name = ?,
                part_number = ?,
                group_id=? 
            WHERE part_id = ?
              AND type_id = 2
        `;

        const [result] = await connection.query(sql, [
            name.trim(),
            sn.trim(),
            groupId,
            partId
        ]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Part not found'
            });
        }
        
        await connection.end();

        res.json({
            success: true,
            message: 'Part updated successfully',
            data: {
                id: partId,
                name: name.trim(),
                sn: sn.trim(),
                group_name:group_name.trim()
            }
        });

    } catch (err) {
        console.error(err);

        res.status(500).json({
            error: 'Failed to update part'
        });
    } finally {
        if (connection) await connection.end();
    }
});

app.get('/pricelist', async (req, res) => {

  const connection = await createConnection();
  try {

    const sql = `
      SELECT
        mp.price_id,
        mvp.part_name,
        ms.supplier_name ,
        mp.from_date,
        mp.to_date,
        mp.price
      FROM mst_price mp 
      LEFT JOIN mst_vehicle_part mvp on mvp.part_id =mp.item_id 
      LEFT JOIN mst_supplier ms on ms.supplier_id =mp.supplier_id 
      WHERE 
        mp.to_date IS NULL
        OR mp.to_date >= now() 
      ORDER BY mvp.part_name, mp.price,ms.supplier_name
    `;

    const [rows] = await connection.query(sql);

    res.status(200).json({
      success: true,
      total: rows.length,
      data: rows
    });

  } catch (err) {
    console.error(err.message);

    res.status(500).json({
      success: false,
      error: 'Failed to retrieve pricelist'
    });

  } finally {
    if (connection) {
      await connection.end();
    }
  }
});

app.post('/pricelist', async (req, res) => {

  let connection = null;

  try {
    connection = await createConnection();

    const part = typeof req.body === 'string'
      ? JSON.parse(req.body)
      : req.body;

    console.log(`[${new Date().toLocaleString('id-ID', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZone: 'Asia/Jakarta'
    })}] Part:`, part);

    const { from_date,part_name,price,price_id, supplier_name, to_date } = part;

    if (!part_name || !supplier_name || price == null) {
      return res.status(400).json({
        error: 'part_name, supplier_name and price are required'
      });
    }

    await connection.beginTransaction();

    // // 1. Tutup pricelist sebelumnya yang masih aktif
    // const updateSql = `
    //   UPDATE mst_price
    //   SET to_date = NOW()
    //   WHERE item_id = ?
    //     AND supplier_id = ?
    //     AND to_date IS NULL
    // `;

    // const [updateResult] = await connection.query(
    //   updateSql,
    //   [part_name, supplier_name]
    // );

    // // 2. Insert pricelist baru
    // const insertSql = `
    //   INSERT INTO mst_price
    //   (
    //     item_id,
    //     supplier_id,
    //     from_date,
    //     to_date,
    //     price
    //   )
    //   VALUES (?, ?, NOW(), NULL, ?)
    // `;

    // const [insertResult] = await connection.query(
    //   insertSql,
    //   [part_name, supplier_name, price]
    // );

    // await connection.commit();

    // console.log(`Updated Rows: ${updateResult.affectedRows}`);
    // console.log(`Inserted Rows: ${insertResult.affectedRows}`);

    // res.status(201).json({
    //   message: 'Pricelist successfully saved',
    //   id: insertResult.insertId,
    //   part_name,
    //   supplier_name,
    //   price,
    //   previousPriceClosed: updateResult.affectedRows
    // });

    // 1. Cek apakah masih ada pricelist yang berlaku sampai masa depan
    const checkSql = `
        SELECT price_id, to_date
        FROM mst_price
        WHERE item_id = ?
          AND supplier_id = ?
          AND from_date <= NOW()
          AND to_date > NOW()
        LIMIT 1
    `;

    const [existingFuture] = await connection.query(
        checkSql,
        [part_name, supplier_name]
    );

    // Jika masih ada pricelist dengan tanggal akhir di masa depan,
    // tidak perlu update dan tidak perlu insert
    if (existingFuture.length > 0) {

        await connection.rollback();

        return res.status(200).json({
            message: 'Pricelist masih berlaku sampai tanggal ' +
                existingFuture[0].to_date,
            inserted: false,
            updated: false,
            price_id: existingFuture[0].price_id
        });
    }


    // 2. Tutup pricelist sebelumnya yang belum memiliki to_date
    const updateSql = `
        UPDATE mst_price
        SET to_date = NOW()
        WHERE item_id = ?
          AND supplier_id = ?
          AND from_date <= NOW()
          AND to_date IS NULL
    `;

    const [updateResult] = await connection.query(
        updateSql,
        [part_name, supplier_name]
    );


    // 3. Insert pricelist baru
    const insertSql = `
        INSERT INTO mst_price
        (
            item_id,
            supplier_id,
            from_date,
            to_date,
            price
        )
        VALUES (?, ?, NOW(), ?, ?)
    `;

    const [insertResult] = await connection.query(
        insertSql,
        [
            part_name,
            supplier_name,
            to_date || null,
            price
        ]
    );

  } catch (err) {
    if (connection) {
      await connection.rollback();
    }

    console.error(err.message);


    res.status(500).json({
      error: 'Failed to insert pricelist'
    });

  } finally {
    await connection.commit();
    if (connection) {
      await connection.end();
    }
  }
});

app.get('/groupitem', async (req, res) => {
  try {
    const connection = await createConnection();

    const [results] = await connection.query(
      'SELECT group_id AS id, group_name AS name FROM  mst_group_item order by group_name'
    );

    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to fetch group item' });
  }
});

app.post('/groupitem', async (req, res) => {
  try {
    const connection = await createConnection();

    const part = typeof req.body === 'string'
      ? JSON.parse(req.body)
      : req.body;

    const sql = 'INSERT INTO mst_group_item (group_name) VALUES (?)';
    const values = [part.name, part.sn];

    const [result] = await connection.query(sql, values);

    console.log(`Inserted Rows: ${result.affectedRows}`);

    await connection.end();

    res.status(201).json(part);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to insert group item' });
  }
});

// PUT: Update existing vehicle part
app.put('/groupitem/:id', async (req, res) => {

    try {
        const partId = Number(req.params.id);
        const { name } = req.body;

        if (!Number.isInteger(partId) || partId <= 0) {
            return res.status(400).json({
                error: 'Invalid part ID'
            });
        }

        if (!name) {
            return res.status(400).json({
                error: 'Group name are required'
            });
        }

        connection = await createConnection();

        const sql = `
            UPDATE mst_group_item 
            SET
                group_name = ? 
            WHERE group_id = ?
        `;

        const [result] = await connection.query(sql, [
            name.trim(),
            partId
        ]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Part not found'
            });
        }
        
        await connection.end();

        res.json({
            success: true,
            message: 'group item updated successfully',
            data: {
                id: partId,
                name: name.trim()
            }
        });

    } catch (err) {
        console.error(err);

        res.status(500).json({
            error: 'Failed to update group item'
        });
    } finally {
        if (connection) await connection.end();
    }
});

app.get('/supplier', async (req, res) => {
  try {
    const connection = await createConnection();

    const [results] = await connection.query(
      'SELECT supplier_id AS id, supplier_name AS name FROM  mst_supplier order by supplier_name'
    );

    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to fetch supplier' });
  }
});

app.post('/supplier', async (req, res) => {
  try {
    const connection = await createConnection();

    const part = typeof req.body === 'string'
      ? JSON.parse(req.body)
      : req.body;

    const sql = 'INSERT INTO mst_supplier (supplier_name) VALUES (?)';
    const values = [part.name, part.sn];

    const [result] = await connection.query(sql, values);

    console.log(`Inserted Rows: ${result.affectedRows}`);

    await connection.end();

    res.status(201).json(part);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to insert supplier' });
  }
});

// PUT: Update existing vehicle part
app.put('/supplier/:id', async (req, res) => {

    try {
        const partId = Number(req.params.id);
        const { name } = req.body;

        if (!Number.isInteger(partId) || partId <= 0) {
            return res.status(400).json({
                error: 'Invalid supplier ID'
            });
        }

        if (!name) {
            return res.status(400).json({
                error: 'supplier name are required'
            });
        }

        connection = await createConnection();

        const sql = `
            UPDATE mst_supplier 
            SET
                supplier_name = ? 
            WHERE supplier_id = ?
        `;

        const [result] = await connection.query(sql, [
            name.trim(),
            partId
        ]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'supplier not found'
            });
        }
        
        await connection.end();

        res.json({
            success: true,
            message: 'supplier updated successfully',
            data: {
                id: partId,
                name: name.trim()
            }
        });

    } catch (err) {
        console.error(err);

        res.status(500).json({
            error: 'Failed to update supplier'
        });
    } finally {
        if (connection) await connection.end();
    }
});

app.get('/part', async (req, res) => {
  try {
    const connection = await createConnection();

    const [results] = await connection.query(
      'SELECT mvp.part_id AS id, mvp.part_name AS name, mvp.part_number AS sn,coalesce(mgi.group_name,"") as group_name FROM mst_vehicle_part mvp left join mst_group_item mgi on mgi.group_id=mvp.group_id  WHERE mvp.type_id = "1" order by mvp.part_name'
    );

    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to fetch parts' });
  }
});


// Create (POST) a new item
app.post('/part', async (req, res) => {
  try {
    const connection = await createConnection();

    const part = typeof req.body === 'string'
      ? JSON.parse(req.body)
      : req.body;

    const sql = 'INSERT INTO mst_vehicle_part (part_name, part_number, type_id,group_id) VALUES (?, ?, "1",?)';
    const values = [part.name, part.sn,part.group_name];

    const [result] = await connection.query(sql, values);

    console.log(`Inserted Rows: ${result.affectedRows}`);

    await connection.end();

    res.status(201).json(part);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to insert part' });
  }
});

// PUT: Update existing vehicle part
app.put('/part/:id', async (req, res) => {

    try {
        const partId = Number(req.params.id);
        const { name, sn,group_name } = req.body;

        if (!Number.isInteger(partId) || partId <= 0) {
            return res.status(400).json({
                error: 'Invalid part ID'
            });
        }

        if (!name || !sn) {
            return res.status(400).json({
                error: 'Part name and part number are required'
            });
        }

        connection = await createConnection();

        const sql = `
            UPDATE mst_vehicle_part
            SET
                part_name = ?,
                part_number = ?,
                group_id=?
            WHERE part_id = ?
              AND type_id = 1
        `;

        const [result] = await connection.query(sql, [
            name.trim(),
            sn.trim(),
            group_name.trim(),
            partId
        ]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Part not found'
            });
        }
        
        await connection.end();

        res.json({
            success: true,
            message: 'Part updated successfully',
            data: {
                id: partId,
                name: name.trim(),
                sn: sn.trim()
            }
        });

    } catch (err) {
        console.error(err);

        res.status(500).json({
            error: 'Failed to update part'
        });
    } finally {
        if (connection) await connection.end();
    }
});

app.get('/location', async (req, res) => {
  try {
    const connection = await createConnection();

    const sql = 'SELECT location_id AS id, location_name AS name FROM mst_location order by location_name';
    const [results] = await connection.query(sql);

    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to fetch locations' });
  }
});

// Create (POST) a new item
app.post('/location', async (req, res) => {
  try {
    const connection = await createConnection();

    const part = typeof req.body === 'string'
      ? JSON.parse(req.body)
      : req.body;

    const sql = 'INSERT INTO mst_location (location_name) VALUES (?)';
    const values = [part.name];

    const [result] = await connection.query(sql, values);

    console.log(`Inserted Rows: ${result.affectedRows}`);

    await connection.end();

    res.status(201).json(part);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to insert location' });
  }
});

// PUT: Update existing vehicle part
app.put('/location/:id', async (req, res) => {

    try {
        const partId = Number(req.params.id);
        const { name } = req.body;

        if (!Number.isInteger(partId) || partId <= 0) {
            return res.status(400).json({
                error: 'Invalid part ID'
            });
        }

        if (!name) {
            return res.status(400).json({
                error: 'Location name  are required'
            });
        }

        connection = await createConnection();

        const sql = `
            UPDATE mst_location
            SET
                location_name = ? 
            WHERE location_id = ?
        `;

        const [result] = await connection.query(sql, [
            name.trim(),
            partId
        ]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Part not found'
            });
        }
        
        await connection.end();

        res.json({
            success: true,
            message: 'Location updated successfully',
            data: {
                id: partId,
                name: name.trim()
            }
        });

    } catch (err) {
        console.error(err);

        res.status(500).json({
            error: 'Failed to update location'
        });
    } finally {
        if (connection) await connection.end();
    }
});

app.get('/sparepart', async (req, res) => {
  try {
    const connection = await createConnection();

    const sql = `
      SELECT 
        p.part_id AS id,
        p.part_name AS name,
        COALESCE(p.part_number, "") AS sn,
        t.qty,
        t.location_id,
        l.location_name,
        DATE_FORMAT(t.timestamp, "%Y-%m-%d %H:%i:%s") AS timestamp
      FROM ais.mst_vehicle_part p
      INNER JOIN ais.tr_part_history t ON t.part_id = p.part_id
      INNER JOIN mst_location l ON l.location_id = t.location_id order by p.part_name
    `;

    const [results] = await connection.query(sql);

    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to fetch spare parts' });
  }
});

app.post('/inventory', async (req, res) => {
  
  const { token } = req.body;

  try {
    const connection = await createConnection();

    const part = typeof req.body === 'string'
      ? JSON.parse(req.body)
      : req.body;

    const sql = 'CALL ais.InsertVehiclePart(?,?,?)';
    const values = [part.sn,part.location_id,part.qty];

    const [results] = await connection.query(sql, values);

  
    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to fetch inventory' });
  }
});

app.post('/assets', async (req, res) => {
  
  const { token } = req.body;

  try {
    const connection = await createConnection();

    const sql = `
      SELECT 
        a.asset_id AS id,
        a.asset_name,
        t.type_asset,
        u.name,
        a.est_value,
        (
          SELECT DATE_FORMAT(tr.time_stamp, "%Y-%m-%d %H:%i:%s") 
          FROM tr_asset_history tr  
          WHERE tr.asset_id = a.asset_id 
          ORDER BY tr.time_stamp DESC 
          LIMIT 1
        ) AS last_update,
        (
          SELECT l.location_name 
          FROM tr_asset_history tr 
          INNER JOIN mst_location l ON l.location_id = tr.location_id 
          WHERE tr.asset_id = a.asset_id 
          ORDER BY tr.time_stamp DESC 
          LIMIT 1
        ) AS last_location,
        t.asset_icon 
      FROM ais.mst_asset a 
      INNER JOIN mst_user u ON u.user_id = a.user_id 
      INNER JOIN mst_type_asset t ON t.type_id = a.type_id  
      WHERE u.token = ?
      ORDER BY a.est_value DESC
    `;

    //const [results] = await connection.query(sql);
    const [results] = await connection.query(sql, [token]);
    
    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Failed to fetch assets' });
  }
});

async function recurringtransaction(ssparams) {
  let sql = '';

  switch (ssparams) {
    case "tax":
      sql = `
        SELECT r.recurring_id AS id, r.name,
          DATE_FORMAT(r.end_to, "%Y-%m-%d") AS end_to,
          DATEDIFF(r.end_to, CURDATE()) AS remaining,
          DATEDIFF(r.end_to, r.start_from) - 1 AS timeline,
          u.name AS username
        FROM ais.recurring r
        INNER JOIN ais.mst_user u ON u.user_id = r.user_id
        WHERE r.type_id = "3"
        ORDER BY r.name
      `;
      break;
    case "insurance":
      sql = `
        SELECT r.recurring_id AS id, r.name,
          DATE_FORMAT(r.end_to, "%Y-%m-%d") AS end_to,
          DATEDIFF(r.end_to, CURDATE()) AS remaining,
          DATEDIFF(r.end_to, r.start_from) - 1 AS timeline,
          u.name AS username
        FROM ais.recurring r
        INNER JOIN ais.mst_user u ON u.user_id = r.user_id
        WHERE r.type_id = "1"
        ORDER BY r.name
      `;
      break;
    case "creditcard":
      sql = `
        SELECT r.recurring_id AS id, r.name,
          DATE_FORMAT(r.end_to, "%Y-%m-%d") AS end_to,
          DATEDIFF(r.end_to, CURDATE()) AS remaining,
          DATEDIFF(r.end_to, r.start_from) - 1 AS timeline,
          u.name AS username
        FROM ais.recurring r
        INNER JOIN ais.mst_user u ON u.user_id = r.user_id
        WHERE r.type_id = "2"
        ORDER BY r.name
      `;
      break;
    default:
      throw new Error("Invalid ssparams value");
  }

  try {
    const connection = await createConnection();
    const [results] = await connection.query(sql);
    await connection.end();
    return results; // Bisa langsung digunakan oleh pemanggil
  } catch (err) {
    console.error(err.message);
    return null;
  }
}

app.get('/tax',auth, async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  try {
    const connection = await createConnection();

    const sql = `
      SELECT 
        r.recurring_id AS id,
        r.name,
        DATE_FORMAT(r.end_to, "%Y-%m-%d") AS end_to,
        DATEDIFF(r.end_to, CURDATE()) AS remaining,
        DATEDIFF(r.end_to, r.start_from) - 1 AS timeline,
        u.name AS username
      FROM ais.recurring r
      INNER JOIN ais.mst_user u ON u.user_id = r.user_id
      WHERE r.type_id = "3" and u.token=?
      ORDER BY r.name
    `;

    const [results] = await connection.query(sql,[token]);

    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results);
  } catch (err) {
    console.error('Database error:', err.message);
    res.status(500).json({ error: 'Failed to retrieve tax data' });
  }
});

// app.get('/dailyexpense',auth , async (req, res) => {
  
//   const authHeader = req.headers['authorization'];
//   const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

//   try {
//     const connection = await createConnection();

//     // const sql = 'SELECT * FROM vw_DailyExpenses1';
//     const sql = 'CALL sp_TransactiongetDailyExpense(?)';

//     const [results] = await connection.query(sql,[token]);

//     console.log(JSON.stringify(results));

//     await connection.end();

//     res.json(results[0]);
//   } catch (err) {
//     console.error('Database error:', err.message);
//     res.status(500).json({ error: 'Failed to retrieve expense data' });
//   }
// });


app.post('/submitaccess', auth,async (req, res) => {
  
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header
  const data=req.body;
  
  let insertResults = [];

  // console.log(data);
  // data.forEach(item => {
  //   console.log("Item:", item, "ID Coa:", item.id_coa);
  // });

  if (!Array.isArray(data)) {
    return res.status(400).json({ message: 'Data harus berupa array' });
  }


  try {
    const connection = await createConnection();
    
    await connection.query('CALL sp_DeleteMenuAccess(?)', [token]);

    const values = data.map(item => [token, item.id_coa]);
    
    for (const item of data) {
      const [results] = await connection.query('CALL sp_InsertMenuAccess(?, ?)', [token, item.id_coa]);
      insertResults.push(results);
    }

    // //const sql = 'SELECT * FROM vw_DailyExpenses';
    // const sql = 'CALL sp_InsertMenuAccess (?)';
    

    // const [results] = await connection.query(sql,[values]);

    console.log(JSON.stringify(insertResults));

    await connection.end();

    res.json(insertResults);
  } catch (err) {
    console.error('Database error:', err.message);
    res.status(500).json({ error: 'Failed to retrieve access data' });
  }
});


app.post('/access', auth,async (req, res) => {
  
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  try {
    const connection = await createConnection();

    //const sql = 'SELECT * FROM vw_DailyExpenses';
    const sql = 'CALL sp_MenuAccess(?)';
    

    const [results] = await connection.query(sql,[token]);

    console.log("List Access");

    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results[0]);
  } catch (err) {
    console.error('Database error:', err.message);
    res.status(500).json({ error: 'Failed to retrieve access data' });
  }
});

app.get('/income', auth,async (req, res) => {
  
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  try {
    const connection = await createConnection();

    //const sql = 'SELECT * FROM vw_DailyExpenses';
    const sql = 'CALL sp_TransactiongetIncome(?)';
    

    const [results] = await connection.query(sql,[token]);

    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results[0]);
  } catch (err) {
    console.error('Database error:', err.message);
    res.status(500).json({ error: 'Failed to retrieve income data' });
  }
});



app.get('/expensebycoa/:id', auth,async (req, res) => {
  
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  try {
    const connection = await createConnection();
    const id = req.params.id;

    // Optional date parameters
    const fromdate = req.query.fromdate || null;
    const todate = req.query.todate || null;

    //const sql = 'SELECT * FROM vw_DailyExpenses';
    const sql = 'CALL sp_TransactiongetExpenseByCOA(?,?,?,?)';
    

    const [results] = await connection.query(sql,[token,id,fromdate,todate]);

    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results[0]);
  } catch (err) {
    console.error('Database error:', err.message);
    res.status(500).json({ error: 'Failed to retrieve expense data' });
  }
});

app.get('/expense', auth,async (req, res) => {
  
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  try {
    const connection = await createConnection();

    //const sql = 'SELECT * FROM vw_DailyExpenses';
    const sql = 'CALL sp_TransactiongetExpense(?)';
    

    const [results] = await connection.query(sql,[token]);

    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results[0]);
  } catch (err) {
    console.error('Database error:', err.message);
    res.status(500).json({ error: 'Failed to retrieve expense data' });
  }
});

app.get('/priority', async (req, res) => {
  try {
    const connection = await createConnection();

    const sql = 'SELECT priority_id AS id, priority_name FROM mst_priority';

    const [results] = await connection.query(sql);

    console.log(JSON.stringify(results));

    await connection.end();

    res.json(results);
  } catch (err) {
    console.error('Database error:', err.message);
    res.status(500).json({ error: 'Failed to retrieve priority data' });
  }
});

async function handleLedgerCallv3(req, res, procedureName, hasPriority) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header
  
  try {
    
    console.log(req.body.type);
    const stype = req.body.type;
    const part = typeof req.body.transaction === 'string' ? JSON.parse(req.body.transaction) : req.body.transaction;
    const connection = await createConnection();

    const values = hasPriority
      ? [stype,token,part.coa_id,part.date, part.description, part.total, part.priority_id]
      : [stype,token,part.coa_id,part.date, part.description, part.total];

    const sql = `CALL ${procedureName} (${values.map(() => '?').join(', ')})`;

    const [results] = await connection.query(sql, values);

    console.log(`${procedureName} executed`, results);
    await connection.end();

    res.status(201).json(part);
  } catch (err) {
    console.error(`Error executing ${procedureName}:`, err.message);
    res.status(500).json({ error: `Failed to execute ${procedureName}` });
  }
}

async function handleLedgerCallv2(req, res, procedureName, hasPriority) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header
  
  try {
    
    console.log(req.body.type);

    const part = typeof req.body.transaction === 'string' ? JSON.parse(req.body.transaction) : req.body.transaction;
    const connection = await createConnection();

    const values = hasPriority
      ? [token,part.coa_id, part.description, part.total, part.priority_id]
      : [token,part.coa_id, part.description, part.total];

    const sql = `CALL ${procedureName} (${values.map(() => '?').join(', ')})`;

    const [results] = await connection.query(sql, values);

    console.log(`${procedureName} executed`, results);
    await connection.end();

    res.status(201).json(part);
  } catch (err) {
    console.error(`Error executing ${procedureName}:`, err.message);
    res.status(500).json({ error: `Failed to execute ${procedureName}` });
  }
}

async function handleLedgerCall(req, res, procedureName, hasPriority) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header
  
  try {
    const part = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const connection = await createConnection();

    const values = hasPriority
      ? [token,part.coa_id, part.description, part.total, part.priority_id]
      : [token,part.coa_id, part.description, part.total];

    const sql = `CALL ${procedureName} (${values.map(() => '?').join(', ')})`;

    const [results] = await connection.query(sql, values);

    console.log(`${procedureName} executed`, results);
    await connection.end();

    res.status(201).json(part);
  } catch (err) {
    console.error(`Error executing ${procedureName}:`, err.message);
    res.status(500).json({ error: `Failed to execute ${procedureName}` });
  }
}

app.post('/incomes',  (req, res) => {
  //v2
  // const typeMap = {
  //   "Allo Bank": "IncomeAlloBankLedger",
  //   "BCA": "IncomeBCALedger",
  //   "Cash": "IncomeCashLedger",
  //   "CIMB": "IncomeCIMBLedger",
  //   "Dana": "IncomeDanaLedger",
  //   "GoPay": "IncomeGoPayLedger",
  //   "Hana": "IncomeHanaLedger",
  //   "HSBC":"IncomeHSBCLedger",
  //   "Mandiri": "IncomeMandiriLedger",
  //   "Octo": "IncomeOctoLedger",
  //   "Ovo": "IncomeOvoLedger",
  //   "Permata": "IncomePermataLedger"
  // };

  // const { type, transaction } = req.body;

  // const procedureName = typeMap[type];
  const procedureName ="IncometypeLedger"

  if (!procedureName) {
    return res.status(400).json({ error: `Unknown type: ${type}` });
  }

   handleLedgerCallv3(req, res, procedureName, false); // false = without priority
});

app.post('/expenses', (req, res) => {
 
  //v2 
  // const typeMap = {
  //   "Allo Bank": "InsertAlloBankLedger",
  //   "BCA": "InsertBCALedger",
  //   "Blu": "InsertBluLedger",
  //   "Cash": "InsertCashLedger",
  //   "CIMB": "InsertCIMBLedger",
  //   "Dana": "InsertDanaLedger",
  //   "Flazz": "InsertFlazzLedger",
  //   "GoPay": "InsertGoPayLedger",
  //   "Hana": "InsertHanaLedger",
  //   "HSBC": "InsertHSBCLedger",
  //   "Mandiri": "InsertMandiriLedger",
  //   "Octo": "InsertOctoLedger",
  //   "Ovo": "InsertOvoLedger",
  //   "Permata": "InsertPermataLedger",
  //   "ShopeePay": "InsertShopeePayLedger"
  // };

  // console.log(req.body);
  // const { type, transaction } = req.body;

  // console.log (type);

  //const procedureName = typeMap[type];
  const procedureName ="InserttypeLedger"
  console.log (procedureName);
  if (!procedureName) {
    return res.status(400).json({ error: `Unknown type: ${type}` });
  }

  handleLedgerCallv3(req, res, procedureName, true); // false = without priority
});

app.post('/allobankincome', (req, res) =>
  handleLedgerCall(req, res, 'IncomeAlloBankLedger', false)
);

app.post('/allobankexpense', (req, res) =>
  handleLedgerCall(req, res, 'InsertAlloBankLedger', true)
);

app.post('/bcaincome', (req, res) =>
  handleLedgerCall(req, res, 'IncomeBcaLedger', false)
);

app.post('/bcaexpense', (req, res) =>
  handleLedgerCall(req, res, 'InsertBcaLedger', true)
);

app.post('/cashincome', (req, res) =>
  handleLedgerCall(req, res, 'IncomeCashLedger', false)
);

app.post('/cashexpense', (req, res) =>
  handleLedgerCall(req, res, 'InsertCashLedger', true)
);

app.post('/cimbincome', (req, res) =>
  handleLedgerCall(req, res, 'IncomeCimbLedger', false)
);

app.post('/cimbexpense', (req, res) =>
  handleLedgerCall(req, res, 'InsertCimbLedger', true)
);

app.post('/danaincome', (req, res) =>
  handleLedgerCall(req, res, 'IncomeDanaLedger', false)
);

app.post('/danaexpense', (req, res) =>
  handleLedgerCall(req, res, 'InsertDanaLedger', true)
);

app.post('/flazzexpense', (req, res) =>
  handleLedgerCall(req, res, 'InsertFlazzLedger', true)
);

app.post('/gopayincome', (req, res) =>
  handleLedgerCall(req, res, 'IncomeGoPayLedger', false)
);

app.post('/gopayexpense', (req, res) =>
  handleLedgerCall(req, res, 'InsertGopayLedger', true)
);


app.post('/hanaincome', (req, res) =>
  handleLedgerCall(req, res, 'IncomeHanaLedger', false)
);

app.post('/hanaexpense', (req, res) =>
  handleLedgerCall(req, res, 'InsertHanaLedger', true)
);


app.post('/octoincome', (req, res) =>
  handleLedgerCall(req, res, 'IncomeOctoLedger', false)
);

app.post('/octoexpense', (req, res) =>
  handleLedgerCall(req, res, 'InsertOctoLedger', true)
);

app.post('/mandiriincome', (req, res) =>
  handleLedgerCall(req, res, 'IncomeMandiriLedger', true)
);

app.post('/mandiriexpense', (req, res) =>
  handleLedgerCall(req, res, 'InsertMandiriLedger', true)
);

app.post('/ovoincome', (req, res) =>
  handleLedgerCall(req, res, 'IncomeOvoLedger', false)
);

app.post('/ovoexpense', (req, res) =>
  handleLedgerCall(req, res, 'InsertOvoLedger', true)
);

app.post('/permataincome', (req, res) =>
  handleLedgerCall(req, res, 'IncomePermataLedger', false)
);

app.post('/permataexpense', (req, res) =>
  handleLedgerCall(req, res, 'InsertPermataLedger', true)
);

app.post('/shopeepayexpense', (req, res) =>
  handleLedgerCall(req, res, 'InsertShopeePayLedger', true)
);

// Endpoint POST untuk menerima transaksi (versi async)
app.post('/transfer', auth,async (req, res) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

    try {
    const { from, to,  amount,tgl } = req.body;

    if (!from || !to || typeof amount !== 'number') {
      return res.status(400).json({ error: 'Invalid input data' });
    }

        // Tentukan prosedur berdasarkan kombinasi from-to
    let procedureName = null;

    procedureName ="IsiFromToLedger"

    //v1 bingung dan manual satu per satu SP dibuat
    // if (from === 'BCA' && to === 'Cash') {
    //   procedureName = 'IsiCashFromBCALedger';
    // } else if (from === 'BCA' && to === 'Flazz') {
    //   procedureName = 'IsiFlazzFromBCALedger';
    // } else if (from === 'CIMB' && to === 'BCA') {
    //   procedureName = 'IsiBCAFromCIMBLedger';
    // } else if (from === 'CIMB' && to === 'Cash') {
    //   procedureName = 'IsiCashFromCIMBLedger';
    // } else if (from === 'CIMB' && to === 'GoPay') {
    //   procedureName = 'IsiGopayFromCIMBLedger';
    // } else if (from === 'CIMB' && to === 'Hana') {
    //   procedureName = 'IsiHanaFromCIMBLedger';
    // } else if (from === 'CIMB' && to === 'HSBC') {
    //   procedureName = 'IsiHSBCFromCIMBLedger';
    // } else if (from === 'CIMB' && to === 'Octo') {
    //   procedureName = 'IsiOctoFromCIMBLedger';
    // } else if (from === 'CIMB' && to === 'Ovo') {
    //   procedureName = 'IsiOctoFromCIMBLedger';
    // } else if (from === 'CIMB' && to === 'ShopeePay') {
    //   procedureName = 'IsiShopeePayFromCIMBLedger';
    // } else if (from === 'Hana' && to === 'BCA') {
    //   procedureName = 'IsiBCAFromHanaLedger';
    // } else if (from === 'HSBC' && to === 'BCA') {
    //   procedureName = 'IsiBCAFromHSBCLedger';
    // } else if (from === 'Mandiri' && to === 'BCA') {
    //   procedureName = 'IsiBCAFromMandiriLedger';
    // } else {
    //   return res.status(400).json({ error: 'Unsupported from-to combination' });
    // }

    const description = `Transfer from ${from} to ${to}`;
    const values = [from,to,token,description, amount,tgl];
    const sql = `CALL ${procedureName}(?,?,?,?, ?,?)`;

    const connection = await createConnection();
    
    const [results] = await connection.query(sql, values);

    //console.log(`${procedureName} executed`, results);
    await connection.end();

    console.log({ from, to, amount });

    res.status(200).json([{
      message: 'Transfer recorded',
      data: { from, to, amount }
    }]);

  } catch (error) {
    console.error('Transfer error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

function transformToPivot(rows) {
  const pivotMap = {};
  const monthMap = {
    '01': 'jan', '02': 'feb', '03': 'mar', '04': 'apr',
    '05': 'may', '06': 'jun', '07': 'jul', '08': 'aug',
    '09': 'sep', '10': 'oct', '11': 'nov', '12': 'dec',
  };

  rows.forEach(row => {
    const coa = row.coa_name;
    const total = row.total;
    const monthKey = monthMap[row.gl_month.split('-')[1]]; // '2025-04' → 'apr'

    if (!pivotMap[coa]) {
      pivotMap[coa] = { coa_name: coa };
    }

    // Inisialisasi bulan jika belum ada
    if (!pivotMap[coa][monthKey]) {
      pivotMap[coa][monthKey] = 0;
    }

    pivotMap[coa][monthKey] += total; // pakai += untuk akumulasi
  });

  // Optional: sort coa_name
  return Object.values(pivotMap).sort((a, b) =>
    a.coa_name.localeCompare(b.coa_name, 'id', { sensitivity: 'base' })
  );
};

// GET daftar tagihan
app.get("/bill", async (req, res) => {
    try {
        const rows = await sequelize.query(`
            SELECT
                b.*,
                (b.end - b.start) AS usage_value,
                0 as tariff
            FROM bill b 
            WHERE (:period IS NULL OR b.period = :period)
              AND (:type IS NULL OR b.type = :type) 
              AND b.period LIKE CONCAT(YEAR(CURDATE()), '%') 
            ORDER BY b.period DESC, b.type ASC
        `, {
            replacements: {
                period: req.query.period || null,
                type: req.query.type || null
            },
            type: QueryTypes.SELECT
        });

        res.json({
            success: true,
            total: rows.length,
            data: rows
        });
    } catch (err) {
        res.status(500).json({
            success: false,
            message: err.message
        });
    }
});

// POST tambah tagihan
app.post("/bill", async (req, res) => {
    const {
        period, type, start, end,
        disc = 0, denda = 0
    } = req.body;

    if (
        !/^\d{4}-(0[1-9]|1[0-2])$/.test(period || "") ||
        ![1, 2].includes(Number(type)) ||
        !Number.isFinite(Number(start)) ||
        !Number.isFinite(Number(end)) ||
        Number(start) < 0 ||
        Number(end) < Number(start) ||
        !Number.isFinite(Number(disc)) ||
        !Number.isFinite(Number(denda)) ||
        Number(disc) < 0 ||
        Number(denda) < 0
    ) {
        return res.status(400).json({
            success: false,
            message: "Data tagihan tidak valid"
        });
    }

    try {
        const result = await sequelize.transaction(async (transaction) => {
            const tariff = await getTariff(
                Number(type), period, transaction
            );

            const calc = calculateBill(
                Number(start),
                Number(end),
                tariff,
                Number(disc),
                Number(denda)
            );

            const inserted = await sequelize.query(`
                INSERT INTO bill
                    (period, type, total, start, end, disc, denda)
                VALUES
                    (:period, :type, :total, :start, :end, :disc, :denda)
            `, {
                replacements: {
                    period,
                    type,
                    total: calc.total.toFixed(2),
                    start,
                    end,
                    disc,
                    denda
                },
                transaction
            });

            return {
                ...calc,
                tariff,
                totalBill: calc.total,
                period,
                type,
                id: inserted[0]
            };
        });

        res.status(201).json({
            success: true,
            message: "Tagihan berhasil disimpan",
            data: result
        });
    } catch (err) {
        res.status(400).json({
            success: false,
            message: err.message
        });
    }
});

app.get('/dailyexpense', auth ,async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header
  const { from_date, to_date } = req.query;


  if (!from_date || !to_date) {
      return res.status(400).json({
          success: false,
          message: "from_date dan to_date wajib diisi"
      });
  }

  console.log("From Date:", from_date);
  console.log("To Date:", to_date);
  
  try {
    const connection = await createConnection();
    // const [rows] = await connection.execute(`
    //   SELECT * FROM vw_MonthlyExpenses
    // `);
    const [rows] = await connection.execute(`
      CALL sp_DailyExpenses (?,?,?)
    `,[token,from_date,to_date]);
    
    console.log(JSON.stringify(rows[0]));

    await connection.end();

    res.json(rows[0]);
  } catch (error) {
    console.error('Error in /pivot:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});


app.get('/monthlyexpense', auth ,async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header
  try {
    const connection = await createConnection();
    // const [rows] = await connection.execute(`
    //   SELECT * FROM vw_MonthlyExpenses
    // `);
    const [rows] = await connection.execute(`
      CALL sp_MonthlyExpenses (?)
    `,[token]);
    
    
    await connection.end();

    res.json(rows[0]);
  } catch (error) {
    console.error('Error in /pivot:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/monthlyincomes', auth ,async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header
  try {
    const connection = await createConnection();
    // const [rows] = await connection.execute(`
    //   SELECT * FROM vw_MonthlyExpenses
    // `);
    const [rows] = await connection.execute(`
      CALL sp_MonthlyIncomes (?)
    `,[token]);
    
    
    await connection.end();

    res.json(rows[0]);
  } catch (error) {
    console.error('Error in /pivot:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/groupexpensemonthlypivot',auth, async (req, res) => {
  
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

    console.log('auth:', authHeader,token);

     try {
    const connection = await createConnection();
    // const [rows] = await connection.execute(`
    //   SELECT * FROM vw_MonthlyExpenses
    // `);
    const [rows] = await connection.execute(`
      CALL sp_monthly_group_expense(?)
    `,[token]);


    await connection.end();


    const pivot = transformToPivot(rows[0]);
    console.log('pivot result:',pivot );
 
    res.json(pivot);
  } catch (error) {
    console.error('Error in /pivot:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/incomepivot',auth, async (req, res) => {
  
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

    console.log('auth:', authHeader,token);

     try {
    const connection = await createConnection();
    // const [rows] = await connection.execute(`
    //   SELECT * FROM vw_MonthlyExpenses
    // `);
    const [rows] = await connection.execute(`
      CALL sp_MonthlyIncomes(?)
    `,[token]);


    await connection.end();


    const pivot = transformToPivot(rows[0]);
    console.log('pivot result:',pivot );
 
    res.json(pivot);
  } catch (error) {
    console.error('Error in /incomepivot:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/pivot',auth, async (req, res) => {
  
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

    console.log('auth:', authHeader,token);

     try {
    const connection = await createConnection();
    // const [rows] = await connection.execute(`
    //   SELECT * FROM vw_MonthlyExpenses
    // `);
    const [rows] = await connection.execute(`
      CALL sp_MonthlyExpenses(?)
    `,[token]);


    await connection.end();


    const pivot = transformToPivot(rows[0]);
    console.log('pivot result:',pivot );
 
    res.json(pivot);
  } catch (error) {
    console.error('Error in /pivot:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/cashflow',auth, async (req, res) => {
  
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

    console.log('auth:', authHeader,token);

     try {
    const connection = await createConnection();

    const [rows] = await connection.execute(`
      CALL sp_MonthlyCashflow(?)
    `,[token]);


    await connection.end();


    const pivot = transformToPivot(rows[0]);
    console.log('pivot result:',pivot );
 
    res.json(pivot);
  } catch (error) {
    console.error('Error in /cashflow:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/coaall',auth, async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;
  try {
    connection = await createConnection();

    // const [results] = await connection.query('SELECT * FROM vw_CoaExpenses');
    const [results] = await connection.query('CALL sp_CoaAll(?)',[token]);
    

    console.log('vw_CoaExpenses results:', results);

    res.json(results[0]);
  } catch (err) {
    console.error('Error fetching vw_CoaTrans:', err.message);
    res.status(500).json({ error: 'Failed to fetch data from vw_CoaTrans' });
  } finally {
    if (connection) await connection.end();
  }
});

app.get('/monthly-inc-trend', async (req, res) => {
    console.log('Headers:', req.headers);
    const authHeader = req.headers['authorization'];
    const token = authHeader;

    console.log('Token:', token);
    try {

        const result = await getMonthlyIncTrend(token);

        return res.status(200).json({
            success: true,
            data: result
        });

    } catch (error) {

        return res.status(500).json({
            success: false,
            message: error.message
        });

    }
});

app.get('/monthly-trend', async (req, res) => {
    console.log('Headers:', req.headers);

    const authHeader = req.headers['authorization'];
    const token = authHeader;
    console.log('Token:', token);

    try {

        const result = await getMonthlyTrend(token);

        return res.status(200).json({
            success: true,
            data: result
        });

    } catch (error) {

        return res.status(500).json({
            success: false,
            message: error.message
        });

    }
});

app.get('/yearly-inc-trend', async (req, res) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader;

    try {

        const result = await getYearlyIncTrend(token);

        return res.status(200).json({
            success: true,
            data: result
        });

    } catch (error) {

        return res.status(500).json({
            success: false,
            message: error.message
        });

    }
});

app.get('/yearly-trend', async (req, res) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader;

    try {

        const result = await getYearlyTrend(token);

        return res.status(200).json({
            success: true,
            data: result
        });

    } catch (error) {

        return res.status(500).json({
            success: false,
            message: error.message
        });

    }
});

app.get('/cash',auth, async (req, res) => {
  
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

    console.log('auth:', authHeader,token);

     try {
    const connection = await createConnection();

    const [rows] = await connection.execute(`
      CALL sp_MonthlyCashflow(?)
    `,[token]);

    res.json(rows[0]);

    await connection.end();

  } catch (error) {
    console.error('Error in /cashflow:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/coaincome',auth, async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;
  try {
    connection = await createConnection();

    //const [results] = await connection.query('SELECT * FROM vw_CoaIncomes');
    const [results] = await connection.query('CALL sp_CoaIncomes(?)',[token]);

    console.log('vw_CoaIncomes results:', results);

    res.json(results[0]);
  } catch (err) {
    console.error('Error fetching vw_CoaIncomes:', err.message);
    res.status(500).json({ error: 'Failed to fetch data from vw_CoaIncomes' });
  } finally {
    if (connection) await connection.end();
  }
});


app.get('/coatrans',auth, async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;
  try {
    connection = await createConnection();

    // const [results] = await connection.query('SELECT * FROM vw_CoaExpenses');
    const [results] = await connection.query('CALL sp_CoaTrans(?)',[token]);
    

    console.log('vw_CoaExpenses results:', results);

    res.json(results[0]);
  } catch (err) {
    console.error('Error fetching vw_CoaTrans:', err.message);
    res.status(500).json({ error: 'Failed to fetch data from vw_CoaTrans' });
  } finally {
    if (connection) await connection.end();
  }
});

app.get('/coaexpense',auth, async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;
  try {
    connection = await createConnection();

    // const [results] = await connection.query('SELECT * FROM vw_CoaExpenses');
    const [results] = await connection.query('CALL sp_CoaExpenses(?)',[token]);
    

    console.log('vw_CoaExpenses results:', results);

    res.json(results[0]);
  } catch (err) {
    console.error('Error fetching vw_CoaExpenses:', err.message);
    res.status(500).json({ error: 'Failed to fetch data from vw_CoaExpenses' });
  } finally {
    if (connection) await connection.end();
  }
});

app.get('/priorityreport',auth, async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;

  try {
    connection = await createConnection();

    const sql = `
      CALL sp_ReportPriority (?)
    `;

    const [results] = await connection.query(sql,[token]);

    console.log('Report Priority results:', results);

    res.json(results[0]);
  } catch (err) {
    console.error('Error executing /priorityreport:', err.message);
    res.status(500).json({ error: 'Failed to fetch priority report data' });
  } finally {
    if (connection) await connection.end();
  }
});

app.get('/creditcard',auth, async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;

  try {
    connection = await createConnection();

    const sql = `
      SELECT 
        r.recurring_id AS id,
        r.name,
        DATE_FORMAT(r.end_to, "%Y-%m-%d") AS end_to,
        DATEDIFF(r.end_to, CURDATE()) AS remaining,
        DATEDIFF(r.end_to, r.start_from) - 1 AS timeline,
        u.name AS username
      FROM ais.recurring r
      INNER JOIN ais.mst_user u ON u.user_id = r.user_id
      WHERE r.type_id = "2" and u.token=?
      ORDER BY r.name
    `;

    const [results] = await connection.query(sql,[token]);

    console.log('Credit card recurring results:', results);

    res.json(results);
  } catch (err) {
    console.error('Error executing /creditcard:', err.message);
    res.status(500).json({ error: 'Failed to fetch credit card recurring data' });
  } finally {
    if (connection) await connection.end();
  }
});

app.get('/groupmonthlyexpense', auth,async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;

  try {
    connection = await createConnection();

    const sql = `CALL sp_monthly_group_expense(?)`;

    const [results] = await connection.query(sql,[token]);

    console.log('Insurance recurring results:', results);

    res.json(results[0]);
  } catch (err) {
    console.error('Error executing /groupmonthlyexpense:', err.message);
    res.status(500).json({ error: 'Failed to fetch group monthly expense data' });
  } finally {
    if (connection) await connection.end();
  }
});

app.get('/groupmonthlyincome', auth,async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;

  try {
    connection = await createConnection();

    const sql = `CALL sp_monthly_group_income(?)`;

    const [results] = await connection.query(sql,[token]);

    console.log('Insurance recurring results:', results);

    res.json(results[0]);
  } catch (err) {
    console.error('Error executing /groupmonthlyexpense:', err.message);
    res.status(500).json({ error: 'Failed to fetch group monthly expense data' });
  } finally {
    if (connection) await connection.end();
  }
});

app.get('/maintenance', auth,async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;

  try {
    connection = await createConnection();

    const sql = `CALL sp_maintenance(?)`;

    const [results] = await connection.query(sql,[token]);

    console.log('Insurance recurring results:', results);

    res.json(results[0]);
  } catch (err) {
    console.error('Error executing /maintenance:', err.message);
    res.status(500).json({ error: 'Failed to fetch maintenance recurring data' });
  } finally {
    if (connection) await connection.end();
  }
});

app.get('/insurance', auth,async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;

  try {
    connection = await createConnection();

    const sql = `
      SELECT 
        r.recurring_id AS id,
        r.name,
        DATE_FORMAT(r.end_to, "%Y-%m-%d") AS end_to,
        DATEDIFF(r.end_to, CURDATE()) AS remaining,
        DATEDIFF(r.end_to, r.start_from) - 1 AS timeline,
        u.name AS username
      FROM ais.recurring r
      INNER JOIN ais.mst_user u ON u.user_id = r.user_id 
      WHERE r.type_id = "1" and u.token=?
    `;

    const [results] = await connection.query(sql,[token]);

    console.log('Insurance recurring results:', results);

    res.json(results);
  } catch (err) {
    console.error('Error executing /insurance:', err.message);
    res.status(500).json({ error: 'Failed to fetch insurance recurring data' });
  } finally {
    if (connection) await connection.end();
  }
});

app.post('/water',auth, async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;

  try {
    const newWater = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;

    connection = await createConnection();

    // const sql = 'INSERT INTO ais.water (date, water_value) VALUES (?, ?)';
    // const values = [newWater.date, newWater.water_value];

    const sql = 'CALL sp_insertwater(?,?,?)';
    const values = [token,newWater.date, newWater.water_value];


    const [results] = await connection.query(sql, values);

    console.log(`Inserted Rows: ${results.affectedRows}`);
    res.status(201).json(newWater);
  } catch (err) {
    console.error('Error executing /water:', err.message);
    res.status(500).json({ error: 'Failed to insert water data' });
  } finally {
    if (connection) await connection.end();
  }
});


app.get('/water',auth, async (req, res) => {

  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;

  try {
    connection = await createConnection();

    const [results] = await connection.query('CALL sp_water(?)',[token]);

    console.log(JSON.stringify(results));

    res.json(results[0]);
  } catch (err) {
    console.error('Error executing /water:', err.message);
    res.status(500).json({ error: 'Failed to fetch water data' });
  } finally {
    if (connection) await connection.end();
  }
});


app.post('/locations',auth, async (req, res) => {
  
  console.log("masuk location");
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  // const { lat, lon } = req.query;

  // if (!lat || !lon) {
  //   return res.status(400).json({ error: "lat & lon wajib diisi" });
  // }

  let connection;  
    
  try {
    const electricity = typeof req.body === 'string'
      ? JSON.parse(req.body)
      : req.body;

    connection = await createConnection();

    const sql = 'CALL sp_insertlocation(?,?,?)';
    console.log(sql);

    const values = [token, electricity.lat, electricity.lon];

    const [results] = await connection.query(sql, values);

    console.log(`Inserted Rows: ${results.affectedRows}`);
    res.status(201).json(electricity);
  } catch (err) {
    console.error('Error inserting location data:', err.message);
    res.status(500).json({ error: 'Failed to insert location data' });
  } finally {
    if (connection) await connection.end();
  }
});

app.post('/electricity',auth, async (req, res) => {
  
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;

  try {
    const electricity = typeof req.body === 'string'
      ? JSON.parse(req.body)
      : req.body;

    connection = await createConnection();

    //const sql = 'INSERT INTO ais.electricity (date, electricity_value) VALUES (?, ?)';
    const sql = 'CALL sp_insertelectricity(?,?,?)';
    const values = [token,electricity.date, electricity.electricity_value];

    const [results] = await connection.query(sql, values);

    console.log(`Inserted Rows: ${results.affectedRows}`);
    res.status(201).json(electricity);
  } catch (err) {
    console.error('Error inserting electricity data:', err.message);
    res.status(500).json({ error: 'Failed to insert electricity data' });
  } finally {
    if (connection) await connection.end();
  }
});

app.get('/electricity', auth, async (req, res) => {

  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;

  try {
    connection = await createConnection();

    const [results] = await connection.query('CALL sp_electricity(?)',[token]);

    console.log(JSON.stringify(results));
    res.json(results[0]);
  } catch (err) {
    console.error('Failed to fetch electricity data:', err.message);
    res.status(500).json({ error: 'Failed to fetch electricity data' });
  } finally {
    if (connection) await connection.end();
  }
});
app.post('/items', async (req, res) => {
  let connection;
  let item;

  try {
    connection = await createConnection();

    const newItem = req.body;

    // Cek dan parse jika perlu
    item = (typeof newItem === 'string') ? JSON.parse(newItem) : newItem;

    const sql = 'INSERT INTO items (name) VALUES (?)';
    const values = [item.name];

    const [results] = await connection.query(sql, values);

    console.log(`Inserted Rows: ${results.affectedRows}`);
    res.status(201).json(item);
  } catch (err) {
    console.error('Failed to insert item:', err.message);
    res.status(500).json({ error: 'Failed to insert item' });
  } finally {
    if (connection) await connection.end();
  }
});
app.get('/items', async (req, res) => {
  let connection;

  try {
    connection = await createConnection();

    const [results] = await connection.query('SELECT * FROM items');

    console.log(JSON.stringify(results));
    res.json(results);
  } catch (err) {
    console.error('Failed to fetch items:', err.message);
    res.status(500).json({ error: 'Failed to fetch items' });
  } finally {
    if (connection) await connection.end();
  }
});
app.get('/estelectricbill',auth, async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;

  try {
    connection = await createConnection();

    // const [results] = await connection.query('SELECT electricbillest FROM vw_estelectricbill');
    const [results] = await connection.query('CALL sp_estelectricbill(?)',[token]);
    

    if (results.length === 0) {
      return res.status(404).json({ error: 'electricbillest not found' });
    }

    console.log(JSON.stringify(results));
    res.json(results[0]);
  } catch (err) {
    console.error('Error fetching electricbillest:', err.message);
    res.status(500).json({ error: 'Failed to fetch electricbillest' });
  } finally {
    if (connection) await connection.end();
  }
});
app.get('/estwaterbill', auth, async (req, res) => {
  
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  let connection;

  try {
    connection = await createConnection();

    //const [results] = await connection.query('SELECT waterbillest FROM vw_estwaterbill');
    const [results] = await connection.query('CALL sp_estwaterbill (?)',[token]);
    

    if (results.length === 0) {
      return res.status(404).json({ error: 'waterbillest not found' });
    }

    console.log(JSON.stringify(results));
    res.json(results[0]);
  } catch (err) {
    console.error('Error fetching waterbillest:', err.message);
    res.status(500).json({ error: 'Failed to fetch waterbillest' });
  } finally {
    if (connection) await connection.end();
  }
});
app.get('/balance/:id',auth, async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ambil token dari header

  const connection = await createConnection(dbConfig);
  const id = req.params.id;

  // // Peta nama ke coa_id
  // const coaMap = {
  //   "Allo Bank": 32,
  //   "Blu":62,
  //   "BCA": 2,
  //   "BTN": 64,
  //   "Cash": 1,
  //   "CIMB": 3,
  //   "Dana": 25,
  //   "Flazz": 10,
  //   "GoPay": 5,
  //   "Hana": 57,
  //   "HSBC":58,
  //   "Mandiri":61,
  //   "Octo": 24,
  //   "Ovo": 38,
  //   "Permata": 48,
  //   "ShopeePay": 7
  // };

  // const coaId = coaMap[id];

  // if (!coaId) {
  //   await connection.end();
  //   return res.status(400).json({ error: `Invalid COA name: ${id}` });
  // }

  //console.log(token)
  //console.log(coaId)
  
  try {
    
     const [results] = await connection.query(
      'CALL sp_Balance (?,?)',
      [token,id]
    );

    //   const [results] = await connection.query(
    //   'SELECT c.Balance,DATE_FORMAT(c.updated_at, "%Y-%m-%d") AS updated_at FROM mst_coa m INNER JOIN coa_user c ON c.id_coa=m.coa_id INNER JOIN mst_user u ON u.user_id=c.id_user WHERE u.token=? and  m.coa_id = ?',
    //   [token,coaId]
    // );

    console.log({ id, results });

    if (results.length === 0) {
      return res.status(404).json({ error: 'Balance not found' });
    }

    res.json(results[0]);
  } catch (err) {
    console.error('Query error:', err.message);
    res.status(500).json({ error: 'Failed to fetch balance' });
  } finally {
    await connection.end();
  }
});
app.get('/items/:id', async (req, res) => {
  let connection;

  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Invalid ID format' });
    }

    connection = await createConnection();
    const [results] = await connection.query('SELECT * FROM items WHERE id = ?', [id]);

    if (results.length === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }

    console.log(JSON.stringify(results));
    res.json(results[0]); // return single item
  } catch (err) {
    console.error('Error fetching item:', err.message);
    res.status(500).json({ error: 'Failed to fetch item' });
  } finally {
    if (connection) await connection.end();
  }
});
app.put('/items/:id', async (req, res) => {
  let connection;

  try {
    const id = parseInt(req.params.id);
    const updatedItem = req.body;

    if (isNaN(id) || !updatedItem.name) {
      return res.status(400).json({ error: 'Invalid ID or missing name' });
    }

    connection = await createConnection();

    // Check if the item exists
    const [existing] = await connection.query('SELECT * FROM items WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }

    // Update the item
    await connection.query('UPDATE items SET name = ? WHERE id = ?', [updatedItem.name, id]);

    console.log(`Updated item ID ${id} with name = ${updatedItem.name}`);
    res.json({ id, name: updatedItem.name });

  } catch (err) {
    console.error('Update error:', err.message);
    res.status(500).json({ error: 'Failed to update item' });
  } finally {
    if (connection) await connection.end();
  }
});
app.delete('/items/:id', async (req, res) => {
  let connection;

  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Invalid ID format' });
    }

    connection = await createConnection();

    // Cek apakah item ada
    const [existing] = await connection.query('SELECT * FROM items WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }

    // Lakukan penghapusan
    await connection.query('DELETE FROM items WHERE id = ?', [id]);

    console.log(`Deleted item ID ${id}`);
    res.json({ message: 'Item deleted successfully', deletedItem: existing[0] });

  } catch (err) {
    console.error('Delete error:', err.message);
    res.status(500).json({ error: 'Failed to delete item' });
  } finally {
    if (connection) await connection.end();
  }
});
