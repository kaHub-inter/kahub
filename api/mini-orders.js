import {neon} from '@neondatabase/serverless';
import {orderHandler} from '../orders/core.js';
const sql=process.env.DATABASE_URL?neon(process.env.DATABASE_URL):null;
export default orderHandler({sql});