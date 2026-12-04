import mysql, { type PoolConnection } from 'mysql2/promise';
let pool: ReturnType<typeof mysql.createPool> | undefined;
export function database() {
  if (!pool) {
    const {DB_HOST,DB_USER,DB_PASSWORD,DB_NAME,DB_PORT} = process.env;
    if (!DB_HOST || !DB_USER || !DB_PASSWORD || !DB_NAME) throw new Error('Database configuration missing');
    pool = mysql.createPool({host:DB_HOST,user:DB_USER,password:DB_PASSWORD,database:DB_NAME,port:Number(DB_PORT||3306),connectionLimit:5,charset:'utf8mb4',timezone:'Z',multipleStatements:false});
  }
  return pool;
}
export async function transaction<T>(work:(conn:PoolConnection)=>Promise<T>):Promise<T> {
  const conn=await database().getConnection();
  try {await conn.beginTransaction();const result=await work(conn);await conn.commit();return result;}
  catch(err){await conn.rollback();throw err;}
  finally{conn.release();}
}
